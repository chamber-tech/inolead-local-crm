import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import Database from "better-sqlite3";
import {
  BATTLEFIELDS_MIGRATION_ID,
  getBattlefieldsMigrationStats,
  migrateBattlefieldsFoundation
} from "../db/battlefieldsMigration";

export type ValidationStatus = "PASS" | "PASS_WITH_REVIEW_QUEUE" | "FAIL";

export type ForeignKeyValidation = {
  before: { total: number; byTable: Record<string, number> };
  afterFirstRun: { total: number; byTable: Record<string, number> };
  afterSecondRun: { total: number; byTable: Record<string, number> };
  introducedAfterFirstRun: number;
  introducedAfterSecondRun: number;
  resolvedAfterFirstRun: number;
  preExistingUnchanged: number;
};

export type LegacyDatabaseValidationResult = {
  status: ValidationStatus;
  sourceIntegrity: {
    unchanged: boolean | "inconclusive";
    mainFileHashUnchanged: boolean | "inconclusive";
    mainFileSizeUnchanged: boolean | "inconclusive";
    mainFileTimestampUnchanged: boolean | "inconclusive";
    walUnchanged: boolean | "not_present" | "inconclusive";
    shmUnchanged: boolean | "not_present" | "coordination_state_changed" | "inconclusive";
    newWalAppeared: boolean;
    newShmAppeared: boolean;
  };
  copy: {
    method: "sqlite_online_backup";
    outsideRepository: boolean;
    removed: boolean;
    retained: boolean;
  };
  migration: {
    migrationId: string;
    firstRunMigrationRecordCount: number;
    secondRunMigrationRecordCount: number;
    firstRunPassed: boolean;
    secondRunPassed: boolean;
    idempotent: boolean;
  };
  integrity: {
    foreignKeyViolations: number;
    sqliteIntegrity: "ok" | "failed";
    legacyDigestMismatches: string[];
    legacyDigests: Record<string, { rowCount: number; beforeHash: string; afterHash: string; matched: boolean }>;
    opportunitiesStagePreserved: boolean;
  };
  foreignKeys: ForeignKeyValidation;
  preMigration: {
    sqliteVersion: string;
    appliedMigrationIds: string[];
    tables: string[];
    indexes: string[];
    opportunityStageDistribution: Record<string, number>;
    leadOpportunityLinks: { zero: number; one: number; multiple: number };
    opportunityCompanyMismatches: number;
    brokenExplicitRelations: number;
  };
  aggregates: {
    before: Record<string, number>;
    afterFirstRun: Record<string, number>;
    afterSecondRun: Record<string, number>;
  };
  mapping: {
    battlefields: number;
    openIssues: number;
    issueStatusDistribution: Record<string, number>;
    issueReasonDistribution: Record<string, number>;
    mappedEvents: number;
    unmappedEvents: number;
    mappedMeetings: number;
    unmappedMeetings: number;
    mappedArtifacts: number;
    unmappedArtifacts: number;
  };
  lifecycle: {
    stageDistribution: Record<string, number>;
    reviewRequired: number;
    initializationEvents: number;
  };
  checks: Record<string, boolean | number | string>;
  warnings: string[];
};

export type LegacyDatabaseValidationOptions = {
  sourceDb: string;
  destinationDb?: string;
  keepCopy?: boolean;
  repositoryRoot?: string;
  /** Test-only hook used with disposable fixtures to simulate a concurrent source change. */
  beforeFinalSourceFingerprint?: () => void | Promise<void>;
  /** Test-only hook used with disposable fixtures to prove newly introduced FK debt fails validation. */
  afterFirstMigrationForTesting?: (database: Database.Database) => void;
};

export class LegacyDatabaseValidationError extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "LegacyDatabaseValidationError";
  }
}

export type FileFingerprint = {
  exists: boolean;
  size: number;
  mtimeMs: number;
  hash: string;
};

export type SourceFingerprint = {
  main: FileFingerprint;
  wal: FileFingerprint;
  shm: FileFingerprint;
};

type LegacyTableDigest = {
  table: string;
  columns: string[];
  primaryKey: string[];
  keys: Set<string>;
  rowCount: number;
  hash: string;
};

const aggregateTables = [
  "leads", "companies", "opportunities", "opportunity_leads", "communication_events",
  "meetings", "meeting_source_events", "sales_artifacts", "artifact_versions",
  "artifact_exports", "content_quality_checks", "followups", "outreach_events",
  "meeting_summaries", "meeting_brief_reviews", "meeting_transcripts"
] as const;

const legacyDigestTables = [
  "leads", "companies", "opportunities", "opportunity_leads", "communication_events",
  "meetings", "meeting_source_events", "sales_artifacts", "artifact_versions",
  "artifact_exports", "content_quality_checks"
] as const;

const expectedFoundationIndexes = [
  "idx_battlefields_lead", "idx_battlefields_company", "idx_battlefields_opportunity",
  "idx_battlefields_pinned", "idx_battlefields_stage", "idx_battlefield_mapping_status",
  "idx_battlefield_mapping_entity", "idx_action_requests_battlefield",
  "idx_action_requests_target", "idx_action_requests_source_event",
  "idx_communication_events_battlefield_time", "idx_communication_events_action_request",
  "idx_communication_events_artifact", "idx_meetings_battlefield",
  "idx_sales_artifacts_battlefield", "idx_sales_artifacts_current_version",
  "idx_sales_artifacts_quality", "idx_artifact_versions_parent", "idx_artifact_versions_quality"
] as const;

