import { createHash } from "node:crypto";
import type Database from "better-sqlite3";
import { normalizeCompanyName } from "../db/accountBasedMigration";
import { createBattlefieldsStore } from "../db/repositories/battlefields.store";
import type { NewBattlefieldCommitInput, NewBattlefieldIntakeInput } from "../schemas/newBattlefieldIntake.schema";
import { BattleFieldCommandError } from "./battlefields.commands";

type Candidate = { id: number; label: string; detail: string };

export function createNewBattlefieldIntakeService(database: Database.Database) {
  const store = createBattlefieldsStore(database);

  function listOptions(input: { search?: string; leadId?: number; companyId?: number }) {
    const search = String(input.search || "").trim().toLowerCase();
    const like = `%${search}%`;
    const leads = database.prepare(`SELECT id, name, job_title AS jobTitle, email, company,
      primary_company_id AS primaryCompanyId FROM leads
      WHERE status!='archived' AND (?='' OR lower(COALESCE(name,'') || ' ' || COALESCE(email,'') || ' ' || COALESCE(company,'')) LIKE ?)
      ORDER BY updated_at DESC, id DESC LIMIT 60`).all(search, like);
    const companies = database.prepare(`SELECT id, name, domain, website, country, industry FROM companies
      WHERE status!='archived' AND (?='' OR lower(COALESCE(name,'') || ' ' || COALESCE(domain,'') || ' ' || COALESCE(country,'')) LIKE ?)
      ORDER BY name, id LIMIT 60`).all(search, like);
    const opportunities = input.companyId ? database.prepare(`SELECT o.id, o.company_id AS companyId, o.title,
      o.description, o.stage, o.status,
      CASE WHEN ol.lead_id IS NULL THEN 0 ELSE 1 END AS leadLinked,
      b.id AS existingBattlefieldId
      FROM opportunities o
      LEFT JOIN opportunity_leads ol ON ol.opportunity_id=o.id AND ol.lead_id=?
      LEFT JOIN battlefields b ON b.opportunity_id=o.id AND b.company_id=o.company_id AND b.lead_id=?
      WHERE o.company_id=? ORDER BY CASE WHEN o.status='open' THEN 0 ELSE 1 END, o.updated_at DESC, o.id DESC`)
      .all(input.leadId || 0, input.leadId || 0, input.companyId) : [];
    return { leads, companies, opportunities };
  }

  function preview(input: NewBattlefieldIntakeInput) {
    const leadCandidates = input.lead.mode === "create" ? findLeadCandidates(input.lead) : [];
    const companyCandidates = input.company.mode === "create" ? findCompanyCandidates(input.company.name) : [];
    const existingBattlefield = input.lead.mode === "existing" && input.company.mode === "existing" && input.opportunity.mode === "existing"
      ? store.getByIdentity(input.lead.id, input.company.id, input.opportunity.id) : null;
    let linkRequired = false;
    if (input.lead.mode === "existing" && input.opportunity.mode === "existing") {
      linkRequired = !database.prepare("SELECT 1 FROM opportunity_leads WHERE opportunity_id=? AND lead_id=?")
        .get(input.opportunity.id, input.lead.id);
    }
    validateExistingSelections(input);
    return { leadCandidates, companyCandidates, existingBattlefield, linkRequired,
      outcome: existingBattlefield ? "reuse" : "create" as "reuse" | "create" };
  }

  function commit(input: NewBattlefieldCommitInput) {
    const requestHash = hashInput(input);
    return database.transaction(() => {
      const replay = readAudit(input.idempotencyKey);
      if (replay) {
        if (replay.requestHash !== requestHash) throw conflict("IDEMPOTENCY_KEY_CONFLICT", "This confirmation key belongs to a different reviewed intake.");
        const battlefield = store.getById(replay.battlefieldId);
        if (!battlefield) throw conflict("IDEMPOTENT_RESULT_MISSING", "The prior confirmed BattleField result is no longer readable.");
        return { battlefield, created: replay.created, reused: !replay.created, linkedLead: replay.linkedLead,
          createdLead: replay.createdLead, createdCompany: replay.createdCompany, createdOpportunity: replay.createdOpportunity, replayed: true };
      }
      validateExistingSelections(input);
      if (input.lead.mode === "create" && input.lead.duplicateResolution !== "create_separate") {
        const candidates = findLeadCandidates(input.lead);
        if (candidates.length) throw conflict("LEAD_DUPLICATES_REQUIRE_REVIEW", "Review possible duplicate People before creating a separate record.", candidates);
      }
      if (input.company.mode === "create") {
        const candidates = findCompanyCandidates(input.company.name);
        if (candidates.length) throw conflict("COMPANY_DUPLICATE_REQUIRES_SELECTION", "Choose the existing Company instead of creating a duplicate.", candidates);
      }

      let createdLead = false; let createdCompany = false; let createdOpportunity = false; let linkedLead = false;
      const companyId = input.company.mode === "existing" ? input.company.id : createCompany(input.company);
      createdCompany = input.company.mode === "create";
      const company = database.prepare("SELECT id, name FROM companies WHERE id=?").get(companyId) as { id:number; name:string } | undefined;
      if (!company) throw notFound("COMPANY_NOT_FOUND", "Selected Company was not found.");
      const leadId = input.lead.mode === "existing" ? input.lead.id : createLead(input.lead, company.name);
      createdLead = input.lead.mode === "create";
      if (!database.prepare("SELECT id FROM leads WHERE id=?").get(leadId)) throw notFound("LEAD_NOT_FOUND", "Selected Lead was not found.");
      const opportunityId = input.opportunity.mode === "existing" ? input.opportunity.id : createOpportunity(companyId, input.opportunity);
      createdOpportunity = input.opportunity.mode === "create";
      const opportunity = database.prepare("SELECT id, company_id AS companyId FROM opportunities WHERE id=?").get(opportunityId) as any;
      if (!opportunity) throw notFound("OPPORTUNITY_NOT_FOUND", "Selected Opportunity was not found.");
      if (Number(opportunity.companyId || 0) !== companyId) throw invalid("OPPORTUNITY_COMPANY_MISMATCH", "Opportunity does not belong to the reviewed Company.");
      if (!database.prepare("SELECT 1 FROM opportunity_leads WHERE opportunity_id=? AND lead_id=?").get(opportunityId, leadId)) {
        database.prepare(`INSERT INTO opportunity_leads (opportunity_id, lead_id, relationship_role, is_primary)
          VALUES (?, ?, 'battlefield_contact', 0)`).run(opportunityId, leadId);
        linkedLead = true;
      }
      const result = store.createFromIdentity({ leadId, companyId, opportunityId, language: input.language });
      const battlefield = result.battlefield as any;
      const summary = { requestHash, battlefieldId: battlefield.id, created: result.created, linkedLead,
        createdLead, createdCompany, createdOpportunity };
      database.prepare(`INSERT INTO battlefield_command_audit
        (idempotency_key, command_type, target_entity_type, target_entity_id, actor_json, status,
         expected_state_json, result_code, summary)
        VALUES (?, 'new_battlefield_intake', 'battlefield', ?, ?, 'completed', ?, ?, ?)`)
        .run(input.idempotencyKey, battlefield.id,
          JSON.stringify({ type:"local_user", id:"local_user", sourceSurface:"new_battlefield_overlay" }),
          JSON.stringify({ requestHash }), result.created ? "BATTLEFIELD_CREATED" : "BATTLEFIELD_REUSED", JSON.stringify(summary));
      return { battlefield, created: result.created, reused: !result.created, linkedLead, createdLead,
        createdCompany, createdOpportunity, replayed: false };
    })();
  }

  function validateExistingSelections(input: NewBattlefieldIntakeInput) {
    if (input.company.mode === "create" && input.opportunity.mode === "existing") {
      throw invalid("NEW_COMPANY_REQUIRES_NEW_OPPORTUNITY", "A newly reviewed Company requires an explicitly reviewed new Opportunity.");
    }
    if (input.lead.mode === "existing" && !database.prepare("SELECT id FROM leads WHERE id=?").get(input.lead.id)) throw notFound("LEAD_NOT_FOUND", "Selected Lead was not found.");
    if (input.company.mode === "existing" && !database.prepare("SELECT id FROM companies WHERE id=?").get(input.company.id)) throw notFound("COMPANY_NOT_FOUND", "Selected Company was not found.");
    if (input.opportunity.mode === "existing") {
      const row = database.prepare("SELECT company_id AS companyId FROM opportunities WHERE id=?").get(input.opportunity.id) as any;
      if (!row) throw notFound("OPPORTUNITY_NOT_FOUND", "Selected Opportunity was not found.");
      if (input.company.mode === "existing" && Number(row.companyId || 0) !== input.company.id) throw invalid("OPPORTUNITY_COMPANY_MISMATCH", "Opportunity does not belong to the reviewed Company.");
    }
  }

  function findLeadCandidates(value: { name:string; email:string; linkedinUrl:string }): Candidate[] {
    const email = value.email.trim().toLowerCase(); const linkedin = value.linkedinUrl.trim().toLowerCase();
    const name = value.name.trim().toLowerCase();
    return (database.prepare(`SELECT id, name, email, company, job_title AS jobTitle FROM leads
      WHERE (?!='' AND lower(trim(email))=?) OR (?!='' AND lower(trim(linkedin_url))=?) OR lower(trim(name))=?
      ORDER BY updated_at DESC, id DESC LIMIT 5`).all(email,email,linkedin,linkedin,name) as any[])
      .map(row => ({ id:Number(row.id), label:String(row.name||"Stored person"), detail:[row.jobTitle,row.company,row.email].filter(Boolean).join(" · ") }));
  }
  function findCompanyCandidates(name: string): Candidate[] {
    const normalized = normalizeCompanyName(name);
    return (database.prepare(`SELECT id,name,domain,country FROM companies WHERE normalized_name=? ORDER BY id LIMIT 5`).all(normalized) as any[])
      .map(row => ({ id:Number(row.id), label:String(row.name), detail:[row.domain,row.country].filter(Boolean).join(" · ") }));
  }
  function createLead(value: Extract<NewBattlefieldIntakeInput["lead"],{mode:"create"}>, companyName:string) {
    const result = database.prepare(`INSERT INTO leads
      (name, company, job_title, email, phone, linkedin_url, web_address, location, platform, status, sync_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'LinkedIn', 'active', 'local')`)
      .run(value.name, companyName, value.jobTitle, value.email, value.phone, value.linkedinUrl, value.linkedinUrl, value.location);
    return Number(result.lastInsertRowid);
  }
  function createCompany(value: Extract<NewBattlefieldIntakeInput["company"],{mode:"create"}>) {
    const result = database.prepare(`INSERT INTO companies
      (name, normalized_name, website, domain, country, industry) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(value.name, normalizeCompanyName(value.name), value.website, value.domain, value.country, value.industry);
    return Number(result.lastInsertRowid);
  }
  function createOpportunity(companyId:number, value:Extract<NewBattlefieldIntakeInput["opportunity"],{mode:"create"}>) {
    const result = database.prepare(`INSERT INTO opportunities (company_id,title,description,stage,status)
      VALUES (?, ?, ?, 'discovery', 'open')`).run(companyId,value.title,value.description);
    return Number(result.lastInsertRowid);
  }
  function readAudit(key:string) {
    const row = database.prepare(`SELECT command_type AS commandType, target_entity_id AS battlefieldId,
      expected_state_json AS expectedState, summary FROM battlefield_command_audit WHERE idempotency_key=?`).get(key) as any;
    if (!row) return null;
    if (row.commandType !== "new_battlefield_intake") {
      throw conflict("IDEMPOTENCY_KEY_CONFLICT", "This confirmation key belongs to a different command.");
    }
    const expected = parseObject(row.expectedState); const summary = parseObject(row.summary);
    return { battlefieldId:Number(row.battlefieldId), requestHash:String(expected.requestHash||""), created:Boolean(summary.created),
      linkedLead:Boolean(summary.linkedLead), createdLead:Boolean(summary.createdLead), createdCompany:Boolean(summary.createdCompany), createdOpportunity:Boolean(summary.createdOpportunity) };
  }
  return { listOptions, preview, commit };
}

function hashInput(input:NewBattlefieldCommitInput) { const { idempotencyKey:_key, confirmation:_confirmation, ...reviewed }=input; return createHash("sha256").update(JSON.stringify(reviewed)).digest("hex"); }
function parseObject(value:unknown){try{const parsed=JSON.parse(String(value||"{}"));return parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed:{};}catch{return {};}}
function conflict(code:string,message:string,candidates?:Candidate[]){const error=new BattleFieldCommandError(409,code,message) as BattleFieldCommandError & { candidates?:Candidate[] };error.candidates=candidates;return error;}
function notFound(code:string,message:string){return new BattleFieldCommandError(404,code,message);}
function invalid(code:string,message:string){return new BattleFieldCommandError(422,code,message);}
