import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import { createTodayService } from "../services/today.service";

const NOW = new Date("2026-08-10T12:00:00.000Z");

test("Today projects stored authorities into exact BattleField and Review Center destinations", () => {
  const database = fixture();
  const before = snapshot(database);
  const today = createTodayService(database).getToday(NOW);
  const after = snapshot(database);

  assert.deepEqual(after, before, "Today reads must not mutate any source table");
  assert.equal(today.mode, "deterministic_read_only");
  assert.deepEqual(today.sections.needsAttention.map((item) => item.category),
    ["content_blocked", "failed_action", "reply", "follow_up", "meeting_prep", "artifact_review"]);
  assert.deepEqual(today.sections.review.map((item) => item.category), ["data_quality", "mapping_review"]);
  assert.deepEqual(today.sections.upcoming.map((item) => item.category), ["upcoming_commitment"]);
  for (const item of [...today.sections.needsAttention, ...today.sections.upcoming]) {
    assert.equal(item.destination.kind, "battlefield");
    assert.equal(item.battlefield?.id, (item.destination as any).battlefieldId);
    assert.ok(item.source.id > 0);
  }
  assert.deepEqual(today.sections.review.map((item) => item.destination), [
    { kind: "review_center", reviewKind: "audit", reviewId: 1 },
    { kind: "review_center", reviewKind: "mapping", reviewId: 1 }
  ]);
  assert.equal(today.policy.stalledBattlefields, "deferred");
  assertPresentationSafe(today);
  database.close();
});

test("Today uses stable source IDs and explainable deterministic ordering", () => {
  const database = fixture();
  const service = createTodayService(database);
  const first = service.getToday(NOW);
  const second = service.getToday(NOW);
  assert.deepEqual(second, first);
  assert.equal(first.sections.needsAttention[0].id, "content-blocked:1");
  assert.equal(first.sections.needsAttention[1].id, "failed-action:1");
  assert.equal(first.sections.needsAttention.find((item) => item.category === "reply")?.destination.kind, "battlefield");
  assert.equal(first.sections.needsAttention.find((item) => item.category === "follow_up")?.source.id, 2);
  database.close();
});

test("unavailable secondary source returns partial presentation without guessed substitutes", () => {
  const database = fixture();
  database.exec("DROP TABLE intelligence_audit_items");
  const before = snapshot(database);
  const today = createTodayService(database).getToday(NOW);
  assert.equal(today.availability.dataQuality, "unavailable");
  assert.equal(today.warnings.some((warning) => warning.includes("dataQuality")), true);
  assert.equal(today.sections.review.some((item) => item.category === "data_quality"), false);
  assert.deepEqual(snapshot(database), before);
  database.close();
});

function fixture() {
  const database = new Database(":memory:");
  database.exec(`
    CREATE TABLE leads (id INTEGER PRIMARY KEY,name TEXT NOT NULL);
    CREATE TABLE companies (id INTEGER PRIMARY KEY,name TEXT NOT NULL);
    CREATE TABLE opportunities (id INTEGER PRIMARY KEY,company_id INTEGER,title TEXT NOT NULL);
    CREATE TABLE battlefields (id INTEGER PRIMARY KEY,lead_id INTEGER,company_id INTEGER,opportunity_id INTEGER,
      lifecycle_stage TEXT,meeting_readiness TEXT);
    CREATE TABLE communication_events (id INTEGER PRIMARY KEY,lead_id INTEGER,company_id INTEGER,battlefield_id INTEGER,
      type TEXT,channel TEXT,direction TEXT,status TEXT,summary TEXT,next_action TEXT,sent_at TEXT,requires_response INTEGER,
      created_at TEXT,updated_at TEXT);
    CREATE TABLE meetings (id INTEGER PRIMARY KEY,battlefield_id INTEGER,title TEXT,starts_at TEXT,status TEXT,created_at TEXT);
    CREATE TABLE content_quality_checks (id INTEGER PRIMARY KEY,status TEXT);
    CREATE TABLE sales_artifacts (id INTEGER PRIMARY KEY,battlefield_id INTEGER,title TEXT,artifact_type TEXT,status TEXT,
      updated_at TEXT,latest_quality_check_id INTEGER,quality_status_cache TEXT);
    CREATE TABLE action_requests (id INTEGER PRIMARY KEY,battlefield_id INTEGER,request_type TEXT,status TEXT,
      failure_message TEXT,created_at TEXT);
    CREATE TABLE battlefield_mapping_issues (id INTEGER PRIMARY KEY,entity_type TEXT,entity_id INTEGER,
      ambiguity_reason TEXT,status TEXT,created_at TEXT);
    CREATE TABLE intelligence_audit_items (id INTEGER PRIMARY KEY,entity_type TEXT,entity_id INTEGER,entity_name TEXT,
      issue_type TEXT,severity TEXT,reason TEXT,status TEXT,updated_at TEXT);

    INSERT INTO leads VALUES (1,'Ada Lead'),(2,'Ben Lead');
    INSERT INTO companies VALUES (1,'Acme'),(2,'Beta');
    INSERT INTO opportunities VALUES (1,1,'Acme Modernization'),(2,2,'Beta Expansion');
    INSERT INTO battlefields VALUES (1,1,1,1,'Reply Received','brief_not_started'),(2,2,2,2,'Sent','ready');
    INSERT INTO communication_events VALUES
      (1,1,1,1,'lead_reply','email','inbound','received','Can we discuss scope?','Prepare response','',1,'2026-08-10T08:00:00.000Z','2026-08-10T08:00:00.000Z'),
      (2,2,2,2,'outreach_sent','linkedin','outbound','sent','Initial outreach','','2026-08-06T08:00:00.000Z',0,'2026-08-06T08:00:00.000Z','2026-08-06T08:00:00.000Z');
    INSERT INTO meetings VALUES
      (1,1,'Scope review','2026-08-10T16:00:00.000Z','scheduled','2026-08-08T10:00:00.000Z'),
      (2,2,'Expansion workshop','2026-08-15T10:00:00.000Z','scheduled','2026-08-08T10:00:00.000Z');
    INSERT INTO content_quality_checks VALUES (1,'blocked'),(2,'warning');
    INSERT INTO sales_artifacts VALUES
      (1,1,'Blocked proposal','proposal','draft','2026-08-09T09:00:00.000Z',1,'blocked'),
      (2,2,'Review brief','meeting_brief','draft','2026-08-09T10:00:00.000Z',2,'warning');
    INSERT INTO action_requests VALUES (1,1,'stage_change','failed','Stored state changed','2026-08-10T07:00:00.000Z');
    INSERT INTO battlefield_mapping_issues VALUES (1,'communication_event',99,'multiple_valid_opportunities','open','2026-08-09T06:00:00.000Z');
    INSERT INTO intelligence_audit_items VALUES (1,'company',1,'Acme','missing_evidence','critical','Evidence conflict','open','2026-08-09T05:00:00.000Z');
  `);
  return database;
}

function snapshot(database: Database.Database) {
  const tables = (database.prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name").all() as Array<{ name: string }>).map((row) => row.name);
  return Object.fromEntries(tables.map((table) => [table, database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).pluck().get()]));
}

function assertPresentationSafe(value: unknown) {
  const serialized = JSON.stringify(value);
  for (const forbidden of ["metadata_json", "payload_json", "actor_json", "apiKey", "token", "[object Object]"]) {
    assert.equal(serialized.includes(forbidden), false);
  }
}
