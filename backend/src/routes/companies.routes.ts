import { Router } from "express";
import { companiesRepo } from "../db/repositories/companies.repo";
import { db } from "../db";
import { normalizeCompanyName } from "../db/accountBasedMigration";
import { companyInputSchema, companyPatchSchema } from "../schemas/company.schema";
import { parseBody } from "../schemas";
import { asyncRoute } from "../utils/asyncRoute";
import { generateB3Automation, generateOpportunityAutomation } from "../services/ai/aiClient";
import { b3ProfilesRepo } from "../db/repositories/b3Profiles.repo";
import { inofitOffersRepo } from "../db/repositories/inofitOffers.repo";
import { sourceEvidenceRepo } from "../db/repositories/sourceEvidence.repo";
import { decisionBriefsRepo } from "../db/repositories/decisionBriefs.repo";
import { buildCompanyDecisionBriefs } from "../services/contactDiscovery.service";
import { refreshCompanyBriefSet } from "../services/briefs/briefRefresh.service";

export const companiesRouter = Router();

companiesRouter.get("/companies", (_req, res) => res.json(db.prepare(`SELECT
  c.id, c.name, c.normalized_name AS normalizedName, c.website, c.domain,
  c.linkedin_url AS linkedinUrl, c.country, c.city, c.industry, c.status,
  COUNT(DISTINCT r.lead_id) AS knownLeads,
  MAX(COALESCE(l.priority_score, 0)) AS priorityScore,
  CASE WHEN b.id IS NULL THEN 0 ELSE 1 END AS hasB3,
  CASE WHEN fit.id IS NULL THEN 0 ELSE 1 END AS hasInofit,
  (SELECT title FROM opportunities o WHERE o.company_id=c.id AND o.status='open' ORDER BY o.updated_at DESC LIMIT 1) AS mainOpportunity,
  (SELECT l2.name FROM lead_company_roles r2 JOIN leads l2 ON l2.id=r2.lead_id
    WHERE r2.company_id=c.id ORDER BY l2.priority_score DESC, r2.is_primary DESC LIMIT 1) AS bestEntryPerson,
  (SELECT summary FROM decision_briefs d WHERE d.entity_type='company' AND d.entity_id=c.id
    AND d.brief_type IN ('company_next_best_action','company_entry') AND d.status='active' ORDER BY d.id DESC LIMIT 1) AS nextAction
  FROM companies c
  LEFT JOIN lead_company_roles r ON r.company_id=c.id
  LEFT JOIN leads l ON l.id=r.lead_id
  LEFT JOIN b3_profiles b ON b.company_id=c.id AND b.status='active'
  LEFT JOIN inofit_offers fit ON fit.company_id=c.id AND fit.scope_type='company' AND fit.status='active'
  GROUP BY c.id ORDER BY priorityScore DESC, c.name`).all()));
companiesRouter.get("/companies/:id", (req, res) => {
  const id = Number(req.params.id);
  const company = companiesRepo.get(id);
  if (!company) return res.status(404).json({ error: "Company not found" });
  const leads = db.prepare(`SELECT l.id, l.name, l.job_title AS jobTitle, l.priority_level AS priorityLevel,
    l.priority_score AS priorityScore, l.status, l.date_msg_sent AS dateMsgSent, l.answer,
    l.msg, l.priority_action AS priorityAction, r.role_title AS roleTitle, r.is_primary AS isPrimary
    FROM lead_company_roles r JOIN leads l ON l.id=r.lead_id WHERE r.company_id=? ORDER BY r.is_primary DESC, l.name`).all(id);
  const b3 = db.prepare("SELECT * FROM b3_profiles WHERE company_id=?").get(id) || null;
  const inofit = db.prepare("SELECT * FROM inofit_offers WHERE scope_type='company' AND company_id=? ORDER BY id DESC LIMIT 1").get(id) || null;
  const opportunities = db.prepare("SELECT * FROM opportunities WHERE company_id=? ORDER BY updated_at DESC, id DESC").all(id);
  res.json({ ...company, leads, b3, inofit, opportunities });
});

