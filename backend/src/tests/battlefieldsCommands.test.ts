import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import { migrateBattlefieldsFoundation } from "../db/battlefieldsMigration";
import { BATTLEFIELDS_COMMAND_SAFETY_MIGRATION_ID,
  migrateBattlefieldsCommandSafety } from "../db/battlefieldsCommandSafetyMigration";
import { createBattlefieldsCommandSafetyStore,
  BattleFieldCommandSafetyError } from "../db/repositories/battlefieldsCommandSafety.store";
import { createBattlefieldsCommands } from "../services/battlefields.commands";

const actor = {
  type: "local_user" as const,
  id: "phase51d_test_user",
  label: "Phase 51D Test User",
  sourceSurface: "test" as const,
  commandSource: "test" as const,
  correlationId: "phase51d-test"
};

test("activation defaults keep reads available and controlled writes independently disabled", () => {
  const database = fixture();
  migrateBattlefieldsFoundation(database);
  const first = migrateBattlefieldsCommandSafety(database);
  const second = migrateBattlefieldsCommandSafety(database);
  const commands = createBattlefieldsCommands(database);
  const state = commands.getActivationState();

  assert.deepEqual(second, first);
  assert.equal(row(database, "SELECT COUNT(*) AS count FROM schema_migrations WHERE id=?",
    BATTLEFIELDS_COMMAND_SAFETY_MIGRATION_ID).count, 1);
  assert.equal(state.reads.enabled, true);
  assert.equal(state.stage_commands.enabled, false);
  assert.equal(state.mapping_resolution.enabled, false);
  assert.equal(state.compatibility_adapters.enabled, false);
  assert.equal(state.external_executors.enabled, false);
  assert(commands.store.list().length > 0, "reads remain available while writes are disabled");
  assertSafetyError(() => commands.createStageActionRequest(1, { proposedStage: "Sent", reason: "test",
    idempotencyKey: "disabled-stage-command", actor }), "BATTLEFIELD_COMMAND_DISABLED");

  const enabled = commands.changeActivation({ capability: "stage_commands", enabled: true,
    expectedEnabled: false, expectedVersion: 0, idempotencyKey: "activate-stage-51d",
    confirmed: true, actor, reason: "Enable only local Stage commands for the test." });
  assert.equal(enabled.activation.enabled, true);
  assert.equal(commands.getActivationState().mapping_resolution.enabled, false);
  assertSafetyError(() => commands.changeActivation({ capability: "external_executors", enabled: true,
    expectedEnabled: false, expectedVersion: 0, idempotencyKey: "activate-external-51d",
    confirmed: true, actor, reason: "Must remain disabled." }), "EXTERNAL_EXECUTORS_DISABLED");
  assertSafetyError(() => commands.changeActivation({ capability: "mapping_resolution", enabled: true,
    expectedEnabled: false, expectedVersion: 0, idempotencyKey: "unconfirmed-activation",
    confirmed: false as any, actor, reason: "Missing confirmation." } as any), "CONFIRMATION_REQUIRED");
  assert.equal(row(database, "SELECT COUNT(*) AS count FROM battlefield_command_audit").count, 1);
  assert.equal((database.pragma("foreign_key_check") as unknown[]).length, 0);
  database.close();
});

