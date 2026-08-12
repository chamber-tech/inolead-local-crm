import type Database from "better-sqlite3";
import {
  DIGITAL_TRANSFORMATION_CAPABILITY_SEMANTIC_CORRECTIONS,
  semanticCorrectionJson
} from "./digitalTransformationCapabilitySemanticCorrection";
import { DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES } from "./digitalTransformationCorrectiveGuardContract";

export const DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID =
  "2026-08-13-digital-transformation-data-foundation-corrective-v1";
export const DIGITAL_TRANSFORMATION_DATA_FOUNDATION_ORIGINAL_MIGRATION_ID =
  "2026-08-08-digital-transformation-data-foundation-v1";

const expectedTables = [
  "opportunity_commercial_strategy_versions","opportunity_commercial_strategies",
  "capability_library_versions","capability_definitions","industry_taxonomy",
  "company_industry_classification_versions","company_industry_classifications",
  "industry_playbook_versions","industry_playbook_capabilities","company_transformation_maps",
  "company_transformation_map_versions","transformation_initiatives",
  "transformation_initiative_capabilities","transformation_claims","transformation_claim_evidence",
  "transformation_initiative_opportunity_links","inofit_offer_versions",
  "artifact_version_transformation_provenance","artifact_version_transformation_initiatives",
  "communication_event_transformation_provenance"
] as const;

const runtimeOwnedTables = expectedTables.filter((table) =>
  table !== "capability_library_versions" && table !== "capability_definitions");

export class DigitalTransformationCorrectiveMigrationError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "DigitalTransformationCorrectiveMigrationError";
  }
}

export function migrateDigitalTransformationDataFoundationCorrective(database: Database.Database) {
  if (markerCount(database, DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID) === 1) {
    return correctiveStats(database);
  }
  database.transaction(() => {
    assertPreconditions(database);
    repairSemanticSeed(database);
    createSupportingIndexes(database);
    createCompatibilityGuards(database);
    assertPostconditions(database, 0);
    database.prepare("INSERT INTO schema_migrations(id) VALUES(?)")
      .run(DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID);
    assertPostconditions(database, 1);
  })();
  return correctiveStats(database);
}

function createSupportingIndexes(database: Database.Database) {
  database.exec(`
    CREATE UNIQUE INDEX IF NOT EXISTS uq_capability_library_one_active
      ON capability_library_versions(lifecycle) WHERE lifecycle='active';
    CREATE UNIQUE INDEX IF NOT EXISTS uq_industry_playbook_one_active
      ON industry_playbook_versions(industry_id) WHERE lifecycle='active';
  `);
}

function assertPreconditions(database: Database.Database) {
  if (!tableExists(database, "schema_migrations")) fail("DT_CORRECTIVE_SCHEMA_MIGRATIONS_MISSING");
  if (markerCount(database, DIGITAL_TRANSFORMATION_DATA_FOUNDATION_ORIGINAL_MIGRATION_ID) !== 1) {
    fail("DT_CORRECTIVE_ORIGINAL_MARKER_REQUIRED");
  }
  if (markerCount(database, DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID) !== 0) {
    fail("DT_CORRECTIVE_MARKER_INVALID");
  }
  if (expectedTables.some((table) => !tableExists(database, table))) fail("DT_CORRECTIVE_SCHEMA_INCOMPLETE");
  const inofitColumns = new Set(tableColumns(database, "inofit_offers"));
  if (!inofitColumns.has("current_version_id") || !inofitColumns.has("version_row_version")) {
    fail("DT_CORRECTIVE_INOFIT_COLUMNS_MISSING");
  }
  if (scalar(database, "SELECT COUNT(*) FROM capability_library_versions") !== 1 ||
      scalar(database, "SELECT COUNT(*) FROM capability_library_versions WHERE version_number=1 AND lifecycle='draft'") !== 1 ||
      scalar(database, "SELECT COUNT(*) FROM capability_library_versions WHERE lifecycle='active'") !== 0) {
    fail("DT_CORRECTIVE_CAPABILITY_LIBRARY_MISMATCH");
  }
  const keys = (database.prepare("SELECT capability_key FROM capability_definitions ORDER BY capability_key").all() as Array<{capability_key:string}>)
    .map((row) => row.capability_key);
  const expectedKeys = DIGITAL_TRANSFORMATION_CAPABILITY_SEMANTIC_CORRECTIONS.map((entry) => entry.key);
  if (keys.length !== 12 || JSON.stringify(keys) !== JSON.stringify(expectedKeys)) fail("DT_CORRECTIVE_CAPABILITY_KEYS_MISMATCH");
  if (runtimeOwnedTables.some((table) => scalar(database, `SELECT COUNT(*) FROM ${quote(table)}`) !== 0)) {
    fail("DT_CORRECTIVE_RUNTIME_DATA_REVIEW_REQUIRED");
  }
  if (scalar(database, "SELECT COUNT(*) FROM inofit_offers WHERE current_version_id IS NOT NULL OR version_row_version<>0") !== 0) {
    fail("DT_CORRECTIVE_INOFIT_STATE_REVIEW_REQUIRED");
  }
  if (biForeignKeyDebt(database) !== 0) fail("DT_CORRECTIVE_BI_FOREIGN_KEY_DEBT");
}

