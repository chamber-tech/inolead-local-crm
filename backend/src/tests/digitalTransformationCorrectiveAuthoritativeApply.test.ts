import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import Database from "better-sqlite3";
import {
  applyDigitalTransformationCorrectiveAuthoritative,
  DIGITAL_TRANSFORMATION_R2_CONFIRMATION_TOKEN,
  DigitalTransformationCorrectiveAuthoritativeApplyError
} from "../scripts/digitalTransformationCorrectiveAuthoritativeApply";
import { auditDigitalTransformationPostApplication } from "../scripts/digitalTransformationPostApplicationAudit";
import { createCorrectiveFixture } from "./digitalTransformationCorrectiveTestFixture";

const repositoryRoot=path.resolve(__dirname,"../../..");
const options=(sourceDb:string)=>({sourceDb,confirm:DIGITAL_TRANSFORMATION_R2_CONFIRMATION_TOKEN,repositoryRoot,testOnlyAllowNonAuthoritativeSource:true as const});

test("source and exact strong confirmation are required before read-write open",async()=>{
  await assert.rejects(applyDigitalTransformationCorrectiveAuthoritative({sourceDb:"",confirm:DIGITAL_TRANSFORMATION_R2_CONFIRMATION_TOKEN,repositoryRoot}),hasCode("DT_R2_SOURCE_REQUIRED"));
  const fixture=createCorrectiveFixture({oldApplied:true,historicalDebt:true});
  try{const before=fs.readFileSync(fixture.source);await assert.rejects(applyDigitalTransformationCorrectiveAuthoritative({...options(fixture.source),confirm:"yes"}),hasCode("DT_R2_CONFIRMATION_REQUIRED"));assert.deepEqual(fs.readFileSync(fixture.source),before);}finally{fixture.cleanup();}
  await assert.rejects(applyDigitalTransformationCorrectiveAuthoritative(options("missing-private-source.sqlite")),hasCode("DT_R2_SOURCE_NOT_FOUND"));
});

test("successful authoritative wrapper rehearses, applies exact delta, audits, cleans backup, and reruns as no-op",async()=>{
  const fixture=createCorrectiveFixture({oldApplied:true,historicalDebt:true});
  try{const first=await applyDigitalTransformationCorrectiveAuthoritative(options(fixture.source));assert.equal(first.status,"PASS_WITH_PREEXISTING_FK_DEBT");assert.equal(first.applied,true);assert.equal(first.authoritativeMutationCount,1);assert.equal(first.recoveryBackup.created,true);assert.equal(first.recoveryBackup.outsideRepository,true);assert.equal(first.recoveryBackup.removed,true);assert.equal(first.rehearsal.passed,true);assert.equal(first.rehearsal.semanticDeltaCount,36);assert.equal(first.postApply.semanticDeltaCount,36);assert.equal(first.postApply.authorityDigestsPreserved,true);assert.equal(first.postApply.capabilityNonSemanticPreserved,true);assert.equal(first.postApply.integrity,"ok");assert.equal(first.postApply.introducedForeignKeyDebt,0);assert.equal(first.migration.correctiveMarkerCount,1);const audit=auditDigitalTransformationPostApplication({sourceDb:fixture.source,repositoryRoot});assert.equal(audit.status,"PASS_WITH_PREEXISTING_FK_DEBT");assert.equal(audit.capabilitySeed.semanticExactMatchCount,12);
    const beforeSecond=fs.readFileSync(fixture.source);const second=await applyDigitalTransformationCorrectiveAuthoritative(options(fixture.source));assert.equal(second.status,"ALREADY_APPLIED");assert.equal(second.authoritativeMutationCount,0);assert.equal(second.applied,false);assert.deepEqual(fs.readFileSync(fixture.source),beforeSecond);assert.doesNotMatch(JSON.stringify(first),/PRIVATE_PERSON_MARKER|PRIVATE_COMPANY_MARKER|private@example\.invalid/);
  }finally{fixture.cleanup();}
});

