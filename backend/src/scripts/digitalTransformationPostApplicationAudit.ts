import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import {
  DIGITAL_TRANSFORMATION_CAPABILITY_SEMANTIC_CORRECTIONS,
  semanticCorrectionJson
} from "../db/digitalTransformationCapabilitySemanticCorrection";
import {
  DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES,
  type DigitalTransformationEnforcementMode
} from "../db/digitalTransformationCorrectiveGuardContract";

const migrationId = "2026-08-08-digital-transformation-data-foundation-v1";

const expectedTables = [
  "opportunity_commercial_strategy_versions", "opportunity_commercial_strategies",
  "capability_library_versions", "capability_definitions", "industry_taxonomy",
  "company_industry_classification_versions", "company_industry_classifications",
  "industry_playbook_versions", "industry_playbook_capabilities", "company_transformation_maps",
  "company_transformation_map_versions", "transformation_initiatives",
  "transformation_initiative_capabilities", "transformation_claims", "transformation_claim_evidence",
  "transformation_initiative_opportunity_links", "inofit_offer_versions",
  "artifact_version_transformation_provenance", "artifact_version_transformation_initiatives",
  "communication_event_transformation_provenance"
] as const;

const zeroBackfillTables = expectedTables.filter((table) =>
  table !== "capability_library_versions" && table !== "capability_definitions");

const expectedCapabilityKeys = [
  "customer_revenue_operations", "digital_customer_service", "operational_workflow_control",
  "management_intelligence", "integration_interoperability", "document_knowledge_operations",
  "workforce_internal_services", "industry_operations", "geo_multilingual_operations",
  "intelligent_automation", "digital_sovereignty_security", "focused_transformation_pilot"
].sort();

const knownHistoricalDebtTables = new Set(["b3_analysis", "inofit_offers_legacy", "p3_analysis"]);
const biTables = new Set<string>(expectedTables);

export type PostApplicationAuditStatus = "PASS" | "PASS_WITH_PREEXISTING_FK_DEBT" | "REVIEW_REQUIRED" | "FAIL";

export type DigitalTransformationPostApplicationAuditResult = {
  status: PostApplicationAuditStatus;
  migrationId: string;
  access: { readOnly: true; fileMustExist: true; queryOnly: true; foreignKeysEnabled: true };
  marker: { count: number; valid: boolean; errorCode: "MARKER_MISSING" | "MARKER_DUPLICATE" | null };
  schema: {
    expectedTableCount: number;
    presentTableCount: number;
    missingTables: string[];
    inofitColumnsPresent: boolean;
    structuralInvariants: Record<string, boolean>;
    relationEnforcement: Record<string, DigitalTransformationEnforcementMode>;
    strategyReviewFirstProtection: boolean;
    strategyCurrentRequiresReviewed: boolean;
  };
  capabilitySeed: {
    libraryVersionCount: number;
    versionOneDraftCount: number;
    activeVersionCount: number;
    definitionCount: number;
    exactKeySetMatch: boolean;
    capabilityKeys: string[];
    semanticJsonValidCount: number;
    semanticJsonNonEmptyCount: number;
    semanticExactMatchCount: number;
  };
  zeroBackfill: Record<string, number>;
  inofitCompatibility: {
    totalRows: number;
    nonNullCurrentVersionRows: number;
    nonZeroVersionRows: number;
  };
  authoritySanity: Record<string, number>;
  integrity: { integrityCheck: "ok" | "failed"; foreignKeyTotal: number; foreignKeysByTable: Record<string, number>; biRelatedForeignKeyDebt: number };
  aggregates: Record<string, number>;
  limitation: string;
  checks: Record<string, boolean>;
  warnings: string[];
};

export type DigitalTransformationPostApplicationAuditOptions = {
  sourceDb: string;
  repositoryRoot?: string;
  integrityResultForTesting?: string;
};

export class DigitalTransformationPostApplicationAuditError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "DigitalTransformationPostApplicationAuditError";
  }
}

