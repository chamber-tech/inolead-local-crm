import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import { migrateBattlefieldsFoundation } from "../db/battlefieldsMigration";
import { migrateBattlefieldsCommandSafety } from "../db/battlefieldsCommandSafetyMigration";
import { BattleFieldWorkspaceError, createBattleFieldWorkspaceService } from "../services/battlefieldWorkspace.service";

test("workspace projects one exact identity and chronological Communication Event Timeline", () => {
  const database = fixture();
  const service = createBattleFieldWorkspaceService(database);
  const workspace = service.getWorkspace(1, { limit: 2 });

  assert.deepEqual([workspace.battlefield.lead.id, workspace.battlefield.company.id, workspace.battlefield.opportunity.id], [1, 1, 1]);
  assert.deepEqual(workspace.timeline.items.map((item) => item.id), [1, 2]);
  assert.equal(workspace.timeline.items[0].category, "outreach");
  assert.equal(workspace.timeline.items[1].category, "reply");
  assert.equal(workspace.timeline.page.hasMore, true);
  assert.equal(workspace.battlefield.stageSuggestion?.reviewOnly, true);
  assert.equal((database.prepare("SELECT stage FROM opportunities WHERE id=1").get() as any).stage, "discovery");
  assertPresentationSafe(workspace);
  database.close();
});

test("Timeline pagination and filters remain deterministic and read-only", () => {
  const database = fixture();
  const service = createBattleFieldWorkspaceService(database);
  const secondPage = service.getTimeline(1, { limit: 2, offset: 2 });
  const meetings = service.getTimeline(1, { category: "meeting", limit: 20 });

  assert.deepEqual(secondPage.items.map((item) => item.id), [3, 4]);
  assert.deepEqual(meetings.items.map((item) => item.id), [3]);
  assert.equal(meetings.items[0].relatedMeeting?.id, 1);
  assert.equal((database.prepare("SELECT COUNT(*) AS count FROM communication_events").get() as any).count, 6);
  database.close();
});

test("Meeting, Artifact, Content Quality, Action Request, and Mapping context use existing authorities", () => {
  const database = fixture();
  database.prepare("UPDATE content_quality_checks SET status='blocked' WHERE id=1").run();
  database.prepare("UPDATE sales_artifacts SET quality_status_cache='blocked',latest_quality_check_id=1 WHERE id=1").run();
  const service = createBattleFieldWorkspaceService(database);
  const workspace = service.getWorkspace(1);

  assert.equal(workspace.meetings[0].sourceEventId, 3);
  assert.equal(workspace.artifacts[0].currentVersion, 1);
  assert.equal(workspace.artifacts[0].qualityStatus, "blocked");
  assert.equal(workspace.actionRequests[0].requestType, "stage_change");
  assert.equal(workspace.mappingIssues.some((item) => item.status === "open"), true);
  assert.equal(workspace.workItems[0].kind, "blocked_quality");
  assertPresentationSafe(workspace);
  database.close();
});

test("invalid stored identity is rejected without guessing or repair", () => {
  const database = fixture();
  database.exec("PRAGMA foreign_keys=OFF; DELETE FROM opportunity_leads WHERE opportunity_id=1 AND lead_id=1; PRAGMA foreign_keys=ON;");
  const service = createBattleFieldWorkspaceService(database);
  assert.throws(() => service.getWorkspace(1), (error: unknown) =>
    error instanceof BattleFieldWorkspaceError && error.status === 409 && error.code === "BATTLEFIELD_IDENTITY_INVALID");
  assert.equal((database.prepare("SELECT COUNT(*) AS count FROM battlefields").get() as any).count, 1);
  database.close();
});

test("secondary context failure does not hide valid identity or Timeline", () => {
  const database = fixture();
  database.exec("ALTER TABLE sales_artifacts RENAME TO unavailable_sales_artifacts");
  const service = createBattleFieldWorkspaceService(database);
  const workspace = service.getWorkspace(1);
  assert.equal(workspace.battlefield.id, 1);
  assert.equal(workspace.timeline.items.length > 0, true);
  assert.equal(workspace.artifacts.length, 0);
  assert.equal(workspace.availability.artifacts, "unavailable");
  assertPresentationSafe(workspace);
  database.close();
});