test("marker, runtime data, InoFit state, divergent semantics, and changed FK baseline stop before mutation",async()=>{
  const mutations=[
    (db:Database.Database)=>db.prepare("DELETE FROM schema_migrations WHERE id='2026-08-08-digital-transformation-data-foundation-v1'").run(),
    (db:Database.Database)=>db.prepare("INSERT INTO industry_taxonomy(industry_key,display_label) VALUES('runtime','Runtime')").run(),
    (db:Database.Database)=>db.prepare("UPDATE inofit_offers SET version_row_version=1").run(),
    (db:Database.Database)=>db.prepare("UPDATE capability_definitions SET relevance_signals_json='[\"divergent\"]' WHERE id=(SELECT MIN(id) FROM capability_definitions)").run(),
    (db:Database.Database)=>{db.pragma("foreign_keys=OFF");db.prepare("INSERT INTO p3_analysis VALUES(99,999999)").run();}
  ];
  for(const mutate of mutations){const fixture=createCorrectiveFixture({oldApplied:true,historicalDebt:true});try{const db=new Database(fixture.source);mutate(db);db.close();const before=fs.readFileSync(fixture.source);await assert.rejects(applyDigitalTransformationCorrectiveAuthoritative(options(fixture.source)));assert.deepEqual(fs.readFileSync(fixture.source),before);assert.equal(correctiveMarker(fixture.source),0);}finally{fixture.cleanup();}}
});

test("rehearsal failure and concurrent source change prevent authoritative mutation",async()=>{
  const rehearsal=createCorrectiveFixture({oldApplied:true,historicalDebt:true});
  try{const before=fs.readFileSync(rehearsal.source);await assert.rejects(applyDigitalTransformationCorrectiveAuthoritative({...options(rehearsal.source),afterRehearsalForTesting:(db)=>{db.pragma("foreign_keys=OFF");db.prepare("INSERT INTO transformation_initiatives(map_version_id,initiative_key,title,rationale) VALUES(999,'x','x','x')").run();}}),hasCode("DT_R2_REHEARSAL_FAILED"));assert.deepEqual(fs.readFileSync(rehearsal.source),before);assert.equal(correctiveMarker(rehearsal.source),0);}finally{rehearsal.cleanup();}
  const concurrent=createCorrectiveFixture({oldApplied:true,historicalDebt:true});
  try{await assert.rejects(applyDigitalTransformationCorrectiveAuthoritative({...options(concurrent.source),beforeConcurrentCheckForTesting:()=>{const stat=fs.statSync(concurrent.source);fs.utimesSync(concurrent.source,stat.atime,new Date(stat.mtimeMs+5000));}}),hasCode("DT_R2_SOURCE_CHANGED_DURING_PREFLIGHT"));assert.equal(correctiveMarker(concurrent.source),0);}finally{concurrent.cleanup();}
});

test("post-commit audit failure retains recovery backup and never auto-restores",async()=>{
  const fixture=createCorrectiveFixture({oldApplied:true,historicalDebt:true});
  let recovery="";
  try{await assert.rejects(applyDigitalTransformationCorrectiveAuthoritative({...options(fixture.source),postApplyAuditFailureForTesting:true}),(error:unknown)=>{assert(error instanceof DigitalTransformationCorrectiveAuthoritativeApplyError);assert.equal(error.code,"DT_R2_POST_APPLY_VERIFICATION_FAILED");recovery=String(error.recoveryBackupPath||"");return true;});assert.equal(correctiveMarker(fixture.source),1);assert.equal(fs.existsSync(recovery),true);assert.equal(auditDigitalTransformationPostApplication({sourceDb:fixture.source,repositoryRoot}).status,"PASS_WITH_PREEXISTING_FK_DEBT");}
  finally{if(recovery){for(const suffix of ["","-wal","-shm"])fs.rmSync(`${recovery}${suffix}`,{force:true});fs.rmSync(path.dirname(recovery),{recursive:true,force:true});}fixture.cleanup();}
});

test("apply implementation has no global database or global migrate dependency",()=>{const source=fs.readFileSync(path.resolve(__dirname,"../scripts/digitalTransformationCorrectiveAuthoritativeApply.ts"),"utf8");assert.doesNotMatch(source,/from ["']\.\.\/db["']/);assert.doesNotMatch(source,/\bmigrate\s*\(/);assert.match(source,/readonly:true/);assert.match(source,/db\.backup\(/);});

function correctiveMarker(source:string){const db=new Database(source,{readonly:true});try{return Number((db.prepare("SELECT COUNT(*) AS count FROM schema_migrations WHERE id='2026-08-13-digital-transformation-data-foundation-corrective-v1'").get() as {count:number}).count);}finally{db.close();}}
function hasCode(code:string){return(error:unknown)=>error instanceof DigitalTransformationCorrectiveAuthoritativeApplyError&&error.code===code;}