const expectedColumns: Record<string, string[]> = {
  communication_events: ["battlefield_id", "action_request_id", "artifact_id"],
  meetings: ["battlefield_id"],
  sales_artifacts: ["battlefield_id", "current_version_id", "content_format", "latest_quality_check_id", "quality_status_cache"],
  artifact_versions: ["parent_version_id", "trigger_reason", "user_instruction", "model_used", "created_by", "content_format", "confidence_json", "latest_quality_check_id"]
};

export async function runLegacyDatabaseValidation(
  options: LegacyDatabaseValidationOptions
): Promise<LegacyDatabaseValidationResult> {
  const repositoryRoot = path.resolve(options.repositoryRoot || path.resolve(__dirname, "../../.."));
  const sourceInput = requireSourcePath(options.sourceDb);
  const sourcePath = resolveSourcePath(sourceInput);
  ensureSafeSourceLocation(sourcePath, repositoryRoot);

  const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "inolead-battlefields-validation-"));
  const defaultDestination = path.join(tempRoot, "legacy-copy.sqlite");
  const destinationPath = path.resolve(options.destinationDb || defaultDestination);
  const keepCopy = options.keepCopy === true;
  const usesDefaultDestination = !options.destinationDb;
  let copyRemoved = false;
  let copyRetained = false;

  try {
    ensureSafeDestination(sourcePath, destinationPath, repositoryRoot, keepCopy, usesDefaultDestination);
    const sourceBefore = fingerprintSource(sourcePath);
    await createOnlineBackup(sourcePath, destinationPath);

    const database = new Database(destinationPath, { fileMustExist: true });
    database.pragma("foreign_keys = ON");
    let result: LegacyDatabaseValidationResult;
    try {
      result = validateDisposableCopy(database, sourceBefore, destinationPath, repositoryRoot, options);
    } finally {
      database.close();
    }

    if (options.beforeFinalSourceFingerprint) await options.beforeFinalSourceFingerprint();
    const sourceAfter = fingerprintSource(sourcePath);
    result.sourceIntegrity = classifySourceIntegrity(sourceBefore, sourceAfter);
    if (result.sourceIntegrity.unchanged !== true) {
      result.status = "FAIL";
      result.warnings.push("Source-integrity verification was inconclusive because the source fingerprint changed during validation.");
    } else if (result.sourceIntegrity.shmUnchanged === "coordination_state_changed") {
      result.warnings.push("An existing SQLite SHM coordination sidecar changed while the main database and WAL remained unchanged; validation evidence remains conclusive.");
    }

    if (!keepCopy) {
      if (!usesDefaultDestination) removeDisposableFileSet(destinationPath);
      removeDisposableDirectory(tempRoot);
      copyRemoved = true;
    } else {
      if (!usesDefaultDestination) removeDisposableDirectory(tempRoot);
      copyRetained = true;
    }
    result.copy.removed = copyRemoved;
    result.copy.retained = copyRetained;
    return result;
  } catch (error) {
    if (!keepCopy) {
      if (!usesDefaultDestination) removeDisposableFileSet(destinationPath);
      removeDisposableDirectory(tempRoot);
      copyRemoved = true;
    } else if (!usesDefaultDestination) {
      removeDisposableDirectory(tempRoot);
    }
    if (error instanceof LegacyDatabaseValidationError) throw error;
    throw new LegacyDatabaseValidationError("VALIDATION_FAILED", "Legacy-copy validation failed safely; no source path or record content was emitted.");
  }
}