export function auditDigitalTransformationPostApplication(
  options: DigitalTransformationPostApplicationAuditOptions
): DigitalTransformationPostApplicationAuditResult {
  const repositoryRoot = path.resolve(options.repositoryRoot || path.resolve(__dirname, "../../.."));
  const sourcePath = resolveSourcePath(options.sourceDb);
  ensureSafeSource(sourcePath, repositoryRoot);
  const database = new Database(sourcePath, { readonly: true, fileMustExist: true });
  try {
    database.pragma("query_only = ON");
    database.pragma("foreign_keys = ON");
    return inspect(database, options.integrityResultForTesting);
  } catch (error) {
    if (error instanceof DigitalTransformationPostApplicationAuditError) throw error;
    throw new DigitalTransformationPostApplicationAuditError(
      "AUDIT_FAILED", "Post-application audit failed safely; no source path or record content was emitted.");
  } finally {
    database.close();
  }
}

function inspect(database: Database.Database, integrityOverride?: string) {
  if (!tableExists(database, "schema_migrations")) throw new DigitalTransformationPostApplicationAuditError(
    "SCHEMA_MIGRATIONS_MISSING", "The authoritative database lacks migration tracking.");
  const markerCount = scalar(database, "SELECT COUNT(*) FROM schema_migrations WHERE id=?", migrationId);
  const markerErrorCode = markerCount === 0 ? "MARKER_MISSING" as const : markerCount > 1 ? "MARKER_DUPLICATE" as const : null;
  const existingTables = new Set(listNames(database, "table"));
  const missingTables = expectedTables.filter((table) => !existingTables.has(table));
  const inofitColumns = tableExists(database, "inofit_offers")
    ? new Set(tableColumns(database, "inofit_offers")) : new Set<string>();
  const inofitColumnsPresent = inofitColumns.has("current_version_id") && inofitColumns.has("version_row_version");
  const structuralInvariants = inspectStructuralInvariants(database, existingTables);
  const correctiveTriggers = new Set(listNames(database, "trigger"));
  const relationEnforcement = inspectRelationEnforcement(database, correctiveTriggers);
  structuralInvariants.strategyOpportunityExact = relationEnforcement.promotionStrategyOpportunity !== "missing";
  structuralInvariants.mapCapabilityLibraryExact = relationEnforcement.initiativeCapabilityMapLibrary !== "missing";
  structuralInvariants.sameCompanyPromotion = relationEnforcement.promotionOpportunityCompany !== "missing" &&
    relationEnforcement.promotionMapCompany !== "missing";
  const strategyReviewFirstProtection = correctiveTriggers.has(DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES.strategyVersionInsert);
  const strategyCurrentRequiresReviewed = correctiveTriggers.has(DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES.strategyAuthorityInsert) &&
    correctiveTriggers.has(DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES.strategyAuthorityUpdate);
  const capabilitySeed = inspectCapabilitySeed(database, existingTables);
  const zeroBackfill = Object.fromEntries(zeroBackfillTables.map((table) =>
    [table, existingTables.has(table) ? scalar(database, `SELECT COUNT(*) FROM ${quote(table)}`) : -1]));
  const inofitCompatibility = inofitColumnsPresent ? {
    totalRows: scalar(database, "SELECT COUNT(*) FROM inofit_offers"),
    nonNullCurrentVersionRows: scalar(database, "SELECT COUNT(*) FROM inofit_offers WHERE current_version_id IS NOT NULL"),
    nonZeroVersionRows: scalar(database, "SELECT COUNT(*) FROM inofit_offers WHERE version_row_version<>0")
  } : { totalRows: tableExists(database, "inofit_offers") ? scalar(database, "SELECT COUNT(*) FROM inofit_offers") : 0,
    nonNullCurrentVersionRows: -1, nonZeroVersionRows: -1 };
  const authoritySanity = inspectAuthoritySanity(database, existingTables);
  const integrityValue = integrityOverride ?? readIntegrity(database);
  const integrityCheck = integrityValue === "ok" ? "ok" as const : "failed" as const;
  const foreignKeys = database.pragma("foreign_key_check") as Array<{ table: string }>;
  const foreignKeysByTable: Record<string, number> = {};
  let biRelatedForeignKeyDebt = 0;
  let unknownForeignKeyDebt = 0;
  for (const row of foreignKeys) {
    const table = String(row.table);
    foreignKeysByTable[table] = (foreignKeysByTable[table] || 0) + 1;
    if (biTables.has(table)) biRelatedForeignKeyDebt += 1;
    else if (!knownHistoricalDebtTables.has(table)) unknownForeignKeyDebt += 1;
  }
  const noBackfill = Object.values(zeroBackfill).every((count) => count === 0);
  const seedValid = capabilitySeed.libraryVersionCount === 1 && capabilitySeed.versionOneDraftCount === 1 &&
    capabilitySeed.activeVersionCount === 0 && capabilitySeed.definitionCount === 12 &&
    capabilitySeed.exactKeySetMatch && capabilitySeed.semanticJsonValidCount === 12 &&
    capabilitySeed.semanticJsonNonEmptyCount === 12 && capabilitySeed.semanticExactMatchCount === 12;
  const pointersLegacyCompatible = inofitCompatibility.nonNullCurrentVersionRows === 0 && inofitCompatibility.nonZeroVersionRows === 0;
  const authorityValid = Object.values(authoritySanity).every((count) => count === 0);
  const checks = {
    markerExactlyOnce: markerCount === 1,
    allTablesPresent: missingTables.length === 0,
    inofitColumnsPresent,
    structuralInvariantsPresent: Object.values(structuralInvariants).every(Boolean) &&
      Object.values(relationEnforcement).every((mode) => mode !== "missing") &&
      strategyReviewFirstProtection && strategyCurrentRequiresReviewed,
    capabilitySeedValid: seedValid,
    prohibitedBackfillAbsent: noBackfill,
    inofitPointersLegacyCompatible: pointersLegacyCompatible,
    authorityPointersValid: authorityValid,
    sqliteIntegrityOk: integrityCheck === "ok",
    noBiForeignKeyDebt: biRelatedForeignKeyDebt === 0,
    noUnknownForeignKeyDebt: unknownForeignKeyDebt === 0
  };
  const failures = !checks.markerExactlyOnce || !checks.allTablesPresent || !checks.inofitColumnsPresent ||
    !checks.structuralInvariantsPresent || !checks.capabilitySeedValid || !checks.sqliteIntegrityOk ||
    !checks.noBiForeignKeyDebt || !checks.noUnknownForeignKeyDebt || !checks.authorityPointersValid;
  const reviewRequired = !checks.prohibitedBackfillAbsent || !checks.inofitPointersLegacyCompatible;
  const status: PostApplicationAuditStatus = failures ? "FAIL" : reviewRequired ? "REVIEW_REQUIRED" :
    foreignKeys.length > 0 ? "PASS_WITH_PREEXISTING_FK_DEBT" : "PASS";
  const warnings = [
    ...(markerErrorCode ? [`${markerErrorCode}: the BI migration marker count is not exactly one.`] : []),
    ...(foreignKeys.length > 0 && biRelatedForeignKeyDebt === 0 && unknownForeignKeyDebt === 0
      ? ["Foreign-key debt exists only in known historical legacy tables; no BI-related violation is present."] : []),
    ...(reviewRequired ? ["Current BI runtime-owned rows or non-legacy InoFit pointer state require review; no data was changed."] : [])
  ];
  return {
    status,
    migrationId,
    access: { readOnly: true as const, fileMustExist: true as const, queryOnly: true as const, foreignKeysEnabled: true as const },
    marker: { count: markerCount, valid: markerCount === 1, errorCode: markerErrorCode },
    schema: { expectedTableCount: expectedTables.length, presentTableCount: expectedTables.length - missingTables.length,
      missingTables, inofitColumnsPresent, structuralInvariants, relationEnforcement,
      strategyReviewFirstProtection, strategyCurrentRequiresReviewed },
    capabilitySeed,
    zeroBackfill,
    inofitCompatibility,
    authoritySanity,
    integrity: { integrityCheck, foreignKeyTotal: foreignKeys.length,
      foreignKeysByTable: Object.fromEntries(Object.entries(foreignKeysByTable).sort()), biRelatedForeignKeyDebt },
    aggregates: aggregateCounts(database, existingTables),
    limitation: "The pre-application preservation proof is unavailable because the authoritative database already carried the BI migration marker before Phase 51G-BI-V began.",
    checks,
    warnings
  };
}