test("exact Mapping resolution is atomic, attributable, replay-protected, and preserves issue evidence", () => {
  const database = migratedFixture();
  activate(database, "mapping_resolution", "activate-mapping-resolution");
  activate(database, "compatibility_adapters", "activate-compatibility-adapters");
  const commands = createBattlefieldsCommands(database);
  const issue = mappingIssue(database, "communication_event", 2);
  const candidatesBefore = issue.candidateIdentities;
  const reasonBefore = issue.ambiguityReason;
  const opportunityStage = row(database, "SELECT stage FROM opportunities WHERE id=2").stage;
  const input = {
    identity: { leadId: 2, companyId: 1, opportunityId: 2 },
    expectedStatus: issue.status,
    expectedUpdatedAt: issue.updatedAt,
    expectedCandidateSetHash: issue.candidateSetHash,
    idempotencyKey: "resolve-event-two-exact",
    actor,
    confirmation: { confirmed: true as const, method: "strong_local_confirmation" as const },
    reason: "User selected the exact Opportunity after review.",
    reevaluateCandidates: true
  };
  const resolved = commands.resolveMappingIssue(issue.id, input);
  assert.equal(resolved.issue?.status, "resolved");
  assert.equal(resolved.issue?.ambiguityReason, reasonBefore);
  assert.deepEqual(resolved.issue?.candidateIdentities, candidatesBefore);
  assert.equal(row(database, "SELECT battlefield_id AS id FROM communication_events WHERE id=2").id,
    resolved.battlefield.id);
  const request = commands.store.getActionRequest(resolved.actionRequestId)!;
  assert.equal(request.confirmationLevel, "strong");
  assert.equal(request.status, "completed");
  assert.equal(commands.listActionRequestAttempts(request.id).length, 1);
  assert.equal(commands.listActionRequestAttempts(request.id)[0].status, "completed");
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM communication_events
    WHERE action_request_id=? AND type='mapping_resolution_proposed'`, request.id).count, 1);
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM communication_events
    WHERE action_request_id=? AND type='mapping_resolution_completed'`, request.id).count, 1);

  const replay = commands.resolveMappingIssue(issue.id, input);
  assert.equal(replay.replayed, true);
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM communication_events
    WHERE action_request_id=? AND type='mapping_resolution_completed'`, request.id).count, 1);
  assertSafetyError(() => commands.resolveMappingIssue(issue.id, { ...input,
    reason: "Different payload using the same key." }), "IDEMPOTENCY_KEY_CONFLICT");
  const resolvedIssue = commands.store.getMappingIssue(issue.id) as any;
  assertSafetyError(() => commands.reopenMappingIssue(issue.id, {
    expectedStatus: resolvedIssue.status, expectedUpdatedAt: resolvedIssue.updatedAt,
    idempotencyKey: "reopen-resolved-conflict", actor, reason: "Would require remapping."
  }), "RESOLVED_MAPPING_REOPEN_CONFLICT");
  assert.equal(row(database, "SELECT stage FROM opportunities WHERE id=2").stage, opportunityStage);
  assert.equal((database.pragma("foreign_key_check") as unknown[]).length, 0);
  database.close();
});

test("Mapping resolution rejects stale state, unreviewed candidates, relationship mismatch, and conflicting assignment", () => {
  const database = migratedFixture();
  activate(database, "mapping_resolution", "activate-mapping-validation");
  activate(database, "compatibility_adapters", "activate-adapter-validation");
  const commands = createBattlefieldsCommands(database);
  const issue = mappingIssue(database, "communication_event", 2);
  const base = {
    expectedStatus: issue.status,
    expectedUpdatedAt: issue.updatedAt,
    expectedCandidateSetHash: issue.candidateSetHash,
    actor,
    confirmation: { confirmed: true as const, method: "strong_local_confirmation" as const },
    reason: "Synthetic review"
  };

  assertSafetyError(() => commands.resolveMappingIssue(issue.id, { ...base, battlefieldId: 1,
    idempotencyKey: "invalid-scope-target" }), "MAPPING_TARGET_SCOPE_MISMATCH");
  assertSafetyError(() => commands.resolveMappingIssue(issue.id, { ...base,
    identity: { leadId: 2, companyId: 2, opportunityId: 2 },
    idempotencyKey: "invalid-company-target", reevaluateCandidates: true }),
  "MAPPING_TARGET_RELATIONSHIP_INVALID");
  assertSafetyError(() => commands.resolveMappingIssue(issue.id, { ...base,
    identity: { leadId: 2, companyId: 1, opportunityId: 2 },
    idempotencyKey: "candidate-review-required" }), "MAPPING_TARGET_NOT_REVIEWED_CANDIDATE");
  assertSafetyError(() => commands.resolveMappingIssue(issue.id, { ...base, expectedStatus: "ignored" as const,
    identity: { leadId: 2, companyId: 1, opportunityId: 2 },
    idempotencyKey: "stale-status-target", reevaluateCandidates: true }), "STALE_MAPPING_ISSUE");

  database.prepare("UPDATE communication_events SET battlefield_id=1 WHERE id=2").run();
  assertSafetyError(() => commands.resolveMappingIssue(issue.id, { ...base,
    identity: { leadId: 2, companyId: 1, opportunityId: 2 },
    idempotencyKey: "conflicting-existing-map", reevaluateCandidates: true }), "ENTITY_ALREADY_MAPPED");
  assert.equal(mappingIssue(database, "communication_event", 2).status, "open");
  database.close();
});

test("an entity already mapped to the same exact BattleField resolves without reassignment", () => {
  const database = migratedFixture();
  activate(database, "mapping_resolution", "activate-same-mapping");
  activate(database, "compatibility_adapters", "activate-same-adapter");
  const commands = createBattlefieldsCommands(database);
  const battlefield = commands.store.getById(1)!;
  database.prepare(`INSERT INTO battlefield_mapping_issues (
    mapping_key, entity_type, entity_id, ambiguity_reason, candidate_identities_json,
    source_references_json, audit_metadata_json
  ) VALUES ('same-event-review','communication_event',1,'manual_review_required',?,'[]','{}')`)
    .run(JSON.stringify([{ leadId: battlefield.leadId, companyId: battlefield.companyId,
      opportunityId: battlefield.opportunityId }]));
  const issue = mappingIssue(database, "communication_event", 1);
  const result = commands.resolveMappingIssue(issue.id, {
    battlefieldId: battlefield.id, expectedStatus: "open", expectedUpdatedAt: issue.updatedAt,
    expectedCandidateSetHash: issue.candidateSetHash, idempotencyKey: "resolve-existing-same-map",
    actor, confirmation: { confirmed: true, method: "strong_local_confirmation" },
    reason: "Confirm the already stored exact association."
  });
  assert.equal(result.issue?.status, "resolved");
  assert.equal(row(database, "SELECT battlefield_id AS id FROM communication_events WHERE id=1").id, battlefield.id);
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM communication_events
    WHERE action_request_id=? AND type='mapping_resolution_completed'`, result.actionRequestId).count, 1);
  database.close();
});

