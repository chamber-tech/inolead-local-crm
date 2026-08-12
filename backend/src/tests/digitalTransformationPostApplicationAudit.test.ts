import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { migrateDigitalTransformationDataFoundation } from "../db/digitalTransformationDataFoundationMigration";
import { migrateDigitalTransformationDataFoundationCorrective } from "../db/digitalTransformationDataFoundationCorrectiveMigration";
import {
  auditDigitalTransformationPostApplication,
  DigitalTransformationPostApplicationAuditError,
  formatDigitalTransformationPostApplicationAuditError
} from "../scripts/digitalTransformationPostApplicationAudit";

const repositoryRoot = path.resolve(__dirname, "../../..");

test("source path is explicit, missing paths are rejected, and errors are sanitized", () => {
  assert.throws(() => auditDigitalTransformationPostApplication({ sourceDb: "", repositoryRoot }),
    (error: unknown) => error instanceof DigitalTransformationPostApplicationAuditError && error.code === "SOURCE_REQUIRED");
  const privatePath = path.join(os.tmpdir(), "PRIVATE_CUSTOMER_MARKER", "missing.sqlite");
  let thrown: unknown;
  try { auditDigitalTransformationPostApplication({ sourceDb: privatePath, repositoryRoot }); } catch (error) { thrown = error; }
  const output = JSON.stringify(formatDigitalTransformationPostApplicationAuditError(thrown));
  assert.match(output, /SOURCE_DB_NOT_FOUND/);
  assert.doesNotMatch(output, /PRIVATE_CUSTOMER_MARKER/);
});

test("exact applied schema passes read-only without mutating source or exposing content/path", () => {
  const fixture = createFixture();
  try {
    const before = fileHash(fixture.source);
    const result = auditDigitalTransformationPostApplication({ sourceDb: fixture.source, repositoryRoot });
    const after = fileHash(fixture.source);
    assert.equal(result.status, "PASS");
    assert.deepEqual(result.access, { readOnly:true, fileMustExist:true, queryOnly:true, foreignKeysEnabled:true });
    assert.deepEqual(result.marker, { count:1, valid:true, errorCode:null });
    assert.equal(result.schema.expectedTableCount, 20);
    assert.equal(result.schema.presentTableCount, 20);
    assert.deepEqual(result.schema.missingTables, []);
    assert.equal(result.schema.inofitColumnsPresent, true);
    assert(Object.values(result.schema.structuralInvariants).every(Boolean));
    assert.equal(result.capabilitySeed.libraryVersionCount, 1);
    assert.equal(result.capabilitySeed.versionOneDraftCount, 1);
    assert.equal(result.capabilitySeed.activeVersionCount, 0);
    assert.equal(result.capabilitySeed.definitionCount, 12);
    assert.equal(result.capabilitySeed.exactKeySetMatch, true);
    assert.equal(result.capabilitySeed.semanticJsonValidCount, 12);
    assert.equal(result.capabilitySeed.semanticJsonNonEmptyCount, 12);
    assert(Object.values(result.zeroBackfill).every((count) => count === 0));
    assert.deepEqual(result.inofitCompatibility, { totalRows:1, nonNullCurrentVersionRows:0, nonZeroVersionRows:0 });
    assert(Object.values(result.authoritySanity).every((count) => count === 0));
    assert.equal(result.integrity.integrityCheck, "ok");
    assert.equal(before, after);
    const output = JSON.stringify(result);
    assert.doesNotMatch(output, /PRIVATE_PERSON_MARKER|PRIVATE_COMPANY_MARKER|private@example\.invalid|PRIVATE_OPPORTUNITY/);
    assert.doesNotMatch(output, new RegExp(escapeRegExp(fixture.source)));
  } finally { fixture.cleanup(); }
});