function repairSemanticSeed(database: Database.Database) {
  const select = database.prepare(`SELECT relevance_signals_json,appropriate_outcomes_json,evidence_sensitive_claims_json
    FROM capability_definitions WHERE capability_key=?`);
  const update = database.prepare(`UPDATE capability_definitions SET relevance_signals_json=?,appropriate_outcomes_json=?,
    evidence_sensitive_claims_json=? WHERE capability_key=?`);
  for (const correction of DIGITAL_TRANSFORMATION_CAPABILITY_SEMANTIC_CORRECTIONS) {
    const row = select.get(correction.key) as Record<string,string> | undefined;
    if (!row) fail("DT_CORRECTIVE_CAPABILITY_KEYS_MISMATCH");
    const expected = semanticCorrectionJson(correction);
    const current = [row.relevance_signals_json,row.appropriate_outcomes_json,row.evidence_sensitive_claims_json];
    const target = [expected.relevanceSignalsJson,expected.appropriateOutcomesJson,expected.evidenceSensitiveClaimsJson];
    if (current.every(isEmptyJsonArray)) {
      update.run(...target, correction.key);
    } else if (!current.every((value, index) => jsonEquivalent(value, target[index]))) {
      fail("DT_CORRECTIVE_SEMANTIC_REVIEW_REQUIRED");
    }
  }
}

