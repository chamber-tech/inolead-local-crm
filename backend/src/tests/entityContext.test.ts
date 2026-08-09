import assert from "node:assert/strict";
import test from "node:test";
import Database from "better-sqlite3";
import { createEntityContextService } from "../services/entityContext.service";

function fixture() {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE leads (id INTEGER PRIMARY KEY,name TEXT,company TEXT,job_title TEXT,location TEXT,email TEXT,phone TEXT,linkedin_url TEXT,contact_category TEXT,status TEXT,primary_company_id INTEGER,updated_at TEXT);
    CREATE TABLE companies (id INTEGER PRIMARY KEY,name TEXT,city TEXT,country TEXT,website TEXT,domain TEXT,linkedin_url TEXT,industry TEXT,status TEXT,updated_at TEXT);
    CREATE TABLE p3_analysis (lead_id INTEGER PRIMARY KEY,snapshot TEXT,card TEXT,confidence TEXT);
    CREATE TABLE b3_profiles (id INTEGER PRIMARY KEY,company_id INTEGER,snapshot TEXT,card TEXT,confidence TEXT,status TEXT);
    CREATE TABLE inofit_offers (id INTEGER PRIMARY KEY,scope_type TEXT,company_id INTEGER,offer TEXT,confidence TEXT,status TEXT);
    CREATE TABLE opportunities (id INTEGER PRIMARY KEY,company_id INTEGER,title TEXT,stage TEXT,status TEXT,updated_at TEXT);
    CREATE TABLE opportunity_leads (opportunity_id INTEGER,lead_id INTEGER);
    CREATE TABLE battlefields (id INTEGER PRIMARY KEY,lead_id INTEGER,company_id INTEGER,opportunity_id INTEGER,lifecycle_stage TEXT,closed_at TEXT,updated_at TEXT);
    CREATE TABLE communication_events (id INTEGER PRIMARY KEY,battlefield_id INTEGER,type TEXT,channel TEXT,direction TEXT,status TEXT,subject TEXT,summary TEXT,requires_response INTEGER,sent_at TEXT,updated_at TEXT,created_at TEXT);
    CREATE TABLE source_evidence (id INTEGER PRIMARY KEY,lead_id INTEGER,company_id INTEGER,source_type TEXT,title TEXT,url TEXT,excerpt TEXT,confidence TEXT,observed_at TEXT,created_at TEXT);
    CREATE TABLE sales_artifacts (id INTEGER PRIMARY KEY,company_id INTEGER,battlefield_id INTEGER,artifact_type TEXT,title TEXT,status TEXT,content_format TEXT,quality_status_cache TEXT,current_version_id INTEGER,updated_at TEXT);
    CREATE TABLE artifact_versions (id INTEGER PRIMARY KEY,artifact_id INTEGER);
    CREATE TABLE intelligence_audit_items (id INTEGER PRIMARY KEY,entity_type TEXT,entity_id INTEGER,issue_type TEXT,status TEXT,updated_at TEXT);
    CREATE TABLE battlefield_mapping_issues (id INTEGER PRIMARY KEY,entity_type TEXT,entity_id INTEGER,ambiguity_reason TEXT,status TEXT,updated_at TEXT);
    INSERT INTO companies VALUES (1,'Acme','Berlin','DE','https://acme.test','acme.test','','Industrial software','active','2026-08-10');
    INSERT INTO leads VALUES (1,'Ada','Wrong free text','CTO','Berlin','ada@test','','','Champion','active',1,'2026-08-10');
    INSERT INTO leads VALUES (2,'Grace','Acme','Advisor','','','','','','active',NULL,'2026-08-09');
    INSERT INTO p3_analysis VALUES (1,'P3 source','P3 concise','high');
    INSERT INTO b3_profiles VALUES (1,1,'B3 source','B3 concise','medium','active');
    INSERT INTO inofit_offers VALUES (1,'company',1,'Stored company offer','medium','active');
    INSERT INTO opportunities VALUES (10,1,'Modernization','discovery','open','2026-08-10');
    INSERT INTO opportunities VALUES (11,1,'Renewal','proposal','open','2026-08-09');
    INSERT INTO opportunity_leads VALUES (10,1); INSERT INTO opportunity_leads VALUES (11,1);
    INSERT INTO battlefields VALUES (100,1,1,10,'Meeting Scheduled','','2026-08-10');
    INSERT INTO battlefields VALUES (101,1,1,11,'Proposal Drafted','','2026-08-09');
    INSERT INTO communication_events VALUES (1000,100,'lead_reply','email','inbound','received','Reply','Reply received',1,'','2026-08-10','2026-08-10');
    INSERT INTO source_evidence VALUES (1,1,NULL,'public_profile','Public profile','https://source.test','Verified role','high','2026-08-09','2026-08-09');
    INSERT INTO source_evidence VALUES (2,NULL,1,'company_site','Company site','https://acme.test','Verified company','high','2026-08-09','2026-08-09');
    INSERT INTO sales_artifacts VALUES (1,1,100,'proposal','Proposal','review','structured_blocks','warning',1,'2026-08-10');
    INSERT INTO artifact_versions VALUES (1,1);
    INSERT INTO battlefield_mapping_issues VALUES (5,'lead',1,'relationship_conflict','open','2026-08-10');
    INSERT INTO intelligence_audit_items VALUES (6,'company',1,'missing_evidence','open','2026-08-10');
  `);
  return db;
}

test("Person Context uses exact lead and explicit primary Company without writes", () => {
  const db=fixture();const before=(db.prepare("SELECT total_changes() changes").get() as any).changes;
  const person=createEntityContextService(db).person(1)!;
  assert.equal(person.identity.primaryCompany?.id,1);assert.equal(person.relationship.semantics,"legacy_compatibility");
  assert.equal(person.p3.presentation,"P3 concise");assert.equal(person.battlefields.total,2);
  assert.deepEqual(person.battlefields.items.map(item=>item.id),[100,101]);assert.equal(person.dataQuality.state,"blocked");
  assert.equal((db.prepare("SELECT total_changes() changes").get() as any).changes,before);
});

test("Person Context never infers Company from legacy free text", () => {
  const person=createEntityContextService(fixture()).person(2)!;
  assert.equal(person.identity.primaryCompany,null);assert.equal(person.opportunities.total,0);assert.equal(person.battlefields.total,0);
});

test("Company Context uses exact authorities, bounded collections, and truthful semantics", () => {
  const company=createEntityContextService(fixture()).company(1)!;
  assert.equal(company.identity.industrySemantics,"legacy_crm_free_text");assert.equal(company.b3.presentation,"B3 concise");
  assert.equal(company.companyInofit.presentation,"Stored company offer");assert.deepEqual(company.people.items.map(item=>item.id),[1]);
  assert.equal(company.opportunities.total,2);assert.equal(company.artifacts.items[0].battlefieldId,100);
  assert.equal(company.communicationSummary.recent[0].battlefieldId,100);assert.equal(company.dataQuality.state,"attention");
});

test("missing review authorities yield unknown rather than inferred quality", () => {
  const db=fixture();db.exec("DROP TABLE intelligence_audit_items; DROP TABLE battlefield_mapping_issues");
  assert.equal(createEntityContextService(db).person(1)?.dataQuality.state,"unknown");
});