function inspectCapabilitySeed(database: Database.Database, tables: Set<string>) {
  if (!tables.has("capability_library_versions") || !tables.has("capability_definitions")) return {
    libraryVersionCount: 0, versionOneDraftCount: 0, activeVersionCount: 0, definitionCount: 0,
    exactKeySetMatch: false, capabilityKeys: [], semanticJsonValidCount: 0, semanticJsonNonEmptyCount: 0,
    semanticExactMatchCount: 0
  };
  const rows = database.prepare(`SELECT capability_key,relevance_signals_json,
    appropriate_outcomes_json,evidence_sensitive_claims_json FROM capability_definitions ORDER BY capability_key`).all() as Array<Record<string, unknown>>;
  let semanticJsonValidCount = 0;
  let semanticJsonNonEmptyCount = 0;
  let semanticExactMatchCount = 0;
  for (const row of rows) {
    const arrays: unknown[] = [];
    let valid = true;
    for (const column of ["relevance_signals_json", "appropriate_outcomes_json", "evidence_sensitive_claims_json"]) {
      try {
        const parsed = JSON.parse(String(row[column]));
        if (!Array.isArray(parsed)) valid = false;
        arrays.push(parsed);
      } catch { valid = false; }
    }
    if (valid) semanticJsonValidCount += 1;
    if (valid && arrays.every((value) => (value as unknown[]).length > 0)) semanticJsonNonEmptyCount += 1;
    const correction = DIGITAL_TRANSFORMATION_CAPABILITY_SEMANTIC_CORRECTIONS.find((item) => item.key === String(row.capability_key));
    if (valid && correction) {
      const expected = semanticCorrectionJson(correction);
      if (jsonEquivalent(String(row.relevance_signals_json), expected.relevanceSignalsJson) &&
          jsonEquivalent(String(row.appropriate_outcomes_json), expected.appropriateOutcomesJson) &&
          jsonEquivalent(String(row.evidence_sensitive_claims_json), expected.evidenceSensitiveClaimsJson)) {
        semanticExactMatchCount += 1;
      }
    }
  }
  const capabilityKeys = rows.map((row) => String(row.capability_key));
  return {
    libraryVersionCount: scalar(database, "SELECT COUNT(*) FROM capability_library_versions"),
    versionOneDraftCount: scalar(database, "SELECT COUNT(*) FROM capability_library_versions WHERE version_number=1 AND lifecycle='draft'"),
    activeVersionCount: scalar(database, "SELECT COUNT(*) FROM capability_library_versions WHERE lifecycle='active'"),
    definitionCount: rows.length,
    exactKeySetMatch: JSON.stringify(capabilityKeys) === JSON.stringify(expectedCapabilityKeys),
    capabilityKeys,
    semanticJsonValidCount,
    semanticJsonNonEmptyCount,
    semanticExactMatchCount
  };
}