function createCompatibilityGuards(database: Database.Database) {
  const t = DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES;
  database.exec(`
    CREATE TRIGGER IF NOT EXISTS ${t.strategyVersionInsert} BEFORE INSERT ON opportunity_commercial_strategy_versions
    WHEN NEW.review_state='reviewed' AND (length(trim(COALESCE(NEW.reviewed_by,'')))=0 OR length(trim(COALESCE(NEW.reviewed_at,'')))=0)
    BEGIN SELECT RAISE(ABORT,'DT_STRATEGY_REVIEW_REQUIRED'); END;

    CREATE TRIGGER IF NOT EXISTS ${t.strategyAuthorityInsert} BEFORE INSERT ON opportunity_commercial_strategies
    WHEN NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.current_version_id AND v.opportunity_id=NEW.opportunity_id AND v.review_state='reviewed')
    BEGIN SELECT RAISE(ABORT,'DT_STRATEGY_REVIEW_REQUIRED'); END;
    CREATE TRIGGER IF NOT EXISTS ${t.strategyAuthorityUpdate} BEFORE UPDATE OF opportunity_id,current_version_id ON opportunity_commercial_strategies
    WHEN NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.current_version_id AND v.opportunity_id=NEW.opportunity_id AND v.review_state='reviewed')
    BEGIN SELECT RAISE(ABORT,'DT_STRATEGY_REVIEW_REQUIRED'); END;

    CREATE TRIGGER IF NOT EXISTS ${t.promotionInsert} BEFORE INSERT ON transformation_initiative_opportunity_links
    WHEN NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.strategy_version_id AND v.opportunity_id=NEW.opportunity_id)
      OR NOT EXISTS(SELECT 1 FROM opportunities o WHERE o.id=NEW.opportunity_id AND o.company_id=NEW.company_id)
      OR NOT EXISTS(SELECT 1 FROM company_transformation_map_versions m WHERE m.id=NEW.map_version_id AND m.company_id=NEW.company_id)
    BEGIN SELECT RAISE(ABORT,'DT_PROMOTION_RELATION_MISMATCH'); END;
    CREATE TRIGGER IF NOT EXISTS ${t.promotionUpdate} BEFORE UPDATE OF strategy_version_id,opportunity_id,map_version_id,company_id ON transformation_initiative_opportunity_links
    WHEN NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.strategy_version_id AND v.opportunity_id=NEW.opportunity_id)
      OR NOT EXISTS(SELECT 1 FROM opportunities o WHERE o.id=NEW.opportunity_id AND o.company_id=NEW.company_id)
      OR NOT EXISTS(SELECT 1 FROM company_transformation_map_versions m WHERE m.id=NEW.map_version_id AND m.company_id=NEW.company_id)
    BEGIN SELECT RAISE(ABORT,'DT_PROMOTION_RELATION_MISMATCH'); END;

    CREATE TRIGGER IF NOT EXISTS ${t.initiativeCapabilityInsert} BEFORE INSERT ON transformation_initiative_capabilities
    WHEN NOT EXISTS(SELECT 1 FROM company_transformation_map_versions m WHERE m.id=NEW.map_version_id AND m.capability_library_version_id=NEW.capability_library_version_id)
    BEGIN SELECT RAISE(ABORT,'DT_MAP_CAPABILITY_LIBRARY_MISMATCH'); END;
    CREATE TRIGGER IF NOT EXISTS ${t.initiativeCapabilityUpdate} BEFORE UPDATE OF map_version_id,capability_library_version_id ON transformation_initiative_capabilities
    WHEN NOT EXISTS(SELECT 1 FROM company_transformation_map_versions m WHERE m.id=NEW.map_version_id AND m.capability_library_version_id=NEW.capability_library_version_id)
    BEGIN SELECT RAISE(ABORT,'DT_MAP_CAPABILITY_LIBRARY_MISMATCH'); END;

    CREATE TRIGGER IF NOT EXISTS ${t.inofitVersionInsert} BEFORE INSERT ON inofit_offer_versions
    WHEN (NEW.strategy_version_id IS NOT NULL AND NEW.opportunity_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.strategy_version_id AND v.opportunity_id=NEW.opportunity_id))
      OR (NEW.playbook_version_id IS NOT NULL AND NEW.capability_library_version_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM industry_playbook_versions p WHERE p.id=NEW.playbook_version_id AND p.capability_library_version_id=NEW.capability_library_version_id))
      OR (NEW.initiative_id IS NOT NULL AND NEW.map_version_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM transformation_initiatives i WHERE i.id=NEW.initiative_id AND i.map_version_id=NEW.map_version_id))
    BEGIN SELECT RAISE(ABORT,'DT_INOFIT_RELATION_MISMATCH'); END;
    CREATE TRIGGER IF NOT EXISTS ${t.inofitVersionUpdate} BEFORE UPDATE OF strategy_version_id,opportunity_id,playbook_version_id,capability_library_version_id,initiative_id,map_version_id ON inofit_offer_versions
    WHEN (NEW.strategy_version_id IS NOT NULL AND NEW.opportunity_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.strategy_version_id AND v.opportunity_id=NEW.opportunity_id))
      OR (NEW.playbook_version_id IS NOT NULL AND NEW.capability_library_version_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM industry_playbook_versions p WHERE p.id=NEW.playbook_version_id AND p.capability_library_version_id=NEW.capability_library_version_id))
      OR (NEW.initiative_id IS NOT NULL AND NEW.map_version_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM transformation_initiatives i WHERE i.id=NEW.initiative_id AND i.map_version_id=NEW.map_version_id))
    BEGIN SELECT RAISE(ABORT,'DT_INOFIT_RELATION_MISMATCH'); END;

    CREATE TRIGGER IF NOT EXISTS ${t.artifactProvenanceInsert} BEFORE INSERT ON artifact_version_transformation_provenance
    WHEN NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.strategy_version_id AND v.opportunity_id=NEW.opportunity_id)
      OR NOT EXISTS(SELECT 1 FROM industry_playbook_versions p WHERE p.id=NEW.playbook_version_id AND p.capability_library_version_id=NEW.capability_library_version_id)
    BEGIN SELECT RAISE(ABORT,'DT_ARTIFACT_RELATION_MISMATCH'); END;
    CREATE TRIGGER IF NOT EXISTS ${t.artifactProvenanceUpdate} BEFORE UPDATE OF strategy_version_id,opportunity_id,playbook_version_id,capability_library_version_id ON artifact_version_transformation_provenance
    WHEN NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.strategy_version_id AND v.opportunity_id=NEW.opportunity_id)
      OR NOT EXISTS(SELECT 1 FROM industry_playbook_versions p WHERE p.id=NEW.playbook_version_id AND p.capability_library_version_id=NEW.capability_library_version_id)
    BEGIN SELECT RAISE(ABORT,'DT_ARTIFACT_RELATION_MISMATCH'); END;

    CREATE TRIGGER IF NOT EXISTS ${t.eventProvenanceInsert} BEFORE INSERT ON communication_event_transformation_provenance
    WHEN NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.strategy_version_id AND v.opportunity_id=NEW.opportunity_id)
      OR NOT EXISTS(SELECT 1 FROM industry_playbook_versions p WHERE p.id=NEW.playbook_version_id AND p.capability_library_version_id=NEW.capability_library_version_id)
      OR NOT EXISTS(SELECT 1 FROM transformation_initiatives i WHERE i.id=NEW.selected_initiative_id AND i.map_version_id=NEW.map_version_id)
    BEGIN SELECT RAISE(ABORT,'DT_EVENT_RELATION_MISMATCH'); END;
    CREATE TRIGGER IF NOT EXISTS ${t.eventProvenanceUpdate} BEFORE UPDATE OF strategy_version_id,opportunity_id,playbook_version_id,capability_library_version_id,selected_initiative_id,map_version_id ON communication_event_transformation_provenance
    WHEN NOT EXISTS(SELECT 1 FROM opportunity_commercial_strategy_versions v WHERE v.id=NEW.strategy_version_id AND v.opportunity_id=NEW.opportunity_id)
      OR NOT EXISTS(SELECT 1 FROM industry_playbook_versions p WHERE p.id=NEW.playbook_version_id AND p.capability_library_version_id=NEW.capability_library_version_id)
      OR NOT EXISTS(SELECT 1 FROM transformation_initiatives i WHERE i.id=NEW.selected_initiative_id AND i.map_version_id=NEW.map_version_id)
    BEGIN SELECT RAISE(ABORT,'DT_EVENT_RELATION_MISMATCH'); END;
  `);
}