test("history uses exact identities, pinned-first activity ordering, bounded deterministic search, and stored needs-action signals", () => {
  const database = fixture();
  database.exec(`
    INSERT INTO leads (id,name,primary_company_id) VALUES (2,'Second Synthetic Lead',1);
    INSERT INTO opportunities (id,company_id,title,stage) VALUES (2,1,'Second Opportunity','discovery');
    INSERT INTO opportunity_leads (opportunity_id,lead_id) VALUES (2,2);
  `);
  const service = createBattleFieldWorkspaceService(database);
  const created = database.prepare(`INSERT INTO battlefields
    (lead_id,company_id,opportunity_id,lifecycle_stage,language,pinned,initial_stage_seed_source,initial_stage_seed_reason,initial_stage_evidence_json)
    VALUES (2,1,2,'Ready for Outreach','English',1,'explicit_creation','Synthetic history fixture','[]')`).run();
  const secondId = Number(created.lastInsertRowid);
  database.prepare(`INSERT INTO communication_events
    (lead_id,company_id,battlefield_id,type,channel,direction,status,summary,source,created_at)
    VALUES (2,1,?,'outreach_draft','linkedin','outbound','draft','Second draft','manual','2026-07-01T10:00:00.000Z')`).run(secondId);
  const before = Number((database.prepare("SELECT COUNT(*) AS count FROM communication_events").get() as any).count);

  const all = service.getHistory({ limit: 1 });
  const searched = service.getHistory({ search: "synthetic opportunity", limit: 20 });

  assert.equal(all.items.length, 1);
  assert.equal(all.items[0].battlefieldId, secondId);
  assert.deepEqual([all.items[0].leadId, all.items[0].companyId, all.items[0].opportunityId], [2, 1, 2]);
  assert.equal(all.page.hasMore, true);
  assert.deepEqual(searched.items.map((item) => item.battlefieldId), [1]);
  assert.equal(searched.items[0].needsAction, true);
  assert.equal(Number((database.prepare("SELECT COUNT(*) AS count FROM communication_events").get() as any).count), before);
  database.close();
});