function validateDisposableCopy(
  database: Database.Database,
  sourceBefore: SourceFingerprint,
  destinationPath: string,
  repositoryRoot: string,
  options: LegacyDatabaseValidationOptions
): LegacyDatabaseValidationResult {
  assertLegacyFoundationPrerequisites(database);
  const preMigration = structuralSnapshot(database);
  const legacyDigests = legacyDigestTables.map((table) => captureLegacyDigest(database, table));
  const opportunityStageDigest = digestSelectedColumns(database, "opportunities", ["id", "stage"]);
  const before = aggregateCounts(database);
  const legacyTablesBefore = new Set(preMigration.tables);
  const foreignKeysBefore = captureForeignKeySnapshot(database);

  migrateBattlefieldsFoundation(database);
  options.afterFirstMigrationForTesting?.(database);
  const afterFirstRun = aggregateCounts(database);
  const firstStateHash = digestFoundationState(database);
  const firstChecks = collectFoundationChecks(database, legacyTablesBefore);
  const firstRunMigrationRecordCount = migrationRecordCount(database);
  const foreignKeysAfterFirstRun = captureForeignKeySnapshot(database);

  migrateBattlefieldsFoundation(database);
  const afterSecondRun = aggregateCounts(database);
  const secondStateHash = digestFoundationState(database);
  const secondChecks = collectFoundationChecks(database, legacyTablesBefore);
  const secondRunMigrationRecordCount = migrationRecordCount(database);
  const foreignKeysAfterSecondRun = captureForeignKeySnapshot(database);

  const legacyDigestResults = Object.fromEntries(legacyDigests.map((snapshot) => {
    const after = recomputeLegacyDigest(database, snapshot);
    return [snapshot.table, {
      rowCount: snapshot.rowCount,
      beforeHash: snapshot.hash,
      afterHash: after.hash,
      matched: after.rowCount === snapshot.rowCount && after.hash === snapshot.hash
    }];
  }));
  const digestMismatches = Object.entries(legacyDigestResults)
    .filter(([, value]) => !value.matched)
    .map(([table]) => table);
  const opportunitiesStagePreserved = opportunityStageDigest ===
    digestSelectedColumns(database, "opportunities", ["id", "stage"]);
  const foreignKeyValidation = compareForeignKeySnapshots(
    foreignKeysBefore,
    foreignKeysAfterFirstRun,
    foreignKeysAfterSecondRun
  );
  const foreignKeyViolations = foreignKeyValidation.afterSecondRun.total;
  const integrityRows = database.pragma("integrity_check") as Array<Record<string, unknown>>;
  const sqliteIntegrity = integrityRows.length === 1 && String(Object.values(integrityRows[0])[0]) === "ok" ? "ok" : "failed";
  const migrationStats = getBattlefieldsMigrationStats(database);
  const issueStatusDistribution = distribution(database, "SELECT status AS label, COUNT(*) AS count FROM battlefield_mapping_issues GROUP BY status");
  const issueReasonDistribution = distribution(database, "SELECT ambiguity_reason AS label, COUNT(*) AS count FROM battlefield_mapping_issues GROUP BY ambiguity_reason");
  const stageDistribution = distribution(database, "SELECT lifecycle_stage AS label, COUNT(*) AS count FROM battlefields GROUP BY lifecycle_stage");
  const countStable = countsNeverDecrease(before, afterFirstRun) && countsNeverDecrease(afterFirstRun, afterSecondRun);
  const idempotent = firstStateHash === secondStateHash && shallowCountsEqual(afterFirstRun, afterSecondRun);
  const checks = { ...firstChecks, ...prefixChecks(secondChecks, "secondRun") };
  const allChecksPass = Object.values(checks).every((value) => value === true || (typeof value === "number" && value === 0));
  const hasReviewQueue = migrationStats.openMappingIssues > 0 || migrationStats.reviewRequiredSeeds > 0;
  const migrationRecordsValid = firstRunMigrationRecordCount === 1 && secondRunMigrationRecordCount === 1;
  const noIntroducedForeignKeys = foreignKeyValidation.introducedAfterFirstRun === 0 &&
    foreignKeyValidation.introducedAfterSecondRun === 0;
  const pass = noIntroducedForeignKeys && sqliteIntegrity === "ok" && digestMismatches.length === 0 &&
    opportunitiesStagePreserved && countStable && idempotent && allChecksPass && migrationRecordsValid;

  return {
    status: pass ? (hasReviewQueue ? "PASS_WITH_REVIEW_QUEUE" : "PASS") : "FAIL",
    sourceIntegrity: classifySourceIntegrity(sourceBefore, sourceBefore),
    copy: {
      method: "sqlite_online_backup",
      outsideRepository: !isInside(destinationPath, repositoryRoot),
      removed: false,
      retained: false
    },
    migration: {
      migrationId: BATTLEFIELDS_MIGRATION_ID,
      firstRunMigrationRecordCount,
      secondRunMigrationRecordCount,
      firstRunPassed: firstRunMigrationRecordCount === 1 && foundationChecksPass(firstChecks),
      secondRunPassed: secondRunMigrationRecordCount === 1 && foundationChecksPass(secondChecks),
      idempotent
    },
    integrity: {
      foreignKeyViolations,
      sqliteIntegrity,
      legacyDigestMismatches: digestMismatches,
      legacyDigests: legacyDigestResults,
      opportunitiesStagePreserved
    },
    foreignKeys: foreignKeyValidation,
    preMigration,
    aggregates: { before, afterFirstRun, afterSecondRun },
    mapping: {
      battlefields: migrationStats.battlefields,
      openIssues: migrationStats.openMappingIssues,
      issueStatusDistribution,
      issueReasonDistribution,
      mappedEvents: migrationStats.mappedEvents,
      unmappedEvents: migrationStats.unmappedEvents,
      mappedMeetings: migrationStats.mappedMeetings,
      unmappedMeetings: migrationStats.unmappedMeetings,
      mappedArtifacts: migrationStats.mappedArtifacts,
      unmappedArtifacts: migrationStats.unmappedArtifacts
    },
    lifecycle: {
      stageDistribution,
      reviewRequired: migrationStats.reviewRequiredSeeds,
      initializationEvents: scalar(database, "SELECT COUNT(*) FROM communication_events WHERE type='battlefield_stage_initialized' AND source='battlefields_migration'")
    },
    checks: { ...checks, countsNeverDecrease: countStable },
    warnings: [
      ...(pass && hasReviewQueue ? ["Reviewable mapping or initial-stage issues remain open by design."] : []),
      ...(pass && foreignKeyValidation.preExistingUnchanged > 0
        ? ["Pre-existing foreign-key violations remain unchanged; no new foreign-key debt was introduced by the migration."]
        : [])
    ]
  };
}