companiesRouter.get("/companies/:id/source-evidence", (req, res) => {
  res.json(db.prepare(`SELECT id, source_type, title, url, excerpt, confidence, created_at
    FROM source_evidence WHERE company_id=? ORDER BY created_at DESC, id DESC`).all(Number(req.params.id)));
});

companiesRouter.get("/companies/:id/timeline", (req, res) => {
  const id = Number(req.params.id);
  res.json(db.prepare(`
    SELECT 'lead_linked' AS type, l.name AS title, r.created_at AS occurredAt, l.id AS entityId
      FROM lead_company_roles r JOIN leads l ON l.id=r.lead_id WHERE r.company_id=?
    UNION ALL SELECT 'message_sent', l.name, e.created_at, l.id FROM outreach_events e
      JOIN leads l ON l.id=e.lead_id WHERE l.primary_company_id=?
    UNION ALL SELECT 'meeting_scheduled', m.title, m.created_at, m.id FROM meetings m
      JOIN leads l ON l.id=m.lead_id WHERE l.primary_company_id=?
    UNION ALL SELECT 'evidence_added', s.title, s.created_at, s.id FROM source_evidence s WHERE s.company_id=?
    ORDER BY occurredAt DESC LIMIT 40`).all(id, id, id, id));
});
companiesRouter.post("/companies", (req, res) => {
  const input = parseBody(companyInputSchema, req.body);
  const company = companiesRepo.create(input.name, normalizeCompanyName(input.name), input);
  refreshBriefsSafely(Number(company.id));
  res.status(201).json(company);
});
companiesRouter.patch("/companies/:id", (req, res) => {
  const id = Number(req.params.id);
  const current = companiesRepo.get(id);
  if (!current) return res.status(404).json({ error: "Company not found" });
  const input = parseBody(companyPatchSchema, req.body);
  const company = companiesRepo.update(id, {
    ...input,
    normalizedName: input.name ? normalizeCompanyName(input.name) : current.normalizedName
  });
  refreshBriefsSafely(id);
  res.json(company);
});
companiesRouter.get("/companies/:id/leads", (req, res) => {
  res.json(db.prepare(`SELECT l.id, l.name, l.job_title AS jobTitle, l.priority_level AS priorityLevel,
    l.priority_score AS priorityScore, l.status, r.role_title AS roleTitle, r.is_primary AS isPrimary
    FROM lead_company_roles r JOIN leads l ON l.id=r.lead_id
    WHERE r.company_id=? ORDER BY r.is_primary DESC, l.priority_score DESC, l.name`).all(Number(req.params.id)));
});
companiesRouter.get("/companies/:id/opportunities", (req, res) => {
  res.json(db.prepare("SELECT * FROM opportunities WHERE company_id=? ORDER BY updated_at DESC, id DESC").all(Number(req.params.id)));
});
companiesRouter.post("/companies/:id/generate-b3", asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const company = companiesRepo.get(id);
  if (!company) return res.status(404).json({ error: "Company not found" });
  const existing = b3ProfilesRepo.getByCompany(id) as any;
  const preview = Boolean(req.body?.preview);
  if (existing && !req.body?.force) return res.json({ ok: true, status: "reused", b3: existing });
  const leads = db.prepare(`SELECT l.id, l.name, l.job_title AS jobTitle, p.snapshot AS p3Snapshot, p.card AS p3Card
    FROM lead_company_roles r JOIN leads l ON l.id=r.lead_id LEFT JOIN p3_analysis p ON p.lead_id=l.id
    WHERE r.company_id=?`).all(id);
  const evidence = db.prepare("SELECT source_type, title, url, excerpt, confidence FROM source_evidence WHERE company_id=? ORDER BY created_at DESC LIMIT 30").all(id);
  const generated = await generateB3Automation({ scope: "company", company, leads, evidence });
  if (preview) {
    return res.json({
      ok: true,
      status: "draft",
      existing: Boolean(existing),
      draft: {
        snapshot: generated.b3Snapshot || "",
        card: generated.b3Card || "",
        confidence: generated.confidence || "",
        evidenceLimitations: generated.evidenceLimitations || ""
      }
    });
  }
  const b3 = b3ProfilesRepo.upsert(id, { snapshot: generated.b3Snapshot, card: generated.b3Card, confidence: generated.confidence, evidenceLimitations: generated.evidenceLimitations });
  sourceEvidenceRepo.create({ scopeType: "company", companyId: id, sourceType: "b3_evidence", title: "Generated company B3", excerpt: generated.b3Snapshot || "", confidence: generated.confidence || "" });
  refreshBriefsSafely(id);
  res.json({ ok: true, status: "generated", b3 });
}));
companiesRouter.post("/companies/:id/apply-b3", asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const company = companiesRepo.get(id);
  if (!company) return res.status(404).json({ error: "Company not found" });
  const existing = b3ProfilesRepo.getByCompany(id) as any;
  if (existing && !req.body?.replaceExisting) {
    return res.status(409).json({ ok: false, error: { code: "B3_EXISTS", message: "This company already has a B3. Confirm replacement before applying a new draft." } });
  }
  const snapshot = String(req.body?.snapshot || "").trim();
  const card = String(req.body?.card || "").trim();
  if (!snapshot && !card) {
    return res.status(422).json({ ok: false, error: { code: "B3_EMPTY", message: "Review draft is empty. Generate or write B3 content before applying." } });
  }
  const b3 = b3ProfilesRepo.upsert(id, {
    snapshot,
    card,
    confidence: String(req.body?.confidence || ""),
    evidenceLimitations: String(req.body?.evidenceLimitations || "")
  });
  sourceEvidenceRepo.create({
    scopeType: "company",
    companyId: id,
    sourceType: "b3_evidence",
    title: existing ? "Reviewed replacement company B3" : "Reviewed company B3",
    excerpt: snapshot || card,
    confidence: String(req.body?.confidence || "")
  });
  refreshBriefsSafely(id);
  res.json({ ok: true, status: existing ? "replaced" : "applied", b3 });
}));
companiesRouter.post("/companies/:id/generate-inofit", asyncRoute(async (req, res) => {
  const id = Number(req.params.id);
  const company = companiesRepo.get(id);
  if (!company) return res.status(404).json({ error: "Company not found" });
  const existing = inofitOffersRepo.getCompany(id);
  if (existing && !req.body?.force) return res.json({ ok: true, status: "reused", inofit: existing });
  const b3 = b3ProfilesRepo.getByCompany(id);
  if (!b3) return res.status(409).json({ ok: false, error: { code: "B3_REQUIRED", message: "Generate company B3 before Company InoFit." } });
  const generated = await generateOpportunityAutomation({ scope: "company", company, b3 });
  inofitOffersRepo.upsertCompany(id, generated.inofitOffer || "", generated.confidence || "");
  const inofit = inofitOffersRepo.getCompany(id);
  sourceEvidenceRepo.create({ scopeType: "company", companyId: id, sourceType: "inofit_evidence", title: "Generated Company InoFit", excerpt: generated.inofitOffer || "", confidence: generated.confidence || "" });
  const briefs = buildCompanyDecisionBriefs(company, b3, generated);
  const briefIds = {
    opportunityMap: decisionBriefsRepo.upsertCompany(id, "company_opportunity_map", briefs.opportunityMap),
    contactDiscoveryPlan: decisionBriefsRepo.upsertCompany(id, "contact_discovery_plan", briefs.contactDiscoveryPlan),
    nextBestAction: decisionBriefsRepo.upsertCompany(id, "company_next_best_action", briefs.nextBestAction)
  };
  refreshBriefsSafely(id);
  res.json({ ok: true, status: "generated", inofit, opportunities: generated.opportunities || [], briefs, briefIds });
}));

function refreshBriefsSafely(companyId: number) {
  try {
    refreshCompanyBriefSet(companyId);
  } catch (error) {
    console.warn(`Decision brief refresh failed for company ${companyId}:`, error);
  }
}