function inspectRelationEnforcement(database: Database.Database, triggers: Set<string>) {
  const t = DIGITAL_TRANSFORMATION_CORRECTIVE_TRIGGER_NAMES;
  const mode = (native: boolean, insertName: string, updateName: string): DigitalTransformationEnforcementMode =>
    native ? "native_fk" : triggers.has(insertName) && triggers.has(updateName) ? "corrective_trigger" : "missing";
  return {
    promotionStrategyOpportunity: mode(hasCompositeForeignKey(database,"transformation_initiative_opportunity_links",["strategy_version_id","opportunity_id"],"opportunity_commercial_strategy_versions",["id","opportunity_id"]),t.promotionInsert,t.promotionUpdate),
    promotionOpportunityCompany: mode(hasCompositeForeignKey(database,"transformation_initiative_opportunity_links",["opportunity_id","company_id"],"opportunities",["id","company_id"]),t.promotionInsert,t.promotionUpdate),
    promotionMapCompany: mode(hasCompositeForeignKey(database,"transformation_initiative_opportunity_links",["map_version_id","company_id"],"company_transformation_map_versions",["id","company_id"]),t.promotionInsert,t.promotionUpdate),
    initiativeCapabilityMapLibrary: mode(hasCompositeForeignKey(database,"transformation_initiative_capabilities",["map_version_id","capability_library_version_id"],"company_transformation_map_versions",["id","capability_library_version_id"]),t.initiativeCapabilityInsert,t.initiativeCapabilityUpdate),
    inofitStrategyOpportunity: mode(hasCompositeForeignKey(database,"inofit_offer_versions",["strategy_version_id","opportunity_id"],"opportunity_commercial_strategy_versions",["id","opportunity_id"]),t.inofitVersionInsert,t.inofitVersionUpdate),
    inofitPlaybookLibrary: mode(hasCompositeForeignKey(database,"inofit_offer_versions",["playbook_version_id","capability_library_version_id"],"industry_playbook_versions",["id","capability_library_version_id"]),t.inofitVersionInsert,t.inofitVersionUpdate),
    inofitInitiativeMap: mode(hasCompositeForeignKey(database,"inofit_offer_versions",["initiative_id","map_version_id"],"transformation_initiatives",["id","map_version_id"]),t.inofitVersionInsert,t.inofitVersionUpdate),
    artifactStrategyOpportunity: mode(hasCompositeForeignKey(database,"artifact_version_transformation_provenance",["strategy_version_id","opportunity_id"],"opportunity_commercial_strategy_versions",["id","opportunity_id"]),t.artifactProvenanceInsert,t.artifactProvenanceUpdate),
    artifactPlaybookLibrary: mode(hasCompositeForeignKey(database,"artifact_version_transformation_provenance",["playbook_version_id","capability_library_version_id"],"industry_playbook_versions",["id","capability_library_version_id"]),t.artifactProvenanceInsert,t.artifactProvenanceUpdate),
    eventStrategyOpportunity: mode(hasCompositeForeignKey(database,"communication_event_transformation_provenance",["strategy_version_id","opportunity_id"],"opportunity_commercial_strategy_versions",["id","opportunity_id"]),t.eventProvenanceInsert,t.eventProvenanceUpdate),
    eventPlaybookLibrary: mode(hasCompositeForeignKey(database,"communication_event_transformation_provenance",["playbook_version_id","capability_library_version_id"],"industry_playbook_versions",["id","capability_library_version_id"]),t.eventProvenanceInsert,t.eventProvenanceUpdate),
    eventInitiativeMap: mode(hasCompositeForeignKey(database,"communication_event_transformation_provenance",["selected_initiative_id","map_version_id"],"transformation_initiatives",["id","map_version_id"]),t.eventProvenanceInsert,t.eventProvenanceUpdate)
  };
}