test("marker missing and duplicate marker both fail safely", () => {
  const missing = createFixture();
  try {
    mutate(missing.source, (database) => database.prepare("DELETE FROM schema_migrations WHERE id=?").run("2026-08-08-digital-transformation-data-foundation-v1"));
    const result = auditDigitalTransformationPostApplication({ sourceDb: missing.source, repositoryRoot });
    assert.equal(result.status, "FAIL");
    assert.equal(result.marker.errorCode, "MARKER_MISSING");
  } finally { missing.cleanup(); }

  const duplicate = createFixture();
  try {
    mutate(duplicate.source, (database) => database.exec(`
      CREATE TABLE schema_migrations_duplicate(id TEXT,applied_at TEXT);
      INSERT INTO schema_migrations_duplicate SELECT id,applied_at FROM schema_migrations;
      INSERT INTO schema_migrations_duplicate(id,applied_at) VALUES('2026-08-08-digital-transformation-data-foundation-v1','duplicate');
      DROP TABLE schema_migrations;
      ALTER TABLE schema_migrations_duplicate RENAME TO schema_migrations;`));
    const result = auditDigitalTransformationPostApplication({ sourceDb: duplicate.source, repositoryRoot });
    assert.equal(result.status, "FAIL");
    assert.equal(result.marker.errorCode, "MARKER_DUPLICATE");
  } finally { duplicate.cleanup(); }
});

test("missing BI table or InoFit extension column fails", () => {
  const missingTable = createFixture();
  try {
    mutate(missingTable.source, (database) => database.exec("DROP TABLE communication_event_transformation_provenance"));
    const result = auditDigitalTransformationPostApplication({ sourceDb: missingTable.source, repositoryRoot });
    assert.equal(result.status, "FAIL");
    assert.deepEqual(result.schema.missingTables, ["communication_event_transformation_provenance"]);
  } finally { missingTable.cleanup(); }

  const missingColumn = createFixture();
  try {
    mutate(missingColumn.source, (database) => database.exec("ALTER TABLE inofit_offers DROP COLUMN version_row_version"));
    const result = auditDigitalTransformationPostApplication({ sourceDb: missingColumn.source, repositoryRoot });
    assert.equal(result.status, "FAIL");
    assert.equal(result.schema.inofitColumnsPresent, false);
  } finally { missingColumn.cleanup(); }
});

test("Capability version, active lifecycle, key, and semantic JSON defects fail", () => {
  for (const change of [
    (database:Database.Database)=>database.prepare("INSERT INTO capability_library_versions(version_number,label,lifecycle) VALUES(2,'v2','draft')").run(),
    (database:Database.Database)=>database.prepare("UPDATE capability_library_versions SET lifecycle='active'").run(),
    (database:Database.Database)=>database.prepare("UPDATE capability_definitions SET capability_key='wrong_key' WHERE id=(SELECT MIN(id) FROM capability_definitions)").run(),
    (database:Database.Database)=>database.prepare("UPDATE capability_definitions SET relevance_signals_json='not-json' WHERE id=(SELECT MIN(id) FROM capability_definitions)").run()
  ]) {
    const fixture=createFixture();
    try {
      mutate(fixture.source,change);
      const result=auditDigitalTransformationPostApplication({sourceDb:fixture.source,repositoryRoot});
      assert.equal(result.status,"FAIL");
      assert.equal(result.checks.capabilitySeedValid,false);
    } finally { fixture.cleanup(); }
  }
});

test("unexpected Industry, Strategy, Map, or Initiative state requires review", () => {
  const changes = [
    (database:Database.Database)=>database.prepare("INSERT INTO industry_taxonomy(industry_key,display_label) VALUES('unexpected','Unexpected')").run(),
    (database:Database.Database)=>database.prepare("INSERT INTO opportunity_commercial_strategy_versions(opportunity_id,version_number,strategy) VALUES(1,1,'unknown')").run(),
    (database:Database.Database)=>database.prepare("INSERT INTO company_transformation_maps(company_id) VALUES(1)").run()
  ];
  for(const change of changes){
    const fixture=createFixture();
    try {
      mutate(fixture.source,change);
      const result=auditDigitalTransformationPostApplication({sourceDb:fixture.source,repositoryRoot});
      assert.equal(result.status,"REVIEW_REQUIRED");
      assert.equal(result.checks.prohibitedBackfillAbsent,false);
    } finally { fixture.cleanup(); }
  }

  const initiative = createFixture();
  try {
    mutate(initiative.source, (database) => {
      database.pragma("foreign_keys=OFF");
      database.prepare(`INSERT INTO transformation_initiatives(
        map_version_id,initiative_key,title,rationale
      ) VALUES(999999,'unexpected','Unexpected','Unexpected')`).run();
    });
    const result = auditDigitalTransformationPostApplication({ sourceDb: initiative.source, repositoryRoot });
    assert.equal(result.status, "FAIL");
    assert.equal(result.checks.prohibitedBackfillAbsent, false);
    assert.equal(result.integrity.biRelatedForeignKeyDebt, 1);
  } finally { initiative.cleanup(); }
});