function assertPresentationSafe(value: unknown) {
  const serialized = JSON.stringify(value);
  for (const forbidden of ["metadata_json", "actor_json", "payload_json", "candidate_identities_json",
    "providerPayload", "apiKey", "token", "[object Object]"]) {
    assert.equal(serialized.includes(forbidden), false, `workspace exposed ${forbidden}`);
  }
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
      offer TEXT DEFAULT '', status TEXT DEFAULT 'active', updated_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE communication_events (
      id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, type TEXT NOT NULL, channel TEXT NOT NULL DEFAULT '',
      direction TEXT NOT NULL DEFAULT 'internal', status TEXT NOT NULL DEFAULT 'recorded', subject TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL DEFAULT '', summary TEXT NOT NULL DEFAULT '', source TEXT NOT NULL DEFAULT 'manual',
      metadata_json TEXT NOT NULL DEFAULT '{}', sent_at TEXT DEFAULT '', reply_to_event_id INTEGER,
      replaced_event_id INTEGER, is_current_draft INTEGER NOT NULL DEFAULT 0, requires_response INTEGER NOT NULL DEFAULT 0,
      next_action TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE meetings (id INTEGER PRIMARY KEY AUTOINCREMENT, lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL,
      company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL, title TEXT NOT NULL, starts_at TEXT NOT NULL,
      status TEXT DEFAULT 'scheduled', held_at TEXT DEFAULT '', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE meeting_source_events (id INTEGER PRIMARY KEY AUTOINCREMENT,
      meeting_id INTEGER NOT NULL REFERENCES meetings(id) ON DELETE CASCADE,
      communication_event_id INTEGER NOT NULL REFERENCES communication_events(id) ON DELETE CASCADE,
      relationship_type TEXT NOT NULL DEFAULT 'source', UNIQUE(meeting_id,communication_event_id,relationship_type));
    CREATE TABLE meeting_brief_reviews (id INTEGER PRIMARY KEY, meeting_id INTEGER, status TEXT DEFAULT 'reviewed');
    CREATE TABLE meeting_summaries (id INTEGER PRIMARY KEY, meeting_id INTEGER, status TEXT DEFAULT 'draft', created_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE content_quality_checks (id INTEGER PRIMARY KEY AUTOINCREMENT, content_type TEXT NOT NULL,
      entity_type TEXT NOT NULL, entity_id INTEGER NOT NULL, related_content_id INTEGER, content_hash TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('passed','warning','blocked','not_checked')), checked_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE sales_artifacts (id INTEGER PRIMARY KEY AUTOINCREMENT,
      lead_id INTEGER REFERENCES leads(id) ON DELETE SET NULL, company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,
      meeting_id INTEGER REFERENCES meetings(id) ON DELETE SET NULL, source_event_id INTEGER REFERENCES communication_events(id) ON DELETE SET NULL,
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
      file_path TEXT DEFAULT '', external_url TEXT DEFAULT '', metadata_json TEXT NOT NULL DEFAULT '{}', created_at TEXT DEFAULT CURRENT_TIMESTAMP);

    INSERT INTO companies (id,name,normalized_name) VALUES (1,'Synthetic Company','synthetic-company');
    INSERT INTO leads (id,name,primary_company_id,email) VALUES (1,'Synthetic Lead',1,'synthetic@example.test');
    INSERT INTO opportunities (id,company_id,title,stage) VALUES (1,1,'Synthetic Opportunity','discovery');
    INSERT INTO opportunity_leads (opportunity_id,lead_id) VALUES (1,1);
    INSERT INTO communication_events (id,lead_id,company_id,type,channel,direction,status,subject,body,summary,source,sent_at,created_at) VALUES
      (1,1,1,'outreach_draft','email','outbound','draft','Initial outreach','Persisted draft','Draft ready','manual','','2026-08-01T09:00:00.000Z'),
      (2,1,1,'reply_received','email','inbound','received','Reply','Persisted reply','Reply received','gmail','2026-08-01T10:00:00.000Z','2026-08-01T10:00:00.000Z'),
      (3,1,1,'meeting_scheduled','calendar','internal','scheduled','Meeting','Meeting recorded','Meeting scheduled','manual','','2026-08-01T11:00:00.000Z'),
      (4,1,1,'proposal_handoff','internal','internal','recorded','Proposal','Proposal handoff','Artifact ready','manual','','2026-08-01T12:00:00.000Z'),
      (5,1,1,'mapping_review','internal','internal','recorded','Mapping','Mapping review','Review identity','migration','','2026-08-01T13:00:00.000Z');
    INSERT INTO meetings (id,lead_id,company_id,title,starts_at,status) VALUES (1,1,1,'Synthetic Meeting','2026-08-10T10:00:00.000Z','scheduled');
    INSERT INTO meeting_source_events (meeting_id,communication_event_id) VALUES (1,3);
    INSERT INTO sales_artifacts (id,lead_id,company_id,meeting_id,source_event_id,artifact_type,title,status)
      VALUES (1,1,1,1,4,'proposal','Synthetic Proposal','reviewed');
    INSERT INTO artifact_versions (id,artifact_id,version_number,markdown_content) VALUES (1,1,1,'Reviewed content');
    INSERT INTO content_quality_checks (id,content_type,entity_type,entity_id,content_hash,status)
      VALUES (1,'proposal','artifact',1,'synthetic-hash','warning');
  `);
  migrateBattlefieldsFoundation(database);
  migrateBattlefieldsCommandSafety(database);
  database.prepare("UPDATE battlefields SET lifecycle_stage='Preparing',seed_review_required=1 WHERE id=1").run();
  database.prepare("UPDATE communication_events SET battlefield_id=1 WHERE id BETWEEN 1 AND 5").run();
  database.prepare("UPDATE meetings SET battlefield_id=1 WHERE id=1").run();
  database.prepare("UPDATE sales_artifacts SET battlefield_id=1,current_version_id=1,latest_quality_check_id=1,quality_status_cache='warning' WHERE id=1").run();
  database.prepare(`INSERT INTO action_requests (battlefield_id,action_category,request_type,target_entity_type,target_entity_id,
    confirmation_level,proposed_payload_json,suggestion_reason,status,created_by,idempotency_key)
    VALUES (1,'stage','stage_change','battlefield',1,'one_click','{"stage":"Reply Received","currentStage":"Preparing"}',
      'Synthetic explicit review.','proposed','synthetic_operator','workspace-request')`).run();
  database.prepare(`INSERT OR REPLACE INTO battlefield_mapping_issues
    (mapping_key,entity_type,entity_id,ambiguity_reason,candidate_identities_json,source_references_json,status)
    VALUES ('workspace-stage-review','battlefield_stage',1,'initial_stage_requires_review','[]','[]','open')`).run();
  return database;
}