test("ignore, defer, and reopen are explicit, idempotent, history-preserving, and never attach entities", () => {
  const database = migratedFixture();
  activate(database, "mapping_resolution", "activate-mapping-dispositions");
  const commands = createBattlefieldsCommands(database);
  const meetingIssue = mappingIssue(database, "meeting", 2);
  const initialStage = commands.store.getById(1)?.lifecycleStage;
  const ignoreInput = disposition(meetingIssue, "ignore-meeting-issue", "Not actionable now.");
  const ignored = commands.ignoreMappingIssue(meetingIssue.id, ignoreInput);
  assert.equal(ignored.issue?.status, "ignored");
  assert.equal(commands.ignoreMappingIssue(meetingIssue.id, ignoreInput).replayed, true);
  assert.equal(row(database, "SELECT battlefield_id AS id FROM meetings WHERE id=2").id, null);

  const artifactIssue = mappingIssue(database, "sales_artifact", 2);
  const candidates = artifactIssue.candidateIdentities;
  const deferred = commands.deferMappingIssue(artifactIssue.id,
    disposition(artifactIssue, "defer-artifact-issue", "Wait for Opportunity confirmation."));
  assert.equal(deferred.issue?.status, "deferred");
  const reopened = commands.reopenMappingIssue(artifactIssue.id,
    disposition(deferred.issue, "reopen-artifact-issue", "Review can resume."));
  assert.equal(reopened.issue?.status, "open");
  assert.deepEqual(reopened.issue?.candidateIdentities, candidates);
  assert.equal(row(database, "SELECT battlefield_id AS id FROM sales_artifacts WHERE id=2").id, null);
  assert.equal(commands.store.getById(1)?.lifecycleStage, initialStage);
  assert.equal(row(database, `SELECT COUNT(*) AS count FROM communication_events
    WHERE type IN ('mapping_issue_ignored','mapping_issue_deferred','mapping_issue_reopened')`).count, 3);
  database.close();
});