function assertPostconditions(database: Database.Database, correctiveMarkerCount: number) {
  if (markerCount(database, DIGITAL_TRANSFORMATION_DATA_FOUNDATION_ORIGINAL_MIGRATION_ID) !== 1 ||
      markerCount(database, DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID) !== correctiveMarkerCount ||
      expectedTables.some((table) => !tableExists(database, table)) ||
      runtimeOwnedTables.some((table) => scalar(database, `SELECT COUNT(*) FROM ${quote(table)}`) !== 0) ||
      scalar(database, "SELECT COUNT(*) FROM inofit_offers WHERE current_version_id IS NOT NULL OR version_row_version<>0") !== 0 ||
      semanticExactCount(database) !== 12 ||
      Object.values(DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES).some((name) => !triggerExists(database, name)) ||
      biForeignKeyDebt(database) !== 0) fail("DT_CORRECTIVE_POSTCONDITION_FAILED");
}

function semanticExactCount(database: Database.Database) {
  const get = database.prepare(`SELECT relevance_signals_json,appropriate_outcomes_json,evidence_sensitive_claims_json
    FROM capability_definitions WHERE capability_key=?`);
  return DIGITAL_TRANSFORMATION_CAPABILITY_SEMANTIC_CORRECTIONS.filter((correction) => {
    const row = get.get(correction.key) as Record<string,string> | undefined;
    if (!row) return false;
    const expected = semanticCorrectionJson(correction);
    return jsonEquivalent(row.relevance_signals_json, expected.relevanceSignalsJson) &&
      jsonEquivalent(row.appropriate_outcomes_json, expected.appropriateOutcomesJson) &&
      jsonEquivalent(row.evidence_sensitive_claims_json, expected.evidenceSensitiveClaimsJson);
  }).length;
}

function correctiveStats(database: Database.Database) {
  return {
    originalMarkerCount: markerCount(database, DIGITAL_TRANSFORMATION_DATA_FOUNDATION_ORIGINAL_MIGRATION_ID),
    correctiveMarkerCount: markerCount(database, DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID),
    semanticExactMatchCount: semanticExactCount(database),
    triggerCount: Object.values(DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES).filter((name) => triggerExists(database, name)).length
  };
}

function biForeignKeyDebt(database: Database.Database) {
  const bi = new Set<string>(expectedTables);
  return (database.pragma("foreign_key_check") as Array<{table:string}>).filter((row) => bi.has(String(row.table))).length;
}
function markerCount(database: Database.Database, id: string) { return tableExists(database,"schema_migrations") ? scalar(database,"SELECT COUNT(*) FROM schema_migrations WHERE id=?",id) : 0; }
function triggerExists(database: Database.Database, name:string) { return Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='trigger' AND name=?").get(name)); }
function tableExists(database: Database.Database, table:string) { return Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)); }
function tableColumns(database: Database.Database, table:string) { return (database.prepare(`PRAGMA table_info(${quote(table)})`).all() as Array<{name:string}>).map((row)=>row.name); }
function scalar(database: Database.Database, sql:string, ...params:unknown[]) { const row=database.prepare(sql).get(...params) as Record<string,unknown>|undefined; return Number(row?Object.values(row)[0]:0); }
function quote(value:string) { if(!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) fail("DT_CORRECTIVE_UNSAFE_IDENTIFIER"); return `"${value}"`; }
function isEmptyJsonArray(value:string) { try { const parsed=JSON.parse(value); return Array.isArray(parsed)&&parsed.length===0; } catch { return false; } }
function jsonEquivalent(left:string,right:string) { try { return JSON.stringify(JSON.parse(left))===JSON.stringify(JSON.parse(right)); } catch { return false; } }
function fail(code:string):never { throw new DigitalTransformationCorrectiveMigrationError(code, `${code}: corrective migration stopped safely without partial changes.`); }