function inspectStructuralInvariants(database: Database.Database, tables: Set<string>) {
  const indexes = new Set(listNames(database, "index"));
  return {
    oneActiveCapabilityLibrary: indexes.has("uq_capability_library_one_active"),
    oneActivePlaybookPerIndustry: indexes.has("uq_industry_playbook_one_active"),
    strategyOpportunityExact: hasCompositeForeignKey(database, "transformation_initiative_opportunity_links",
      ["strategy_version_id", "opportunity_id"], "opportunity_commercial_strategy_versions", ["id", "opportunity_id"]),
    mapCapabilityLibraryExact: hasCompositeForeignKey(database, "transformation_initiative_capabilities",
      ["map_version_id", "capability_library_version_id"], "company_transformation_map_versions", ["id", "capability_library_version_id"]),
    initiativeMapExact: hasCompositeForeignKey(database, "transformation_initiative_capabilities",
      ["initiative_id", "map_version_id"], "transformation_initiatives", ["id", "map_version_id"]),
    playbookCapabilityLibraryExact: hasCompositeForeignKey(database, "industry_playbook_capabilities",
      ["playbook_version_id", "capability_library_version_id"], "industry_playbook_versions", ["id", "capability_library_version_id"]),
    sameCompanyPromotion: hasCompositeForeignKey(database, "transformation_initiative_opportunity_links",
      ["opportunity_id", "company_id"], "opportunities", ["id", "company_id"]) &&
      hasCompositeForeignKey(database, "transformation_initiative_opportunity_links",
        ["map_version_id", "company_id"], "company_transformation_map_versions", ["id", "company_id"]),
    artifactVersionOneToOne: tablePrimaryKey(database, "artifact_version_transformation_provenance") === "artifact_version_id",
    communicationEventOneToOne: tablePrimaryKey(database, "communication_event_transformation_provenance") === "communication_event_id"
  };
}

