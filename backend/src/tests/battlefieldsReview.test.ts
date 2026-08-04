import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import { migrateBattlefieldsFoundation } from "../db/battlefieldsMigration";
import { migrateBattlefieldsCommandSafety } from "../db/battlefieldsCommandSafetyMigration";
import { createBattlefieldsCommands } from "../services/battlefields.commands";
import { createBattlefieldsReviewService } from "../services/battlefieldsReview.service";

const actor = {
  type: "local_user" as const,
  id: "local_operator",
  label: "Local operator",
  sourceSurface: "battlefields_operator" as const,
  commandSource: "mapping_review" as const,
  correlationId: "phase51e-review-test"
};

test("operator summary and BattleField list are live typed projections", () => {
  const database = migratedFixture();
  const review = createBattlefieldsReviewService(database);
  const summary = review.getSummary();
  const list = review.listBattlefields({ limit: 20 });

  assert.equal(summary.battlefields.total, 1);
  assert.equal(summary.mappingIssues.open > 0, true);
  assert.equal(summary.disabledCapabilities.includes("stage_commands"), true);
  assert.equal(list.page.total, 1);
  assert.equal(list.items[0].leadLabel, "One");
  assert.equal(list.items[0].companyLabel, "Alpha");
  assert.equal(list.items[0].opportunityLabel, "Alpha Scope");
  assert.equal(typeof list.items[0].openMappingIssueCount, "number");
  assertPresentationSafe({ summary, list });
  assert.equal((database.pragma("foreign_key_check") as unknown[]).length, 0);
  database.close();
});

test("Mapping Issue presentation labels candidates and hides storage JSON", () => {
  const database = migratedFixture();
  const review = createBattlefieldsReviewService(database);
  const result = review.listMappingIssues({ status: "open", limit: 100 });
  const issue = result.items.find((item: any) => item.entityType === "lead" && item.entityId === 2) as any;

  assert(issue);
  assert.equal(issue.entityLabel, "Two");
  assert.equal(issue.candidateCount, 2);
  assert.equal(issue.candidates.every((candidate: any) => candidate.leadLabel && candidate.companyLabel && candidate.opportunityLabel), true);
  assert.equal(issue.candidates.every((candidate: any) => candidate.valid), true);
  assert.equal(issue.canResolve, true);
  assert.equal(issue.expectedStatus, issue.status);
  assert.match(issue.candidateSetHash, /^[a-f0-9]{64}$/);
  assertPresentationSafe(issue);
  database.close();
});

test("activation, Action Request, Attempt, and audit inspectors remain typed and attributable", () => {
  const database = migratedFixture();
  const commands = createBattlefieldsCommands(database);
  commands.changeActivation({ capability: "stage_commands", enabled: true, expectedEnabled: false,
    expectedVersion: 0, idempotencyKey: "phase51e-enable-stage", confirmed: true, actor,
    reason: "Enable a disposable local Stage command test." });
  const request = commands.createStageActionRequest(1, { proposedStage: "Sent",
    reason: "Explicit synthetic Stage review.", idempotencyKey: "phase51e-stage-request", actor }).actionRequest!;
  commands.confirmActionRequest(request.id, { actor });

  const review = createBattlefieldsReviewService(database);
  const activation = review.getActivationPresentation();
  const requests = review.listActionRequests({ battlefieldId: 1, limit: 20 });
  const audit = review.listRecentAudit();
  const stage = activation.find((item) => item.capability === "stage_commands")!;

  assert.equal(stage.enabled, true);
  assert.equal(stage.actor.source, "mapping_review");
  assert.equal(requests.items[0].payloadSummary, "Stage: Outreach Drafted → Sent");
  assert.equal(requests.items[0].attempts.length, 1);
  assert.equal(requests.items[0].attempts[0].status, "completed");
  assert.equal(audit[0].commandType, "activation_change");
  assert.equal((database.prepare("SELECT stage FROM opportunities WHERE id=1").get() as any).stage, "discovery");
  assertPresentationSafe({ activation, requests, audit });
  assert.equal((database.pragma("foreign_key_check") as unknown[]).length, 0);
  database.close();
});

function assertPresentationSafe(value: unknown) {
  const serialized = JSON.stringify(value);
  for (const forbidden of ["candidate_identities_json", "source_references_json", "selected_resolution_json",
    "audit_metadata_json", "proposed_payload_json", "approved_payload_json", "actor_json",
    "expected_state_json", "providerPayload", "apiKey", "token", "[object Object]"]) {
    assert.equal(serialized.includes(forbidden), false, `presentation exposed ${forbidden}`);
  }
}

function migratedFixture() {
  const database = fixture();
  migrateBattlefieldsFoundation(database);
  migrateBattlefieldsCommandSafety(database);
  return database;
}

function fixture() {
  const database = new Database(":memory:");
  database.pragma("foreign_keys = ON");
  database.exec(`
    CREATE TABLE schema_migrations (id TEXT PRIMARY KEY, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE leads (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL DEFAULT '', job_title TEXT DEFAULT '',
      phone TEXT DEFAULT '', email TEXT DEFAULT '', linkedin_url TEXT DEFAULT '', platform TEXT DEFAULT '', msg TEXT DEFAULT '',
      status TEXT DEFAULT 'active', primary_company_id INTEGER, created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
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
    INSERT INTO communication_events (id,lead_id,company_id,type,channel,direction,status,body,summary,source,is_current_draft,created_at)
      VALUES (1,1,1,'outreach_draft','email','outbound','draft','Draft','Review draft','fixture',1,'2026-08-01T09:00:00.000Z'),
             (2,2,1,'outreach_sent','email','outbound','sent','Sent','Outreach sent','fixture',0,'2026-08-01T10:00:00.000Z');
    INSERT INTO meetings (id,lead_id,company_id,title,starts_at) VALUES
      (1,1,1,'Mapped Meeting','2026-08-10T10:00:00.000Z'),(2,2,1,'Ambiguous Meeting','2026-08-11T10:00:00.000Z');
    INSERT INTO meeting_source_events (meeting_id,communication_event_id) VALUES (1,1),(2,2);
    INSERT INTO sales_artifacts (id,lead_id,company_id,meeting_id,source_event_id,artifact_type,title)
      VALUES (1,1,1,1,1,'proposal','Mapped Proposal'),(2,2,1,2,2,'proposal','Ambiguous Proposal');
  `);
  return database;
}