test("non-null InoFit pointer or non-zero CAS requires review", () => {
  const fixture=createFixture();
  try {
    mutate(fixture.source,(database)=>{
      const versionId=Number(database.prepare("INSERT INTO inofit_offer_versions(inofit_offer_id,version_number) VALUES(1,1)").run().lastInsertRowid);
      database.prepare("UPDATE inofit_offers SET current_version_id=?,version_row_version=1 WHERE id=1").run(versionId);
    });
    const result=auditDigitalTransformationPostApplication({sourceDb:fixture.source,repositoryRoot});
    assert.equal(result.status,"REVIEW_REQUIRED");
    assert.equal(result.inofitCompatibility.nonNullCurrentVersionRows,1);
    assert.equal(result.inofitCompatibility.nonZeroVersionRows,1);
  } finally { fixture.cleanup(); }
});

test("integrity failure is handled as FAIL", () => {
  const fixture=createFixture();
  try {
    const result=auditDigitalTransformationPostApplication({sourceDb:fixture.source,repositoryRoot,integrityResultForTesting:"corrupt"});
    assert.equal(result.status,"FAIL");
    assert.equal(result.integrity.integrityCheck,"failed");
  } finally { fixture.cleanup(); }
});

test("known historical FK debt is warning-only while BI-table FK debt fails", () => {
  const historical=createFixture();
  try {
    mutate(historical.source,(database)=>{
      database.pragma("foreign_keys=OFF");
      database.prepare("INSERT INTO p3_analysis(id,lead_id) VALUES(1,999999)").run();
    });
    const result=auditDigitalTransformationPostApplication({sourceDb:historical.source,repositoryRoot});
    assert.equal(result.status,"PASS_WITH_PREEXISTING_FK_DEBT");
    assert.deepEqual(result.integrity.foreignKeysByTable,{p3_analysis:1});
    assert.equal(result.integrity.biRelatedForeignKeyDebt,0);
  } finally { historical.cleanup(); }

  const biDebt=createFixture();
  try {
    mutate(biDebt.source,(database)=>{
      database.pragma("foreign_keys=OFF");
      database.exec("DROP TRIGGER trg_dt_corrective_strategy_authority_insert_guard");
      database.prepare("INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id) VALUES(1,999999)").run();
    });
    const result=auditDigitalTransformationPostApplication({sourceDb:biDebt.source,repositoryRoot});
    assert.equal(result.status,"FAIL");
    assert.equal(result.integrity.biRelatedForeignKeyDebt,1);
  } finally { biDebt.cleanup(); }
});