function hasCompositeForeignKey(
  database: Database.Database,
  table: string,
  fromColumns: string[],
  parentTable: string,
  toColumns: string[]
) {
  if (!tableExists(database, table)) return false;
  const rows = database.prepare(`PRAGMA foreign_key_list(${quote(table)})`).all() as Array<{
    id: number; seq: number; table: string; from: string; to: string;
  }>;
  const groups = new Map<number, Array<{ seq: number; table: string; from: string; to: string }>>();
  for (const row of rows) groups.set(row.id, [...(groups.get(row.id) || []), row]);
  return [...groups.values()].some((group) => {
    const ordered = [...group].sort((left, right) => left.seq - right.seq);
    return ordered.length === fromColumns.length && ordered.every((row, index) =>
      row.table === parentTable && row.from === fromColumns[index] && row.to === toColumns[index]);
  });
}

function inspectAuthoritySanity(database: Database.Database, tables: Set<string>) {
  const safe = (required: string[], sql: string) => required.every((table) => tables.has(table)) ? scalar(database, sql) : -1;
  return {
    missingStrategyCurrentVersion: safe(["opportunity_commercial_strategies", "opportunity_commercial_strategy_versions"],
      `SELECT COUNT(*) FROM opportunity_commercial_strategies a LEFT JOIN opportunity_commercial_strategy_versions v ON v.id=a.current_version_id WHERE v.id IS NULL`),
    missingClassificationCurrentVersion: safe(["company_industry_classifications", "company_industry_classification_versions"],
      `SELECT COUNT(*) FROM company_industry_classifications a LEFT JOIN company_industry_classification_versions v ON v.id=a.current_reviewed_version_id WHERE a.current_reviewed_version_id IS NOT NULL AND v.id IS NULL`),
    missingMapCurrentVersion: safe(["company_transformation_maps", "company_transformation_map_versions"],
      `SELECT COUNT(*) FROM company_transformation_maps a LEFT JOIN company_transformation_map_versions v ON v.id=a.current_reviewed_version_id WHERE a.current_reviewed_version_id IS NOT NULL AND v.id IS NULL`),
    orphanArtifactProvenance: safe(["artifact_version_transformation_provenance", "artifact_versions"],
      `SELECT COUNT(*) FROM artifact_version_transformation_provenance p LEFT JOIN artifact_versions v ON v.id=p.artifact_version_id WHERE v.id IS NULL`),
    orphanEventProvenance: safe(["communication_event_transformation_provenance", "communication_events"],
      `SELECT COUNT(*) FROM communication_event_transformation_provenance p LEFT JOIN communication_events e ON e.id=p.communication_event_id WHERE e.id IS NULL`)
  };
}

