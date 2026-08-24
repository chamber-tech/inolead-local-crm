import type Database from "better-sqlite3";
import { createBattlefieldsCommandSafetyStore } from "./battlefieldsCommandSafety.store";

export type LeadEntryAdoptionRow = Record<string, any>;

export function createDigitalTransformationLeadEntryInoFitAdoptionStore(database: Database.Database) {
  const safety = createBattlefieldsCommandSafetyStore(database);
  const one = (sql: string, ...params: unknown[]) => database.prepare(sql).get(...params) as LeadEntryAdoptionRow | undefined;
  const all = (sql: string, ...params: unknown[]) => database.prepare(sql).all(...params) as LeadEntryAdoptionRow[];
  return {
    transaction<T>(work: () => T) { return database.transaction(work)(); },
    auditByKey: safety.getAuditByKey,
    insertAudit: safety.insertAudit,
    opportunity: (id: number) => one("SELECT id,company_id companyId,stage,status FROM opportunities WHERE id=?", id) || null,
    lead: (id: number) => one(`SELECT l.id,l.primary_company_id primaryCompanyId,l.company,l.job_title jobTitle,l.location,l.platform,
      p.snapshot p3Snapshot,p.card p3Card,p.confidence p3Confidence,p.evidence_limitations p3EvidenceLimitations
      FROM leads l LEFT JOIN p3_analysis p ON p.lead_id=l.id WHERE l.id=?`, id) || null,
    leadLinked: (opportunityId: number, leadId: number) => Boolean(one(
      "SELECT 1 FROM opportunity_leads WHERE opportunity_id=? AND lead_id=?", opportunityId, leadId)),
    strategy: (opportunityId: number) => one(`SELECT a.opportunity_id authorityOpportunityId,a.current_version_id currentVersionId,a.row_version rowVersion,
      v.opportunity_id versionOpportunityId,v.strategy,v.review_state reviewState
      FROM opportunity_commercial_strategies a LEFT JOIN opportunity_commercial_strategy_versions v ON v.id=a.current_version_id
      WHERE a.opportunity_id=?`, opportunityId) || null,
    strategyVersion: (id: number) => one("SELECT id,opportunity_id opportunityId FROM opportunity_commercial_strategy_versions WHERE id=?", id) || null,
    currentOpportunityInoFit: (opportunityId: number) => one(`SELECT p.id parentId,p.scope_type parentScopeType,p.company_id parentCompanyId,
      p.opportunity_id parentOpportunityId,p.offer parentOffer,p.confidence parentConfidence,p.status parentStatus,
      p.current_version_id parentCurrentVersionId,p.version_row_version parentVersionRowVersion,v.*
      FROM inofit_offers p LEFT JOIN inofit_offer_versions v ON v.id=p.current_version_id
      WHERE p.scope_type='opportunity' AND p.opportunity_id=?`, opportunityId) || null,
    inofitVersion: (id: number) => one("SELECT * FROM inofit_offer_versions WHERE id=?", id) || null,
    inofitParent: (id: number) => one(`SELECT id,scope_type scopeType,lead_id leadId,company_id companyId,opportunity_id opportunityId,
      offer,confidence,status,current_version_id currentVersionId,version_row_version versionRowVersion
      FROM inofit_offers WHERE id=?`, id) || null,
    inofitVersionCount: (parentId: number) => Number(one(
      "SELECT COUNT(*) value FROM inofit_offer_versions WHERE inofit_offer_id=?", parentId)!.value),
    map: (id: number) => one(`SELECT id,company_id companyId,lifecycle,capability_library_version_id capabilityLibraryVersionId,
      playbook_version_id playbookVersionId FROM company_transformation_map_versions WHERE id=?`, id) || null,
    initiative: (id: number) => one("SELECT id,map_version_id mapVersionId,status FROM transformation_initiatives WHERE id=?", id) || null,
    playbook: (id: number) => one("SELECT id,capability_library_version_id capabilityLibraryVersionId FROM industry_playbook_versions WHERE id=?", id) || null,
    proposalCandidates: (opportunityId: number, inofitVersionId: number) => all(`SELECT p.artifact_id artifactId,p.artifact_version_id artifactVersionId,
      p.opportunity_id opportunityId,p.strategy_version_id strategyVersionId,p.map_version_id mapVersionId,
      p.opportunity_inofit_version_id opportunityInoFitVersionId,p.capability_library_version_id capabilityLibraryVersionId,
      p.playbook_version_id playbookVersionId,p.thesis_snapshot thesisSnapshot,
      a.company_id companyId,a.artifact_type artifactType,a.status artifactStatus,a.current_version_id currentVersionId,
      a.content_json parentContentJson,a.markdown_content parentMarkdownContent,a.content_format parentContentFormat,
      v.artifact_id versionArtifactId,v.content_json versionContentJson,v.markdown_content versionMarkdownContent,
      v.content_format versionContentFormat
      FROM artifact_version_transformation_provenance p
      JOIN sales_artifacts a ON a.id=p.artifact_id AND a.current_version_id=p.artifact_version_id
      LEFT JOIN artifact_versions v ON v.id=p.artifact_version_id
      WHERE p.opportunity_id=? AND p.opportunity_inofit_version_id=? ORDER BY p.artifact_id,p.artifact_version_id`,
      opportunityId, inofitVersionId),
    proposalInitiativeIds: (versionId: number) => all(`SELECT initiative_id initiativeId
      FROM artifact_version_transformation_initiatives WHERE artifact_version_id=? ORDER BY initiative_id`, versionId)
      .map(row => Number(row.initiativeId)),
    leadEntryParent: (leadId: number, companyId: number) => one(`SELECT id,scope_type scopeType,lead_id leadId,company_id companyId,
      opportunity_id opportunityId,offer,confidence,status,current_version_id currentVersionId,version_row_version versionRowVersion
      FROM inofit_offers WHERE scope_type='lead_entry' AND lead_id=? AND company_id=?`, leadId, companyId) || null,
    createLeadEntryParent(leadId: number, companyId: number) {
      const result = database.prepare(`INSERT INTO inofit_offers
        (scope_type,lead_id,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version)
        VALUES('lead_entry',?,?,NULL,'','','active',NULL,0)`).run(leadId, companyId);
      return Number(result.lastInsertRowid);
    },
    nextVersion: (parentId: number) => Number(one(
      "SELECT COALESCE(MAX(version_number),0)+1 value FROM inofit_offer_versions WHERE inofit_offer_id=?", parentId)!.value),
    insertVersion(input: LeadEntryAdoptionRow) {
      const result = database.prepare(`INSERT INTO inofit_offer_versions
        (inofit_offer_id,version_number,parent_version_id,offer,confidence,map_version_id,initiative_id,strategy_version_id,
         capability_library_version_id,playbook_version_id,source_opportunity_inofit_version_id,opportunity_id,
         evidence_snapshot_json,provenance_json,created_by)
        VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(input.parentId, input.versionNumber, input.previousVersionId,
          input.offer, input.confidence, input.mapVersionId, input.initiativeId, input.strategyVersionId,
          input.capabilityLibraryVersionId, input.playbookVersionId, input.sourceOpportunityInoFitVersionId,
          input.opportunityId, input.evidenceJson, input.provenanceJson, input.actorId);
      return Number(result.lastInsertRowid);
    },
    materialize(input: LeadEntryAdoptionRow) {
      const pointerClause = input.previousVersionId === null ? "current_version_id IS NULL" : "current_version_id=?";
      const params = [input.offer, input.confidence, input.versionId, input.now, input.parentId, input.leadId, input.companyId,
        ...(input.previousVersionId === null ? [] : [input.previousVersionId]), input.rowVersion];
      return database.prepare(`UPDATE inofit_offers SET offer=?,confidence=?,current_version_id=?,
        version_row_version=version_row_version+1,updated_at=?
        WHERE id=? AND scope_type='lead_entry' AND lead_id=? AND company_id=? AND opportunity_id IS NULL
        AND status='active' AND ${pointerClause} AND version_row_version=?`).run(...params).changes;
    }
  };
}