test("Stage retries create immutable attempts and terminal or expired requests cannot execute", () => {
  const database = migratedFixture();
  activate(database, "stage_commands", "activate-stage-attempts");
  const commands = createBattlefieldsCommands(database);
  const request = commands.createStageActionRequest(1, { proposedStage: "Sent", reason: "Explicit test Stage",
    idempotencyKey: "stage-attempt-history", actor }).actionRequest!;
  database.exec(`CREATE TRIGGER fail_stage_update BEFORE UPDATE OF lifecycle_stage ON battlefields
    BEGIN SELECT RAISE(ABORT, 'synthetic stage failure'); END;`);
  assert.throws(() => commands.confirmActionRequest(request.id, { actor }),
    (error: unknown) => error instanceof Error && (error as any).code === "LOCAL_EXECUTION_FAILED");
  assert.equal(commands.store.getActionRequest(request.id)?.status, "failed");
  assert.equal(commands.listActionRequestAttempts(request.id)[0].status, "failed");
  database.exec("DROP TRIGGER fail_stage_update");
  const retry = commands.retryActionRequest(request.id, { actor });
  assert.equal(retry.battlefield?.lifecycleStage, "Sent");
  assert.deepEqual(commands.listActionRequestAttempts(request.id).map((item: any) => item.status), ["failed", "completed"]);
  assert.throws(() => commands.retryActionRequest(request.id, { actor }),
    (error: unknown) => error instanceof Error && (error as any).code === "ACTION_REQUEST_STATE_CONFLICT");

  const expired = commands.createStageActionRequest(1, { proposedStage: "Lost", reason: "Expired request",
    idempotencyKey: "expired-stage-request", actor, expiresAt: "2020-01-01T00:00:00.000Z" }).actionRequest!;
  assert.throws(() => commands.confirmActionRequest(expired.id, { actor }),
    (error: unknown) => error instanceof Error && (error as any).code === "ACTION_REQUEST_EXPIRED");
  assert.equal(commands.store.getActionRequest(expired.id)?.status, "proposed");
  for (const [confirmationLevel, idempotencyKey] of [["none", "none-level-request"],
    ["external_mutation", "external-level-request"]] as const) {
    const inserted = database.prepare(`INSERT INTO action_requests (
      battlefield_id, action_category, request_type, target_entity_type, target_entity_id,
      confirmation_level, proposed_payload_json, status, created_by, idempotency_key
    ) VALUES (1,'lifecycle','stage_change','battlefield',1,?,?,'proposed','test',?)`)
      .run(confirmationLevel, JSON.stringify({ currentStage: "Sent", stage: "Lost" }), idempotencyKey);
    assert.throws(() => commands.confirmActionRequest(Number(inserted.lastInsertRowid), { actor }),
      (error: unknown) => error instanceof Error && (error as any).code === "CONFIRMATION_LEVEL_NOT_EXECUTABLE");
  }
  assert.throws(() => commands.createStageActionRequest(1, { proposedStage: "Lost", reason: "Invalid actor",
    idempotencyKey: "invalid-actor-request", actor: { ...actor, id: "invalid actor id" } as any }),
    (error: unknown) => error instanceof Error && (error as any).code === "INVALID_ACTOR");
  assert.equal((database.pragma("foreign_key_check") as unknown[]).length, 0);
  database.close();
});

function migratedFixture() {
  const database = fixture();
  migrateBattlefieldsFoundation(database);
  migrateBattlefieldsCommandSafety(database);
  return database;
}