test("audit source has no global database or migration-function dependency", () => {
  const source=fs.readFileSync(path.resolve(__dirname,"../scripts/digitalTransformationPostApplicationAudit.ts"),"utf8");
  assert.doesNotMatch(source,/from ["']\.\.\/db["']/);
  assert.doesNotMatch(source,/migrateDigitalTransformationDataFoundation|\bmigrate\s*\(/);
  assert.match(source,/readonly:\s*true/);
  assert.match(source,/query_only = ON/);
});

function createFixture(){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"inolead-dt-post-audit-test-"));
  const source=path.join(root,"applied.sqlite");
  const database=new Database(source);database.pragma("foreign_keys=ON");database.exec(`
    CREATE TABLE schema_migrations(id TEXT PRIMARY KEY,applied_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE leads(id INTEGER PRIMARY KEY,name TEXT,email TEXT,primary_company_id INTEGER);
    CREATE TABLE companies(id INTEGER PRIMARY KEY,name TEXT,industry TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE opportunities(id INTEGER PRIMARY KEY,company_id INTEGER REFERENCES companies(id),title TEXT,description TEXT,stage TEXT,status TEXT,estimated_value REAL,currency TEXT,confidence TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE opportunity_leads(opportunity_id INTEGER REFERENCES opportunities(id),lead_id INTEGER REFERENCES leads(id),PRIMARY KEY(opportunity_id,lead_id));
    CREATE TABLE battlefields(id INTEGER PRIMARY KEY,lead_id INTEGER REFERENCES leads(id),company_id INTEGER REFERENCES companies(id),opportunity_id INTEGER REFERENCES opportunities(id),lifecycle_stage TEXT,pinned INTEGER,UNIQUE(lead_id,company_id,opportunity_id));
    CREATE TABLE communication_events(id INTEGER PRIMARY KEY,lead_id INTEGER REFERENCES leads(id),company_id INTEGER REFERENCES companies(id),body TEXT);
    CREATE TABLE source_evidence(id INTEGER PRIMARY KEY,company_id INTEGER REFERENCES companies(id),title TEXT,excerpt TEXT);
    CREATE TABLE b3_profiles(id INTEGER PRIMARY KEY,company_id INTEGER REFERENCES companies(id));
    CREATE TABLE inofit_offers(id INTEGER PRIMARY KEY,scope_type TEXT,lead_id INTEGER,company_id INTEGER,opportunity_id INTEGER,offer TEXT,confidence TEXT,status TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE sales_artifacts(id INTEGER PRIMARY KEY,title TEXT);
    CREATE TABLE artifact_versions(id INTEGER PRIMARY KEY,artifact_id INTEGER REFERENCES sales_artifacts(id),version_number INTEGER,UNIQUE(artifact_id,version_number));
    CREATE TABLE artifact_exports(id INTEGER PRIMARY KEY,artifact_id INTEGER REFERENCES sales_artifacts(id));
    CREATE TABLE content_quality_checks(id INTEGER PRIMARY KEY,status TEXT);
    CREATE TABLE action_requests(id INTEGER PRIMARY KEY,battlefield_id INTEGER REFERENCES battlefields(id));
    CREATE TABLE p3_analysis(id INTEGER PRIMARY KEY,lead_id INTEGER REFERENCES leads(id));
    CREATE TABLE b3_analysis(id INTEGER PRIMARY KEY,lead_id INTEGER REFERENCES leads(id));
    CREATE TABLE inofit_offers_legacy(id INTEGER PRIMARY KEY,lead_id INTEGER REFERENCES leads(id));
    INSERT INTO leads VALUES(1,'PRIVATE_PERSON_MARKER','private@example.invalid',1);
    INSERT INTO companies VALUES(1,'PRIVATE_COMPANY_MARKER','legacy-industry','2026-01-01','2026-01-02');
    INSERT INTO opportunities VALUES(1,1,'PRIVATE_OPPORTUNITY','','discovery','open',NULL,'','','2026-01-01','2026-01-02');
    INSERT INTO opportunity_leads VALUES(1,1);
    INSERT INTO battlefields VALUES(1,1,1,1,'Preparing',0);
    INSERT INTO communication_events VALUES(1,1,1,'PRIVATE_MESSAGE');
    INSERT INTO source_evidence VALUES(1,1,'PRIVATE_EVIDENCE','PRIVATE_EXCERPT');
    INSERT INTO b3_profiles VALUES(1,1);
    INSERT INTO inofit_offers VALUES(1,'company',NULL,1,NULL,'PRIVATE_OFFER','medium','active','2026-01-01','2026-01-02');
    INSERT INTO sales_artifacts VALUES(1,'PRIVATE_ARTIFACT');
    INSERT INTO artifact_versions VALUES(1,1,1);
    INSERT INTO artifact_exports VALUES(1,1);
    INSERT INTO content_quality_checks VALUES(1,'warning');
    INSERT INTO action_requests VALUES(1,1);
  `);migrateDigitalTransformationDataFoundation(database);migrateDigitalTransformationDataFoundationCorrective(database);database.close();
  return {source,cleanup:()=>fs.rmSync(root,{recursive:true,force:true})};
}

function mutate(source:string,callback:(database:Database.Database)=>void){
  const database=new Database(source);try{callback(database);}finally{database.close();}
}

function fileHash(file:string){return createHash("sha256").update(fs.readFileSync(file)).digest("hex");}
function escapeRegExp(value:string){return value.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");}