function assertLegacyFoundationPrerequisites(database: Database.Database) {
  const required = [...legacyDigestTables, "schema_migrations"];
  const missing = required.filter((table) => !tableExists(database, table));
  if (missing.length) {
    throw new LegacyDatabaseValidationError("LEGACY_SCHEMA_INCOMPLETE", "The disposable copy is missing required legacy schema authorities.");
  }
  const alreadyApplied = Boolean(database.prepare("SELECT 1 FROM schema_migrations WHERE id=?").get(BATTLEFIELDS_MIGRATION_ID));
  const foundationAlreadyPresent = ["battlefields", "battlefield_mapping_issues", "action_requests"]
    .some((table) => tableExists(database, table));
  if (alreadyApplied || foundationAlreadyPresent) {
    throw new LegacyDatabaseValidationError("FOUNDATION_ALREADY_PRESENT", "The supplied source is not a pre-Phase-51C legacy database.");
  }
}

function structuralSnapshot(database: Database.Database): LegacyDatabaseValidationResult["preMigration"] {
  const tables = (database.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as Array<{ name: string }>).map((row) => row.name);
  const indexes = (database.prepare("SELECT name FROM sqlite_master WHERE type='index' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as Array<{ name: string }>).map((row) => row.name);
  const appliedMigrationIds = (database.prepare("SELECT id FROM schema_migrations ORDER BY id").all() as Array<{ id: string }>).map((row) => row.id);
  const sqliteVersion = String((database.prepare("SELECT sqlite_version() AS version").get() as { version: string }).version);
  const linkDistribution = database.prepare(`SELECT
    SUM(CASE WHEN candidate_count=0 THEN 1 ELSE 0 END) AS zero_count,
    SUM(CASE WHEN candidate_count=1 THEN 1 ELSE 0 END) AS one_count,
    SUM(CASE WHEN candidate_count>1 THEN 1 ELSE 0 END) AS multiple_count
    FROM (SELECT l.id, COUNT(o.id) AS candidate_count FROM leads l
      LEFT JOIN opportunity_leads ol ON ol.lead_id=l.id
      LEFT JOIN opportunities o ON o.id=ol.opportunity_id AND o.company_id IS NOT NULL
      LEFT JOIN companies c ON c.id=o.company_id
      GROUP BY l.id)`) .get() as Record<string, number | null>;
  return {
    sqliteVersion,
    appliedMigrationIds,
    tables,
    indexes,
    opportunityStageDistribution: distribution(database, "SELECT stage AS label, COUNT(*) AS count FROM opportunities GROUP BY stage"),
    leadOpportunityLinks: {
      zero: Number(linkDistribution.zero_count || 0),
      one: Number(linkDistribution.one_count || 0),
      multiple: Number(linkDistribution.multiple_count || 0)
    },
    opportunityCompanyMismatches: scalar(database, `SELECT COUNT(*) FROM opportunity_leads ol
      JOIN leads l ON l.id=ol.lead_id JOIN opportunities o ON o.id=ol.opportunity_id
      WHERE o.company_id IS NULL OR (l.primary_company_id IS NOT NULL AND l.primary_company_id<>o.company_id)`),
    brokenExplicitRelations: scalar(database, `SELECT COUNT(*) FROM opportunity_leads ol
      LEFT JOIN leads l ON l.id=ol.lead_id LEFT JOIN opportunities o ON o.id=ol.opportunity_id
      WHERE l.id IS NULL OR o.id IS NULL`)
  };
}

function collectFoundationChecks(database: Database.Database, legacyTablesBefore: Set<string>) {
  const currentTables = new Set((database.prepare("SELECT name FROM sqlite_master WHERE type='table'").all() as Array<{ name: string }>).map((row) => row.name));
  const indexes = new Set((database.prepare("SELECT name FROM sqlite_master WHERE type='index'").all() as Array<{ name: string }>).map((row) => row.name));
  const allLegacyTablesRemain = [...legacyTablesBefore].every((table) => currentTables.has(table));
  const expectedColumnsExist = Object.entries(expectedColumns).every(([table, columns]) => {
    const present = new Set(tableColumns(database, table).map((column) => column.name));
    return columns.every((column) => present.has(column));
  });
  return {
    duplicateFullTriples: scalar(database, `SELECT COUNT(*) FROM (
      SELECT lead_id, company_id, opportunity_id FROM battlefields GROUP BY lead_id, company_id, opportunity_id HAVING COUNT(*)>1)`),
    duplicateMappingKeys: scalar(database, `SELECT COUNT(*) FROM (
      SELECT mapping_key FROM battlefield_mapping_issues GROUP BY mapping_key HAVING COUNT(*)>1)`),
    duplicateInitializationEvents: scalar(database, `SELECT COUNT(*) FROM (
      SELECT battlefield_id FROM communication_events WHERE type='battlefield_stage_initialized' AND source='battlefields_migration'
      GROUP BY battlefield_id HAVING COUNT(*)>1)`),
    invalidBattlefieldIdentities: scalar(database, `SELECT COUNT(*) FROM battlefields b
      LEFT JOIN leads l ON l.id=b.lead_id LEFT JOIN companies c ON c.id=b.company_id
      LEFT JOIN opportunities o ON o.id=b.opportunity_id
      LEFT JOIN opportunity_leads ol ON ol.opportunity_id=b.opportunity_id AND ol.lead_id=b.lead_id
      WHERE l.id IS NULL OR c.id IS NULL OR o.id IS NULL OR o.company_id<>b.company_id OR ol.lead_id IS NULL`),
    incompleteBattlefieldIdentities: scalar(database, "SELECT COUNT(*) FROM battlefields WHERE lead_id IS NULL OR company_id IS NULL OR opportunity_id IS NULL"),
    battlefieldsForZeroCandidateLeads: scalar(database, `SELECT COUNT(*) FROM battlefields b WHERE NOT EXISTS (
      SELECT 1 FROM opportunity_leads ol JOIN opportunities o ON o.id=ol.opportunity_id
      JOIN companies c ON c.id=o.company_id WHERE ol.lead_id=b.lead_id AND o.company_id IS NOT NULL)`),
    battlefieldsForMultiCandidateLeads: scalar(database, `SELECT COUNT(*) FROM battlefields b WHERE 1 < (
      SELECT COUNT(*) FROM opportunity_leads ol JOIN opportunities o ON o.id=ol.opportunity_id
      JOIN companies c ON c.id=o.company_id WHERE ol.lead_id=b.lead_id AND o.company_id IS NOT NULL)`),
    zeroCandidateLeadsWithoutIssue: scalar(database, `SELECT COUNT(*) FROM leads l WHERE NOT EXISTS (
      SELECT 1 FROM opportunity_leads ol JOIN opportunities o ON o.id=ol.opportunity_id
      JOIN companies c ON c.id=o.company_id WHERE ol.lead_id=l.id AND o.company_id IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM battlefield_mapping_issues i WHERE i.entity_type='lead' AND i.entity_id=l.id
        AND i.ambiguity_reason='no_unambiguous_opportunity' AND i.status='open')`),
    multipleCandidateLeadsWithoutIssue: scalar(database, `SELECT COUNT(*) FROM leads l WHERE 1 < (
      SELECT COUNT(*) FROM opportunity_leads ol JOIN opportunities o ON o.id=ol.opportunity_id
      JOIN companies c ON c.id=o.company_id WHERE ol.lead_id=l.id AND o.company_id IS NOT NULL)
      AND NOT EXISTS (SELECT 1 FROM battlefield_mapping_issues i WHERE i.entity_type='lead' AND i.entity_id=l.id
        AND i.ambiguity_reason='multiple_valid_opportunities' AND i.status='open')`),
    parallelOpportunityNameColumn: tableColumns(database, "battlefields").some((column) => column.name === "opportunity_name") ? 1 : 0,
    mappedAmbiguousEvents: mappedAmbiguities(database, "communication_event", "communication_events"),
    mappedAmbiguousMeetings: mappedAmbiguities(database, "meeting", "meetings"),
    mappedAmbiguousArtifacts: mappedAmbiguities(database, "sales_artifact", "sales_artifacts"),
    initializationWithoutBattlefield: scalar(database, `SELECT COUNT(*) FROM communication_events
      WHERE type='battlefield_stage_initialized' AND (battlefield_id IS NULL OR battlefield_id NOT IN (SELECT id FROM battlefields))`),
    battlefieldsWithoutInitializationEvent: scalar(database, `SELECT COUNT(*) FROM battlefields b WHERE NOT EXISTS (
      SELECT 1 FROM communication_events ce WHERE ce.battlefield_id=b.id AND ce.type='battlefield_stage_initialized'
        AND ce.source='battlefields_migration')`),
    invalidStageEvidenceReferences: scalar(database, `SELECT COUNT(*) FROM battlefields b, json_each(b.initial_stage_evidence_json) e
      LEFT JOIN communication_events ce ON ce.id=e.value WHERE ce.id IS NULL`),
    removedEventsUsedAsStageEvidence: scalar(database, `SELECT COUNT(*) FROM battlefields b, json_each(b.initial_stage_evidence_json) e
      JOIN communication_events ce ON ce.id=e.value WHERE json_extract(ce.metadata_json,'$.isRemovedFromActiveThread')=1`),
    automaticWonLostSeeds: scalar(database, "SELECT COUNT(*) FROM battlefields WHERE lifecycle_stage IN ('Won','Lost') AND initial_stage_seed_source='migration_derived'"),
    automaticMeetingHeldSeeds: scalar(database, "SELECT COUNT(*) FROM battlefields WHERE lifecycle_stage='Meeting Held' AND initial_stage_seed_source='migration_derived'"),
    incorrectAwaitingReplySeeds: scalar(database, `SELECT COUNT(*) FROM battlefields
      WHERE initial_stage_seed_reason LIKE '%sent_waiting_reply%' AND lifecycle_stage<>'Awaiting Reply'`),
    unreviewedAmbiguousStageSeeds: scalar(database, `SELECT COUNT(*) FROM battlefields
      WHERE (initial_stage_seed_reason LIKE '%needs_first_message%'
        OR initial_stage_seed_reason LIKE '%meeting_opportunity%'
        OR initial_stage_seed_reason LIKE '%proposal_handoff%') AND seed_review_required<>1`),
    invalidArtifactCurrentVersions: scalar(database, `SELECT COUNT(*) FROM sales_artifacts a JOIN artifact_versions v ON v.id=a.current_version_id
      WHERE v.artifact_id<>a.id`),
    invalidQualityCacheValues: scalar(database, "SELECT COUNT(*) FROM sales_artifacts WHERE quality_status_cache NOT IN ('passed','warning','blocked','not_checked')"),
    allExpectedIndexesExist: expectedFoundationIndexes.every((index) => indexes.has(index)),
    allExpectedColumnsExist: expectedColumnsExist,
    allLegacyTablesRemain
  };
}

function foundationChecksPass(checks: Record<string, boolean | number | string>) {
  return Object.values(checks).every((value) => value === true || (typeof value === "number" && value === 0));
}

function migrationRecordCount(database: Database.Database) {
  return scalar(database, "SELECT COUNT(*) FROM schema_migrations WHERE id=?", BATTLEFIELDS_MIGRATION_ID);
}

type ForeignKeySnapshot = {
  publicSummary: { total: number; byTable: Record<string, number> };
  identities: Map<string, string>;
};

function captureForeignKeySnapshot(database: Database.Database): ForeignKeySnapshot {
  const rows = database.pragma("foreign_key_check") as Array<{
    table: string;
    rowid: number | null;
    parent: string;
    fkid: number;
  }>;
  const identities = new Map<string, string>();
  const byTable: Record<string, number> = {};
  for (const row of rows) {
    const table = String(row.table);
    const identity = createHash("sha256")
      .update(JSON.stringify([table, row.rowid, String(row.parent), Number(row.fkid)]))
      .digest("hex");
    identities.set(identity, table);
    byTable[table] = (byTable[table] || 0) + 1;
  }
  return {
    publicSummary: {
      total: rows.length,
      byTable: Object.fromEntries(Object.entries(byTable).sort(([left], [right]) => left.localeCompare(right)))
    },
    identities
  };
}

function compareForeignKeySnapshots(
  before: ForeignKeySnapshot,
  afterFirstRun: ForeignKeySnapshot,
  afterSecondRun: ForeignKeySnapshot
): ForeignKeyValidation {
  const beforeKeys = new Set(before.identities.keys());
  const firstKeys = new Set(afterFirstRun.identities.keys());
  const secondKeys = new Set(afterSecondRun.identities.keys());
  return {
    before: before.publicSummary,
    afterFirstRun: afterFirstRun.publicSummary,
    afterSecondRun: afterSecondRun.publicSummary,
    introducedAfterFirstRun: countSetDifference(firstKeys, beforeKeys),
    introducedAfterSecondRun: countSetDifference(secondKeys, beforeKeys),
    resolvedAfterFirstRun: countSetDifference(beforeKeys, firstKeys),
    preExistingUnchanged: countSetIntersection(beforeKeys, secondKeys)
  };
}

function countSetDifference(values: Set<string>, baseline: Set<string>) {
  let count = 0;
  for (const value of values) if (!baseline.has(value)) count += 1;
  return count;
}

function countSetIntersection(first: Set<string>, second: Set<string>) {
  let count = 0;
  for (const value of first) if (second.has(value)) count += 1;
  return count;
}

function mappedAmbiguities(database: Database.Database, entityType: string, table: string) {
  return scalar(database, `SELECT COUNT(*) FROM battlefield_mapping_issues i
    JOIN ${quoteIdentifier(table)} t ON t.id=i.entity_id
    WHERE i.entity_type=? AND i.ambiguity_reason='multiple_battlefield_candidates' AND t.battlefield_id IS NOT NULL`, entityType);
}

function aggregateCounts(database: Database.Database) {
  const result: Record<string, number> = {};
  for (const table of aggregateTables) result[table] = tableExists(database, table) ? scalar(database, `SELECT COUNT(*) FROM ${quoteIdentifier(table)}`) : 0;
  for (const table of ["battlefields", "battlefield_mapping_issues", "action_requests"] as const) {
    result[table] = tableExists(database, table) ? scalar(database, `SELECT COUNT(*) FROM ${quoteIdentifier(table)}`) : 0;
  }
  return result;
}

function captureLegacyDigest(database: Database.Database, table: string): LegacyTableDigest {
  const columns = tableColumns(database, table);
  const names = columns.map((column) => column.name);
  const primaryKey = columns.filter((column) => column.pk > 0).sort((a, b) => a.pk - b.pk).map((column) => column.name);
  const order = primaryKey.length ? primaryKey : names;
  const rows = selectRows(database, table, names, order);
  const keys = new Set(rows.map((row) => rowKey(row, order)));
  return { table, columns: names, primaryKey: order, keys, rowCount: rows.length, hash: digestRows(rows, names) };
}

function recomputeLegacyDigest(database: Database.Database, snapshot: LegacyTableDigest) {
  if (!tableExists(database, snapshot.table)) return { rowCount: 0, hash: "" };
  const rows = selectRows(database, snapshot.table, snapshot.columns, snapshot.primaryKey)
    .filter((row) => snapshot.keys.has(rowKey(row, snapshot.primaryKey)));
  return { rowCount: rows.length, hash: digestRows(rows, snapshot.columns) };
}

function digestSelectedColumns(database: Database.Database, table: string, columns: string[]) {
  return digestRows(selectRows(database, table, columns, columns), columns);
}

function digestFoundationState(database: Database.Database) {
  const hash = createHash("sha256");
  for (const table of ["battlefields", "battlefield_mapping_issues", "action_requests"] as const) {
    const columns = tableColumns(database, table).map((column) => column.name).filter((column) => column !== "updated_at");
    const primary = tableColumns(database, table).filter((column) => column.pk > 0).map((column) => column.name);
    hash.update(table).update(digestRows(selectRows(database, table, columns, primary), columns));
  }
  const eventColumns = ["id", "battlefield_id", "action_request_id", "artifact_id", "type", "source", "metadata_json"];
  hash.update(digestRows(selectRows(database, "communication_events", eventColumns, ["id"]), eventColumns));
  for (const table of ["meetings", "sales_artifacts"] as const) {
    hash.update(digestRows(selectRows(database, table, ["id", "battlefield_id"], ["id"]), ["id", "battlefield_id"]));
  }
  return hash.digest("hex");
}

function selectRows(database: Database.Database, table: string, columns: string[], order: string[]) {
  const selected = columns.map(quoteIdentifier).join(",");
  const ordered = order.length ? ` ORDER BY ${order.map(quoteIdentifier).join(",")}` : "";
  return database.prepare(`SELECT ${selected} FROM ${quoteIdentifier(table)}${ordered}`).all() as Array<Record<string, unknown>>;
}

function digestRows(rows: Array<Record<string, unknown>>, columns: string[]) {
  const hash = createHash("sha256");
  for (const row of rows) for (const column of columns) updateHashValue(hash, row[column]);
  return hash.digest("hex");
}

function updateHashValue(hash: ReturnType<typeof createHash>, value: unknown) {
  if (value === null || value === undefined) return void hash.update("n:;");
  if (Buffer.isBuffer(value)) return void hash.update(`b:${value.length}:`).update(value).update(";");
  const type = typeof value === "number" ? "d" : typeof value === "bigint" ? "i" : "s";
  const text = String(value);
  hash.update(`${type}:${Buffer.byteLength(text)}:${text};`);
}

function rowKey(row: Record<string, unknown>, columns: string[]) {
  const hash = createHash("sha256");
  for (const column of columns) updateHashValue(hash, row[column]);
  return hash.digest("hex");
}

function distribution(database: Database.Database, sql: string) {
  const rows = database.prepare(sql).all() as Array<{ label: unknown; count: number }>;
  return Object.fromEntries(rows.map((row) => [String(row.label ?? "(null)"), Number(row.count)]));
}

function scalar(database: Database.Database, sql: string, ...params: unknown[]) {
  const row = database.prepare(sql).get(...params) as Record<string, unknown> | undefined;
  return Number(row ? Object.values(row)[0] : 0);
}

function tableColumns(database: Database.Database, table: string) {
  return database.prepare(`PRAGMA table_info(${quoteIdentifier(table)})`).all() as Array<{ name: string; pk: number }>;
}

function tableExists(database: Database.Database, table: string) {
  return Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));
}

