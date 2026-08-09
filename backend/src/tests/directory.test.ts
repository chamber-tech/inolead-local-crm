import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import { createDirectoryService } from "../services/directory.service";

function fixture() {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE leads (id INTEGER PRIMARY KEY,name TEXT,company TEXT DEFAULT '',job_title TEXT DEFAULT '',email TEXT DEFAULT '',phone TEXT DEFAULT '',location TEXT DEFAULT '',priority_level TEXT DEFAULT '',contact_category TEXT DEFAULT '',status TEXT DEFAULT 'active',primary_company_id INTEGER,created_at TEXT,updated_at TEXT);
    CREATE TABLE companies (id INTEGER PRIMARY KEY,name TEXT,website TEXT DEFAULT '',domain TEXT DEFAULT '',country TEXT DEFAULT '',city TEXT DEFAULT '',industry TEXT DEFAULT '',status TEXT DEFAULT 'active',created_at TEXT,updated_at TEXT);
    CREATE TABLE p3_analysis (lead_id INTEGER PRIMARY KEY,snapshot TEXT DEFAULT '',card TEXT DEFAULT '');
    CREATE TABLE b3_profiles (id INTEGER PRIMARY KEY,company_id INTEGER,snapshot TEXT DEFAULT '',card TEXT DEFAULT '',status TEXT DEFAULT 'active');
    CREATE TABLE inofit_offers (id INTEGER PRIMARY KEY,scope_type TEXT,lead_id INTEGER,company_id INTEGER,opportunity_id INTEGER,offer TEXT DEFAULT '',status TEXT DEFAULT 'active');
    CREATE TABLE opportunities (id INTEGER PRIMARY KEY,company_id INTEGER,title TEXT,status TEXT DEFAULT 'open');
    CREATE TABLE battlefields (id INTEGER PRIMARY KEY,lead_id INTEGER,company_id INTEGER,opportunity_id INTEGER,lifecycle_stage TEXT,closed_at TEXT DEFAULT '',updated_at TEXT);
    CREATE TABLE communication_events (id INTEGER PRIMARY KEY,battlefield_id INTEGER,sent_at TEXT DEFAULT '',created_at TEXT,updated_at TEXT);
    CREATE TABLE intelligence_audit_items (id INTEGER PRIMARY KEY,entity_type TEXT,entity_id INTEGER,issue_type TEXT,status TEXT,updated_at TEXT);
    CREATE TABLE battlefield_mapping_issues (id INTEGER PRIMARY KEY,entity_type TEXT,entity_id INTEGER,ambiguity_reason TEXT,status TEXT,updated_at TEXT);
    INSERT INTO companies VALUES (1,'Acme','https://acme.test','acme.test','DE','Berlin','Industrial software','active','2026-01-01','2026-08-08');
    INSERT INTO companies VALUES (2,'Beta','','','US','Austin','','active','2026-01-01','2026-08-07');
    INSERT INTO leads VALUES (1,'Ada Lovelace','Wrong legacy company','CTO','ada@example.test','','Berlin','High','Champion','active',1,'2026-01-01','2026-08-09');
    INSERT INTO leads VALUES (2,'Grace Hopper','Acme','Admiral','','','New York','','','active',NULL,'2026-01-01','2026-08-06');
    INSERT INTO p3_analysis VALUES (1,'structured source','');
    INSERT INTO b3_profiles VALUES (1,1,'structured source','','active');
    INSERT INTO inofit_offers VALUES (1,'company',NULL,1,NULL,'structured source','active');
    INSERT INTO opportunities VALUES (10,1,'Platform modernization','open');
    INSERT INTO opportunities VALUES (11,1,'Legacy renewal','closed');
    INSERT INTO battlefields VALUES (100,1,1,10,'Meeting Scheduled','','2026-08-10');
    INSERT INTO battlefields VALUES (101,1,1,11,'Lost','2026-08-09','2026-08-09');
    INSERT INTO communication_events VALUES (1000,100,'','2026-08-10T10:00:00Z','2026-08-10T10:00:00Z');
    INSERT INTO intelligence_audit_items VALUES (4,'company',1,'missing_evidence','open','2026-08-10');
    INSERT INTO battlefield_mapping_issues VALUES (5,'lead',1,'relationship_conflict','open','2026-08-10');
  `);
  return db;
}

test("directory returns one deterministic mixed projection without writes", () => {
  const db = fixture(); const before = (db.prepare("SELECT total_changes() changes").get() as { changes: number }).changes;
  const result = createDirectoryService(db).list({ mode: "all", pageSize: 2 }) as any;
  assert.equal(result.total, 4); assert.equal(result.items.length, 2);
  assert.equal((db.prepare("SELECT total_changes() changes").get() as { changes: number }).changes, before); assert.equal(result.semantics.readOnly, true);
  assert.deepEqual(result.items.map((item: any) => item.label), ["Acme", "Ada Lovelace"]);
});

test("person company is explicit and never inferred from legacy free text", () => {
  const result = createDirectoryService(fixture()).list({ mode: "people", q: "Grace" }) as any;
  assert.equal(result.items[0].primaryCompany, null);
  assert.equal(result.items[0].label, "Grace Hopper");
});

test("search, quality, bounded pagination, intelligence states, and exact BattleField ids are truthful", () => {
  const service = createDirectoryService(fixture());
  const result = service.list({ mode: "companies", q: "industrial", quality: "attention", pageSize: 500 }) as any;
  assert.equal(result.pageSize, 50); assert.equal(result.total, 1);
  assert.equal(result.items[0].industrySemantics, "legacy_crm_free_text");
  assert.deepEqual(result.items[0].intelligence, { p3: "not_applicable", b3: "available", companyInofit: "available" });
  assert.equal(result.items[0].activeBattlefieldCount, 1);
  assert.equal(result.items[0].relatedBattlefieldCount, 2);
  assert.equal(result.items[0].relatedBattlefields[0].id, 100);
  assert.equal(result.items[0].relatedBattlefields[1].id, 101);
  assert.deepEqual(result.items[0].dataQuality.reviewItems[0], { id: 4, kind: "audit", label: "missing_evidence" });
});

test("missing review sources produce unknown quality and an explicit warning", () => {
  const db = fixture(); db.exec("DROP TABLE intelligence_audit_items; DROP TABLE battlefield_mapping_issues");
  const result = createDirectoryService(db).list({ quality: "unknown" }) as any;
  assert.equal(result.total, 4); assert.equal(result.items.every((item: any) => item.dataQuality.state === "unknown"), true);
  assert.equal(result.warnings.length, 2);
});