function activate(database: Database.Database, capability: "stage_commands" | "mapping_resolution" | "compatibility_adapters",
  idempotencyKey: string) {
  createBattlefieldsCommandSafetyStore(database).changeActivation({ capability, enabled: true,
    expectedEnabled: false, expectedVersion: 0, idempotencyKey, confirmed: true, actor,
    reason: "Explicit synthetic test activation." });
}

function mappingIssue(database: Database.Database, entityType: string, entityId: number): any {
  const issue = createBattlefieldsCommands(database).store.listMappingIssues()
    .find((item: any) => item.entityType === entityType && item.entityId === entityId);
  assert(issue, `missing ${entityType} Mapping Issue`);
  return issue;
}

function disposition(issue: any, idempotencyKey: string, reason: string) {
  return { expectedStatus: issue.status, expectedUpdatedAt: issue.updatedAt,
    idempotencyKey, actor, reason };
}

function assertSafetyError(operation: () => unknown, code: string) {
  assert.throws(operation, (error: unknown) =>
    (error instanceof BattleFieldCommandSafetyError || error instanceof Error) && (error as any).code === code);
}

function row(database: Database.Database, sql: string, ...params: unknown[]): any {
  return database.prepare(sql).get(...params) as any;
}

function fixture() {
  const database = new Database(":memory:");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE leads (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', phone TEXT DEFAULT '',
      email TEXT DEFAULT '', linkedin_url TEXT DEFAULT '', platform TEXT DEFAULT '', msg TEXT DEFAULT '',
      primary_company_id INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE companies (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL,
      normalized_name TEXT NOT NULL UNIQUE, website TEXT DEFAULT '', domain TEXT DEFAULT '', linkedin_url TEXT DEFAULT '',
      country TEXT DEFAULT '', city TEXT DEFAULT '', industry TEXT DEFAULT '', status TEXT DEFAULT 'active');
    CREATE TABLE opportunities (id INTEGER PRIMARY KEY AUTOINCREMENT,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, title TEXT NOT NULL, description TEXT DEFAULT '',
      stage TEXT NOT NULL DEFAULT 'discovery', status TEXT NOT NULL DEFAULT 'open', estimated_value REAL,
      currency TEXT DEFAULT '', confidence TEXT DEFAULT '');
    CREATE TABLE opportunity_leads (opportunity_id INTEGER NOT NULL REFERENCES opportunities(id) ON DELETE CASCADE,
      lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE, relationship_role TEXT DEFAULT '',
      is_primary INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(opportunity_id,lead_id));
    CREATE TABLE p3_analysis (lead_id INTEGER PRIMARY KEY, snapshot TEXT DEFAULT '', card TEXT DEFAULT '');
    CREATE TABLE b3_analysis (lead_id INTEGER PRIMARY KEY, snapshot TEXT DEFAULT '', card TEXT DEFAULT '');
    CREATE TABLE b3_profiles (id INTEGER PRIMARY KEY, company_id INTEGER, snapshot TEXT DEFAULT '', card TEXT DEFAULT '');
    CREATE TABLE inofit_offers (id INTEGER PRIMARY KEY, scope_type TEXT, lead_id INTEGER, company_id INTEGER,
      offer TEXT DEFAULT '', updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE communication_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, type TEXT NOT NULL, channel TEXT NOT NULL DEFAULT '',
      direction TEXT NOT NULL DEFAULT 'internal', status TEXT NOT NULL DEFAULT 'recorded', subject TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual',
      metadata_json TEXT NOT NULL DEFAULT '{}', sent_at TEXT DEFAULT '', reply_to_event_id INTEGER,
      replaced_event_id INTEGER, is_current_draft INTEGER NOT NULL DEFAULT 0, requires_response INTEGER NOT NULL DEFAULT 0,
      next_action TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE meetings (id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL, company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
      title TEXT NOT NULL, starts_at TEXT NOT NULL, status TEXT DEFAULT 'scheduled', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE meeting_source_events (id INTEGER PRIMARY KEY AUTOINCREMENT,
      meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
      communication_event_id INTEGER NOT NULL REFERENCES communication_events(id) ON DELETE CASCADE,
      relationship_type TEXT NOT NULL DEFAULT 'source', UNIQUE(meeting_id,communication_event_id,relationship_type));
    CREATE TABLE content_quality_checks (id INTEGER PRIMARY KEY AUTOINCREMENT, content_type TEXT NOT NULL,
      entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL, related_content_id INTEGER, content_hash TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('passed','warning','blocked','not_checked')), checked_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE sales_artifacts (id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL, company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
      meeting_id INTEGER REFERENCES meetings(id) ON DELETE SET NULL,
      source_event_id INTEGER REFERENCES communication_events(id) ON DELETE SET NULL,
      artifact_type TEXT NOT NULL DEFAULT '', title TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'requested',
      language TEXT NOT NULL DEFAULT 'English', tone TEXT NOT NULL DEFAULT 'executive', template_style TEXT NOT NULL DEFAULT 'minimal',
      brand_asset_id INTEGER, objective TEXT NOT NULL DEFAULT '', recommended_angle TEXT NOT NULL DEFAULT '',
      outline_json TEXT NOT NULL DEFAULT '[]', content_json TEXT NOT NULL DEFAULT '{}', markdown_content TEXT NOT NULL DEFAULT '',
      export_format TEXT DEFAULT '', file_path TEXT DEFAULT '', external_url TEXT DEFAULT '', metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE artifact_versions (id INTEGER PRIMARY KEY AUTOINCREMENT,
      artifact_id INTEGER NOT NULL REFERENCES sales_artifacts(id) ON DELETE CASCADE, version_number INTEGER NOT NULL,
      content_json TEXT NOT NULL DEFAULT '{}', markdown_content TEXT NOT NULL DEFAULT '', change_note TEXT DEFAULT '',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP, UNIQUE(artifact_id,version_number));
    CREATE TABLE artifact_exports (id INTEGER PRIMARY KEY AUTOINCREMENT,
      artifact_id INTEGER NOT NULL REFERENCES sales_artifacts(id) ON DELETE CASCADE, export_type TEXT NOT NULL DEFAULT '',
      file_path TEXT DEFAULT '', external_url TEXT DEFAULT '', metadata_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP);

    INSERT INTO companies (id,name,normalized_name) VALUES (1,'Alpha','alpha'),(2,'Beta','beta');
    INSERT INTO leads (id,name,primary_company_id) VALUES (1,'One',1),(2,'Two',1);
    INSERT INTO opportunities (id,company_id,title,stage) VALUES
      (1,1,'Alpha Scope','discovery'),(2,1,'Alpha A','discovery'),(3,1,'Alpha B','discovery');
    INSERT INTO opportunity_leads (opportunity_id,lead_id) VALUES (1,1),(2,2),(3,2);
    INSERT INTO communication_events (id,lead_id,company_id,type,channel,direction,status,body,source,is_current_draft,created_at)
      VALUES (1,1,1,'outreach_draft','email','outbound','draft','Draft','fixture',1,'2026-08-01T09:00:00.000Z'),
             (2,2,1,'outreach_sent','email','outbound','sent','Sent','fixture',0,'2026-08-01T10:00:00.000Z');
    INSERT INTO meetings (id,lead_id,company_id,title,starts_at) VALUES
      (1,1,1,'Mapped','2026-08-10T10:00:00.000Z'),(2,2,1,'Ambiguous','2026-08-11T10:00:00.000Z');
    INSERT INTO meeting_source_events (meeting_id,communication_event_id) VALUES (1,1),(2,2);
    INSERT INTO sales_artifacts (id,lead_id,company_id,meeting_id,source_event_id,artifact_type,title)
      VALUES (1,1,1,1,1,'proposal','Mapped'),(2,2,1,2,2,'proposal','Ambiguous');
  `);
  return database;
}