function quoteIdentifier(value: string) {
  if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(value)) throw new LegacyDatabaseValidationError("UNSAFE_IDENTIFIER", "Validation encountered an unsafe schema identifier.");
  return `"${value}"`;
}

function countsNeverDecrease(before: Record<string, number>, after: Record<string, number>) {
  return Object.entries(before).every(([table, count]) => (after[table] ?? 0) >= count);
}

function shallowCountsEqual(first: Record<string, number>, second: Record<string, number>) {
  const keys = new Set([...Object.keys(first), ...Object.keys(second)]);
  return [...keys].every((key) => first[key] === second[key]);
}

function prefixChecks(checks: Record<string, boolean | number>, prefix: string) {
  return Object.fromEntries(Object.entries(checks).map(([key, value]) => [`${prefix}${key[0].toUpperCase()}${key.slice(1)}`, value]));
}

async function createOnlineBackup(sourcePath: string, destinationPath: string) {
  fs.mkdirSync(path.dirname(destinationPath), { recursive: true });
  const source = new Database(sourcePath, { readonly: true, fileMustExist: true });
  try {
    source.pragma("query_only = ON");
    await source.backup(destinationPath);
  } catch {
    throw new LegacyDatabaseValidationError("SQLITE_BACKUP_FAILED", "SQLite online backup could not create a consistent disposable copy.");
  } finally {
    source.close();
  }
}

