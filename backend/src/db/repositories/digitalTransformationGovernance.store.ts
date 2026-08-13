import type Database from "better-sqlite3";
import { createBattlefieldsCommandSafetyStore } from "./battlefieldsCommandSafety.store";

export type GovernanceRow = Record<string, any>;

export function createDigitalTransformationGovernanceStore(database: Database.Database) {
  const safety = createBattlefieldsCommandSafetyStore(database);
  const one = (sql: string, ...params: unknown[]) => database.prepare(sql).get(...params) as GovernanceRow | undefined;
  const all = (sql: string, ...params: unknown[]) => database.prepare(sql).all(...params) as GovernanceRow[];

  return {
    database,
    transaction<T>(work: () => T) { return database.transaction(work)(); },
    auditByKey: safety.getAuditByKey,
    insertAudit: safety.insertAudit,
    opportunity: (id: number) => one("SELECT id,company_id companyId,stage FROM opportunities WHERE id=?", id) || null,
    strategyAuthority: (opportunityId: number) => one("SELECT opportunity_id opportunityId,current_version_id currentVersionId,row_version rowVersion FROM opportunity_commercial_strategies WHERE opportunity_id=?", opportunityId) || null,
    nextStrategyVersion: (opportunityId: number) => Number(one("SELECT COALESCE(MAX(version_number),0)+1 value FROM opportunity_commercial_strategy_versions WHERE opportunity_id=?", opportunityId)!.value),
    insertStrategyVersion(input: GovernanceRow) {
      const result = database.prepare(`INSERT INTO opportunity_commercial_strategy_versions
        (opportunity_id,version_number,strategy,review_state,reason,source,compatibility_signals_json,actor_json,reviewed_by,reviewed_at)
        VALUES(?,?,?,'reviewed',?,'manual_review','[]',?,?,?)`).run(input.opportunityId, input.versionNumber, input.strategy, input.reason, input.actorJson, input.actorId, input.now);
      return Number(result.lastInsertRowid);
    },
    insertStrategyAuthority(opportunityId: number, versionId: number, actorId: string, now: string) {
      return database.prepare(`INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id,row_version,updated_by,updated_at)
        VALUES(?,?,1,?,?)`).run(opportunityId, versionId, actorId, now).changes;
    },
    switchStrategyAuthority(opportunityId: number, currentVersionId: number, rowVersion: number, nextVersionId: number, actorId: string, now: string) {
      return database.prepare(`UPDATE opportunity_commercial_strategies SET current_version_id=?,row_version=row_version+1,updated_by=?,updated_at=?
        WHERE opportunity_id=? AND current_version_id=? AND row_version=?`).run(nextVersionId, actorId, now, opportunityId, currentVersionId, rowVersion).changes;
    },
    company: (id: number) => one("SELECT id,industry FROM companies WHERE id=?", id) || null,
    industry: (id: number) => one("SELECT id FROM industry_taxonomy WHERE id=?", id) || null,
    classificationAuthority: (companyId: number) => one("SELECT company_id companyId,current_reviewed_version_id currentVersionId,row_version rowVersion FROM company_industry_classifications WHERE company_id=?", companyId) || null,
    nextClassificationVersion: (companyId: number) => Number(one("SELECT COALESCE(MAX(version_number),0)+1 value FROM company_industry_classification_versions WHERE company_id=?", companyId)!.value),
    insertClassificationVersion(input: GovernanceRow) {
      const result = database.prepare(`INSERT INTO company_industry_classification_versions
        (company_id,version_number,industry_id,review_state,confidence_context,source,compatibility_signals_json,provenance_json,actor_json,reviewed_by,reviewed_at)
        VALUES(?,?,?,'reviewed',?,'manual_review','[]','{}',?,?,?)`).run(input.companyId, input.versionNumber, input.industryId, input.confidenceContext, input.actorJson, input.actorId, input.now);
      return Number(result.lastInsertRowid);
    },
    insertClassificationAuthority(companyId: number, versionId: number, actorId: string, now: string) {
      return database.prepare(`INSERT INTO company_industry_classifications(company_id,current_reviewed_version_id,row_version,updated_by,updated_at)
        VALUES(?,?,1,?,?)`).run(companyId, versionId, actorId, now).changes;
    },
    switchClassificationAuthority(companyId: number, currentVersionId: number, rowVersion: number, nextVersionId: number, actorId: string, now: string) {
      return database.prepare(`UPDATE company_industry_classifications SET current_reviewed_version_id=?,row_version=row_version+1,updated_by=?,updated_at=?
        WHERE company_id=? AND current_reviewed_version_id=? AND row_version=?`).run(nextVersionId, actorId, now, companyId, currentVersionId, rowVersion).changes;
    },
    capabilityVersion: (id: number) => one("SELECT * FROM capability_library_versions WHERE id=?", id) || null,
    activeCapability: () => one("SELECT * FROM capability_library_versions WHERE lifecycle='active'") || null,
    capabilityDefinitions: (versionId: number) => all("SELECT * FROM capability_definitions WHERE library_version_id=? ORDER BY capability_key,id", versionId),
    publishCapability(id: number, rowVersion: number, actorId: string, now: string) {
      return database.prepare(`UPDATE capability_library_versions SET lifecycle='active',published_by=?,published_at=?,row_version=row_version+1
        WHERE id=? AND lifecycle='draft' AND row_version=?`).run(actorId, now, id, rowVersion).changes;
    },
    deprecateCapability(id: number, rowVersion: number) {
      return database.prepare("UPDATE capability_library_versions SET lifecycle='deprecated',row_version=row_version+1 WHERE id=? AND lifecycle='active' AND row_version=?").run(id, rowVersion).changes;
    },
    playbook: (id: number) => one("SELECT * FROM industry_playbook_versions WHERE id=?", id) || null,
    activePlaybook: (industryId: number) => one("SELECT * FROM industry_playbook_versions WHERE industry_id=? AND lifecycle='active'", industryId) || null,
    playbookCapabilityLinks: (id: number) => all(`SELECT pc.capability_definition_id capabilityId,pc.capability_library_version_id libraryId,
      d.library_version_id definitionLibraryId FROM industry_playbook_capabilities pc
      LEFT JOIN capability_definitions d ON d.id=pc.capability_definition_id WHERE pc.playbook_version_id=? ORDER BY pc.capability_definition_id`, id),
    publishPlaybook(id: number, rowVersion: number, actorId: string, now: string) {
      return database.prepare(`UPDATE industry_playbook_versions SET lifecycle='active',published_by=?,published_at=?,row_version=row_version+1
        WHERE id=? AND lifecycle='draft' AND row_version=?`).run(actorId, now, id, rowVersion).changes;
    },
    deprecatePlaybook(id: number, rowVersion: number) {
      return database.prepare("UPDATE industry_playbook_versions SET lifecycle='deprecated',row_version=row_version+1 WHERE id=? AND lifecycle='active' AND row_version=?").run(id, rowVersion).changes;
    },
    mapAggregate: (companyId: number) => one("SELECT id,company_id companyId,current_reviewed_version_id currentVersionId,row_version rowVersion FROM company_transformation_maps WHERE company_id=?", companyId) || null,
    mapVersion: (companyId: number, id: number) => one("SELECT * FROM company_transformation_map_versions WHERE company_id=? AND id=?", companyId, id) || null,
    classificationVersion: (id: number) => one("SELECT * FROM company_industry_classification_versions WHERE id=?", id) || null,
    initiatives: (mapVersionId: number) => all("SELECT * FROM transformation_initiatives WHERE map_version_id=? ORDER BY id", mapVersionId),
    initiativeCapabilityLinks: (mapVersionId: number) => all(`SELECT ic.initiative_id initiativeId,i.map_version_id initiativeMapId,
      ic.map_version_id linkMapId,ic.capability_definition_id capabilityId,
      ic.capability_library_version_id linkLibraryId,d.library_version_id definitionLibraryId
      FROM transformation_initiative_capabilities ic LEFT JOIN transformation_initiatives i ON i.id=ic.initiative_id
      LEFT JOIN capability_definitions d ON d.id=ic.capability_definition_id
      WHERE ic.map_version_id=? OR i.map_version_id=? ORDER BY ic.initiative_id,ic.capability_definition_id`, mapVersionId, mapVersionId),
    claims: (mapVersionId: number) => all("SELECT * FROM transformation_claims WHERE map_version_id=? ORDER BY id", mapVersionId),
    claimInitiativeRelations: (mapVersionId: number) => all(`SELECT c.id claimId,c.map_version_id claimMapVersionId,
      c.initiative_id initiativeId,i.map_version_id initiativeMapVersionId
      FROM transformation_claims c LEFT JOIN transformation_initiatives i ON i.id=c.initiative_id
      WHERE c.map_version_id=? ORDER BY c.id`, mapVersionId),
    evidence: (claimId: number) => all("SELECT * FROM transformation_claim_evidence WHERE claim_id=? ORDER BY id", claimId),
    supersedeMap(id: number) { return database.prepare("UPDATE company_transformation_map_versions SET lifecycle='superseded' WHERE id=? AND lifecycle='reviewed'").run(id).changes; },
    reviewMap(id: number, rowVersion: number, actorId: string, now: string) {
      return database.prepare(`UPDATE company_transformation_map_versions SET lifecycle='reviewed',reviewed_by=?,reviewed_at=?,row_version=row_version+1
        WHERE id=? AND lifecycle='draft' AND row_version=?`).run(actorId, now, id, rowVersion).changes;
    },
    switchMapPointer(mapId: number, companyId: number, currentVersionId: number | null, rowVersion: number, nextVersionId: number, actorId: string, now: string) {
      const currentClause = currentVersionId === null ? "current_reviewed_version_id IS NULL" : "current_reviewed_version_id=?";
      const params = currentVersionId === null ? [nextVersionId, actorId, now, mapId, companyId, rowVersion] : [nextVersionId, actorId, now, mapId, companyId, currentVersionId, rowVersion];
      return database.prepare(`UPDATE company_transformation_maps SET current_reviewed_version_id=?,row_version=row_version+1,updated_by=?,updated_at=?
        WHERE id=? AND company_id=? AND ${currentClause} AND row_version=?`).run(...params).changes;
    },
    archiveMap(id: number, lifecycle: "draft" | "superseded", rowVersion: number) {
      return database.prepare("UPDATE company_transformation_map_versions SET lifecycle='archived',row_version=row_version+1 WHERE id=? AND lifecycle=? AND row_version=?").run(id, lifecycle, rowVersion).changes;
    },
    insertQuality(input: GovernanceRow) {
      const result = database.prepare(`INSERT INTO content_quality_checks
        (content_type,entity_type,entity_id,related_content_id,content_hash,status,issues_json,warnings_json,suggestions_json,blocked_reasons_json,confidence,checked_by,metadata_json)
        VALUES('company_transformation_map','transformation_map_version',?,?,?, ?,?,?, '[]',?,?,'deterministic',?)`)
        .run(input.entityId, input.relatedContentId, input.contentHash, input.status, JSON.stringify(input.issues), JSON.stringify(input.warnings), JSON.stringify(input.blockedReasons), input.confidence, JSON.stringify(input.metadata));
      return Number(result.lastInsertRowid);
    }
  };
}

export type DigitalTransformationGovernanceStore = ReturnType<typeof createDigitalTransformationGovernanceStore>;
