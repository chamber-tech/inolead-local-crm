import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import { migrateDigitalTransformationDataFoundation } from "../db/digitalTransformationDataFoundationMigration";
import {
  DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID,
  DigitalTransformationCorrectiveMigrationError,
  migrateDigitalTransformationDataFoundationCorrective
} from "../db/digitalTransformationDataFoundationCorrectiveMigration";
import { auditDigitalTransformationPostApplication } from "../scripts/digitalTransformationPostApplicationAudit";
import { createCorrectiveFixture } from "./digitalTransformationCorrectiveTestFixture";

const repositoryRoot=path.resolve(__dirname,"../../..");

test("startup registers the original migration before exactly one corrective migration call",()=>{
  const source=fs.readFileSync(path.join(repositoryRoot,"backend/src/db.ts"),"utf8");
  const originalCall="migrateDigitalTransformationDataFoundation(db);";
  const correctiveCall="migrateDigitalTransformationDataFoundationCorrective(db);";
  assert.equal(count(source,originalCall),1);
  assert.equal(count(source,correctiveCall),1);
  assert(source.indexOf(originalCall)<source.indexOf(correctiveCall));
  assert.match(source,/migrateNotificationStates\(db\);\s+migrateDigitalTransformationDataFoundation\(db\);\s+migrateDigitalTransformationDataFoundationCorrective\(db\);/);
});

test("already-applied startup sequence performs zero corrective mutation",()=>{
  const fixture=createCorrectiveFixture({oldApplied:true});
  try{
    const database=new Database(fixture.source);database.pragma("foreign_keys=ON");
    migrateDigitalTransformationDataFoundationCorrective(database);
    const before=digest(database);
    runRegisteredSequence(database);
    assert.equal(digest(database),before);
    assert.equal(markerCount(database),1);
    database.close();
    assert.equal(auditDigitalTransformationPostApplication({sourceDb:fixture.source}).status,"PASS");
  }finally{fixture.cleanup();}
});

test("fresh corrected startup sequence remains valid and registers one corrective marker",()=>{
  const fixture=createCorrectiveFixture();
  try{
    const database=new Database(fixture.source);database.pragma("foreign_keys=ON");
    const capabilityBefore=capabilityDigest(database);
    runRegisteredSequence(database);
    assert.equal(capabilityDigest(database),capabilityBefore);
    assert.equal(markerCount(database),1);
    database.close();
    const audit=auditDigitalTransformationPostApplication({sourceDb:fixture.source});
    assert.equal(audit.status,"PASS");
    assert.equal(audit.capabilitySeed.semanticExactMatchCount,12);
  }finally{fixture.cleanup();}
});

test("unsafe old-applied startup state refuses without a corrective marker",()=>{
  const fixture=createCorrectiveFixture({oldApplied:true});
  try{
    const database=new Database(fixture.source);database.pragma("foreign_keys=ON");
    database.prepare("INSERT INTO industry_taxonomy(industry_key,display_label) VALUES('runtime','Runtime')").run();
    assert.throws(()=>runRegisteredSequence(database),(error:unknown)=>
      error instanceof DigitalTransformationCorrectiveMigrationError && /REVIEW_REQUIRED/.test(error.code));
    assert.equal(markerCount(database),0);
    database.close();
  }finally{fixture.cleanup();}
});

function runRegisteredSequence(database:Database.Database){
  migrateDigitalTransformationDataFoundation(database);
  migrateDigitalTransformationDataFoundationCorrective(database);
}
function markerCount(database:Database.Database){return Number((database.prepare("SELECT COUNT(*) AS count FROM schema_migrations WHERE id=?").get(DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID) as {count:number}).count);}
function digest(database:Database.Database){return createHash("sha256").update(JSON.stringify({schema:database.prepare("SELECT type,name,tbl_name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type,name").all(),markers:database.prepare("SELECT * FROM schema_migrations ORDER BY id").all(),capabilities:database.prepare("SELECT * FROM capability_definitions ORDER BY id").all()})).digest("hex");}
function capabilityDigest(database:Database.Database){return createHash("sha256").update(JSON.stringify(database.prepare("SELECT * FROM capability_definitions ORDER BY id").all())).digest("hex");}
function count(source:string,needle:string){return source.split(needle).length-1;}