function requireSourcePath(value: string) {
  if (!String(value || "").trim()) throw new LegacyDatabaseValidationError("SOURCE_REQUIRED", "An explicit source database path is required.");
  return String(value).trim();
}

function resolveSourcePath(value: string) {
  const resolved = path.resolve(value);
  if (!fs.existsSync(resolved)) throw new LegacyDatabaseValidationError("SOURCE_NOT_FOUND", "The explicit source database file does not exist.");
  const stat = fs.statSync(resolved);
  if (!stat.isFile()) throw new LegacyDatabaseValidationError("SOURCE_NOT_FILE", "The explicit source database path is not a regular file.");
  return fs.realpathSync(resolved);
}

function ensureSafeSourceLocation(sourcePath: string, repositoryRoot: string) {
  if (!isInside(sourcePath, repositoryRoot)) return;
  const allowed = [path.join(repositoryRoot, "data"), path.join(repositoryRoot, "backend", "data")];
  if (!allowed.some((root) => isInside(sourcePath, root))) {
    throw new LegacyDatabaseValidationError("SOURCE_IN_TRACKED_LOCATION", "A source database inside a tracked source location is refused.");
  }
}

function ensureSafeDestination(
  sourcePath: string,
  destinationPath: string,
  repositoryRoot: string,
  keepCopy: boolean,
  usesDefaultDestination: boolean
) {
  if (sameFile(sourcePath, destinationPath)) {
    throw new LegacyDatabaseValidationError("SOURCE_DESTINATION_SAME", "Source and disposable destination must be different files.");
  }
  if (isInside(destinationPath, repositoryRoot)) {
    throw new LegacyDatabaseValidationError("DESTINATION_IN_REPOSITORY", "The disposable database destination must be outside the repository.");
  }
  if (fs.existsSync(destinationPath)) {
    throw new LegacyDatabaseValidationError("DESTINATION_EXISTS", "The disposable database destination already exists.");
  }
  if (!usesDefaultDestination && !keepCopy) {
    throw new LegacyDatabaseValidationError("CUSTOM_DESTINATION_REQUIRES_KEEP", "A custom diagnostic destination requires explicit --keep-copy.");
  }
}

