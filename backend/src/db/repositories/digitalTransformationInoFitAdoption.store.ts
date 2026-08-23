import type Database from "better-sqlite3";
import { createBattlefieldsCommandSafetyStore } from "./battlefieldsCommandSafety.store";

export type AdoptionRow = Record<string, any>;

export function createDigitalTransformationInoFitAdoptionStore(database: Database.Database) {
  const safety = createBattlefieldsCommandSafetyStore(database);
  const one = (sql: string, ...params: unknown[]) => database.prepare(sql).get(...params) as AdoptionRow | undefined;
  const all = (sql: string, ...params: unknown[]) => database.prepare(sql).all(...params) as AdoptionRow[];
  return {
    transaction<T>(work: () => T) { return database.transaction(work)(); },
    auditByKey: safety.getAuditByKey,
    insertAudit: safety.insertAudit,
    promotion: (id: number) => one("SELECT * FROM transformation_initiative_opportunity_links WHERE id=?", id) || null,
    opportunity: (id: number) => one("SELECT id,company_id companyId,stage,status FROM opportunities WHERE id=?", id) || null,
    strategyVersion: (id: number) => one("SELECT id,opportunity_id opportunityId FROM opportunity_commercial_strategy_versions WHERE id=?", id) || null,
    initiative: (id: number) => one("SELECT id,map_version_id mapVersionId FROM transformation_initiatives WHERE id=?", id) || null,
    map: (id: number) => one("SELECT id,company_id companyId,lifecycle,capability_library_version_id capabilityLibraryVersionId,playbook_version_id playbookVersionId FROM company_transformation_map_versions WHERE id=?", id) || null,
    library: (id: number) => one("SELECT id FROM capability_library_versions WHERE id=?", id) || null,
    playbook: (id: number) => one("SELECT id,capability_library_version_id capabilityLibraryVersionId FROM industry_playbook_versions WHERE id=?", id) || null,
    strategy: (opportunityId: number) => one(`SELECT a.current_version_id currentVersionId,a.row_version rowVersion,
      v.opportunity_id versionOpportunityId,v.strategy,v.review_state reviewState
      FROM opportunity_commercial_strategies a LEFT JOIN opportunity_commercial_strategy_versions v ON v.id=a.current_version_id
      WHERE a.opportunity_id=?`, opportunityId) || null,
    parent: (opportunityId: number) => one(`SELECT id,scope_type scopeType,company_id companyId,opportunity_id opportunityId,
      offer,confidence,status,current_version_id currentVersionId,version_row_version versionRowVersion
      FROM inofit_offers WHERE scope_type='opportunity' AND opportunity_id=?`, opportunityId) || null,
    version: (id: number) => one("SELECT * FROM inofit_offer_versions WHERE id=?", id) || null,
    versionCount: (parentId: number) => Number(one("SELECT COUNT(*) value FROM inofit_offer_versions WHERE inofit_offer_id=?", parentId)!.value),
    nextVersion: (parentId: number) => Number(one("SELECT COALESCE(MAX(version_number),0)+1 value FROM inofit_offer_versions WHERE inofit_offer_id=?", parentId)!.value),
    createParent(opportunityId: number, companyId: number) {
      const result = database.prepare(`INSERT INTO inofit_offers(scope_type,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version)
        VALUES('opportunity',?,?,'','','active',NULL,0)`).run(companyId, opportunityId);
      return Number(result.lastInsertRowid);
    },
    assignLegacyParentCompany(parentId:number,opportunityId:number,companyId:number){
      return database.prepare("UPDATE inofit_offers SET company_id=? WHERE id=? AND scope_type='opportunity' AND opportunity_id=? AND company_id IS NULL AND current_version_id IS NULL AND version_row_version=0")
        .run(companyId,parentId,opportunityId).changes;
    },
    evidence(initiativeId: number, mapVersionId: number) {
      return all(`SELECT c.id claimId,c.claim_type claimType,c.statement,c.confidence_context confidenceContext,
        e.source_evidence_id sourceEvidenceId,e.source_type_snapshot sourceType,e.title_snapshot title,
        e.excerpt_snapshot excerpt,e.observed_at_snapshot observedAt,e.confidence_snapshot evidenceConfidence,e.content_hash contentHash
        FROM transformation_claims c JOIN transformation_claim_evidence e ON e.claim_id=c.id
        WHERE c.initiative_id=? AND c.map_version_id=? ORDER BY c.id,e.id`, initiativeId, mapVersionId);
    },
    insertVersion(input: AdoptionRow) {
      const result = database.prepare(`INSERT INTO inofit_offer_versions
        (inofit_offer_id,version_number,parent_version_id,offer,confidence,map_version_id,initiative_id,strategy_version_id,
         capability_library_version_id,playbook_version_id,source_opportunity_inofit_version_id,opportunity_id,
         evidence_snapshot_json,provenance_json,created_by)
        VALUES(?,?,?,?,?,?,?,?,?,?,NULL,?,?,?,?)`).run(input.parentId, input.versionNumber, input.previousVersionId,
          input.offer, input.confidence, input.mapVersionId, input.initiativeId, input.strategyVersionId,
          input.capabilityLibraryVersionId, input.playbookVersionId, input.opportunityId,
          input.evidenceJson, input.provenanceJson, input.actorId);
      return Number(result.lastInsertRowid);
    },
    materialize(input: AdoptionRow) {
      const pointerClause = input.previousVersionId === null ? "current_version_id IS NULL" : "current_version_id=?";
      const companyClause = input.companyId === null ? "company_id IS NULL" : "company_id=?";
      const params = [input.offer,input.confidence,input.versionId,input.now,input.parentId,input.opportunityId,
        ...(input.companyId === null ? [] : [input.companyId]),
        ...(input.previousVersionId === null ? [] : [input.previousVersionId]),input.rowVersion,input.status];
      return database.prepare(`UPDATE inofit_offers SET offer=?,confidence=?,current_version_id=?,version_row_version=version_row_version+1,updated_at=?
        WHERE id=? AND scope_type='opportunity' AND opportunity_id=? AND ${companyClause} AND ${pointerClause} AND version_row_version=? AND status=?`).run(...params).changes;
    }
  };
}