function aggregateCounts(database: Database.Database, tables: Set<string>) {
  const names = ["leads", "companies", "opportunities", "opportunity_leads", "battlefields", "communication_events",
    "source_evidence", "b3_profiles", "inofit_offers", "sales_artifacts", "artifact_versions", "artifact_exports",
    "content_quality_checks", "action_requests"];
  return Object.fromEntries(names.map((table) => [table, tables.has(table) ? scalar(database, `SELECT COUNT(*) FROM ${quote(table)}`) : -1]));
}

function readIntegrity(database: Database.Database) {
  const rows = database.pragma("integrity_check") as Array<Record<string, unknown>>;
  return rows.length === 1 ? String(Object.values(rows[0])[0]) : "failed";
}

function resolveSourcePath(value: string) {
  if (!String(value || "").trim()) throw new DigitalTransformationPostApplicationAuditError(
    "SOURCE_REQUIRED", "An explicit source database path is required.");
  const resolved = path.resolve(String(value).trim());
  if (!fs.existsSync(resolved)) throw new DigitalTransformationPostApplicationAuditError(
    "SOURCE_DB_NOT_FOUND", "The explicitly approved source database does not exist.");
  if (!fs.statSync(resolved).isFile()) throw new DigitalTransformationPostApplicationAuditError(
    "SOURCE_NOT_FILE", "The explicit source database path is not a regular file.");
  return fs.realpathSync(resolved);
}

function ensureSafeSource(sourcePath: string, repositoryRoot: string) {
  if (!isInside(sourcePath, repositoryRoot)) return;
  if (!isInside(sourcePath, path.join(repositoryRoot, "backend", "data"))) throw new DigitalTransformationPostApplicationAuditError(
    "SOURCE_IN_TRACKED_LOCATION", "A database inside a tracked source location is refused.");
}

function listNames(database: Database.Database, type: "table" | "index" | "trigger") {
  return (database.prepare("SELECT name FROM sqlite_master WHERE type=? ORDER BY name").all(type) as Array<{ name: string }>).map((row) => row.name);
}

function jsonEquivalent(left:string,right:string) { try { return JSON.stringify(JSON.parse(left))===JSON.stringify(JSON.parse(right)); } catch { return false; } }

function tableColumns(database: Database.Database, table: string) {
  return (database.prepare(`PRAGMA table_info(${quote(table)})`).all() as Array<{ name: string }>).map((row) => row.name);
}

function tablePrimaryKey(database: Database.Database, table: string) {
  if (!tableExists(database, table)) return "";
  const columns = database.prepare(`PRAGMA table_info(${quote(table)})`).all() as Array<{ name: string; pk: number }>;
  return columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk).map((column) => column.name).join(",");
}

function tableExists(database: Database.Database, table: string) {
  return Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));
}

function scalar(database: Database.Database, sql: string, ...params: unknown[]) {
  const row = database.prepare(sql).get(...params) as Record<string, unknown> | undefined;
  return Number(row ? Object.values(row)[0] : 0);
}

function quote(value: string) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(value)) throw new DigitalTransformationPostApplicationAuditError(
    "UNSAFE_IDENTIFIER", "Audit encountered an unsafe schema identifier.");
  return `"${value}"`;
}

function isInside(candidate: string, root: string) {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

export function formatDigitalTransformationPostApplicationAuditError(error: unknown) {
  if (error instanceof DigitalTransformationPostApplicationAuditError) {
    return { status: "FAIL" as const, error: { code: error.code, message: error.message } };
  }
  return { status: "FAIL" as const, error: {
    code: "AUDIT_FAILED", message: "Post-application audit failed safely; no source path or record content was emitted."
  } };
}