function sameFile(first: string, second: string) {
  if (path.resolve(first) === path.resolve(second)) return true;
  if (!fs.existsSync(first) || !fs.existsSync(second)) return false;
  const firstStat = fs.statSync(first);
  const secondStat = fs.statSync(second);
  return firstStat.dev === secondStat.dev && firstStat.ino === secondStat.ino;
}

function fingerprintSource(sourcePath: string): SourceFingerprint {
  return {
    main: fingerprintFile(sourcePath),
    wal: fingerprintFile(`${sourcePath}-wal`),
    shm: fingerprintFile(`${sourcePath}-shm`)
  };
}

function fingerprintFile(file: string): FileFingerprint {
  if (!fs.existsSync(file)) return { exists: false, size: 0, mtimeMs: 0, hash: "" };
  const stat = fs.statSync(file);
  const hash = createHash("sha256");
  const descriptor = fs.openSync(file, "r");
  try {
    const buffer = Buffer.allocUnsafe(1024 * 1024);
    let read = 0;
    do {
      read = fs.readSync(descriptor, buffer, 0, buffer.length, null);
      if (read) hash.update(buffer.subarray(0, read));
    } while (read);
  } finally {
    fs.closeSync(descriptor);
  }
  return { exists: true, size: stat.size, mtimeMs: stat.mtimeMs, hash: hash.digest("hex") };
}

export function classifySourceIntegrity(before: SourceFingerprint, after: SourceFingerprint): LegacyDatabaseValidationResult["sourceIntegrity"] {
  const mainComparable = before.main.exists && after.main.exists;
  const mainFileHashUnchanged = mainComparable ? before.main.hash === after.main.hash : "inconclusive";
  const mainFileSizeUnchanged = mainComparable ? before.main.size === after.main.size : "inconclusive";
  const mainFileTimestampUnchanged = mainComparable ? before.main.mtimeMs === after.main.mtimeMs : "inconclusive";
  const walUnchanged = sidecarComparison(before.wal, after.wal);
  const rawShmComparison = sidecarComparison(before.shm, after.shm);
  const shmUnchanged = before.shm.exists && after.shm.exists && rawShmComparison === false
    ? "coordination_state_changed"
    : rawShmComparison;
  const newWalAppeared = !before.wal.exists && after.wal.exists;
  const newShmAppeared = !before.shm.exists && after.shm.exists;
  const isUnchanged = mainFileHashUnchanged === true && mainFileSizeUnchanged === true && mainFileTimestampUnchanged === true &&
    (walUnchanged === true || walUnchanged === "not_present") &&
    (shmUnchanged === true || shmUnchanged === "not_present" || shmUnchanged === "coordination_state_changed") &&
    !newWalAppeared && !newShmAppeared;
  const unchanged = isUnchanged ? true : "inconclusive";
  return { unchanged, mainFileHashUnchanged, mainFileSizeUnchanged, mainFileTimestampUnchanged,
    walUnchanged, shmUnchanged, newWalAppeared, newShmAppeared };
}

function sidecarComparison(before: FileFingerprint, after: FileFingerprint) {
  if (!before.exists && !after.exists) return "not_present" as const;
  if (before.exists !== after.exists) return "inconclusive" as const;
  return before.hash === after.hash && before.size === after.size && before.mtimeMs === after.mtimeMs;
}

function isInside(candidate: string, root: string) {
  const relative = path.relative(path.resolve(root), path.resolve(candidate));
  return relative === "" || (!relative.startsWith("..") && !path.isAbsolute(relative));
}

function removeDisposableDirectory(directory: string) {
  if (!path.basename(directory).startsWith("inolead-battlefields-validation-")) {
    throw new LegacyDatabaseValidationError("UNSAFE_CLEANUP_TARGET", "Disposable-copy cleanup target was refused.");
  }
  fs.rmSync(directory, { recursive: true, force: true });
}

function removeDisposableFileSet(file: string) {
  for (const target of [file, `${file}-wal`, `${file}-shm`]) {
    if (fs.existsSync(target)) fs.rmSync(target, { force: true });
  }
}

export function formatValidationError(error: unknown) {
  if (error instanceof LegacyDatabaseValidationError) {
    return { status: "FAIL" as const, error: { code: error.code, message: error.message } };
  }
  return {
    status: "FAIL" as const,
    error: { code: "VALIDATION_FAILED", message: "Legacy-copy validation failed safely; no source path or record content was emitted." }
  };
}
