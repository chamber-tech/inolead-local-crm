import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import express from "express";
import Database from "better-sqlite3";
import { migrateBattlefieldsCommandSafety } from "../db/battlefieldsCommandSafetyMigration";
import { migrateDigitalTransformationDataFoundationCorrective } from "../db/digitalTransformationDataFoundationCorrectiveMigration";
import { createDigitalTransformationInoFitAdoptionCommands, DigitalTransformationInoFitAdoptionError } from "../services/digitalTransformationInoFitAdoption.commands";
import { createDigitalTransformationInoFitAdoptionRouter } from "../routes/digitalTransformationInoFitAdoption.routes";
import { createDigitalTransformationRuntimeService } from "../services/digitalTransformationRuntime.service";
import { createInofitOffersRepo } from "../db/repositories/inofitOffers.repo";
import { opportunityInoFitAdoptionCommandSchema } from "../schemas/digitalTransformationInoFitAdoption.schemas";
import { createApiErrorHandler } from "../utils/errors";
import { createCorrectiveFixture } from "./digitalTransformationCorrectiveTestFixture";

const actor={type:"local_user" as const,id:"operator-1",label:"Local operator",sourceSurface:"api" as const,commandSource:"test" as const};

test("new parent adoption is one-click, exact, versioned, materialized, evidenced, and side-effect free",withFixture(({db})=>{
  seedSource(db);const commands=createDigitalTransformationInoFitAdoptionCommands(db),before=frozen(db),input=adopt("adopt-1",absent());
  assert.throws(()=>commands.adopt(1,{...input,confirmation:{confirmed:false,level:"one_click"}}),code("CONFIRMATION_REQUIRED"));
  assert.throws(()=>commands.adopt(1,{...input,confirmation:{confirmed:true,level:"strong"}}),code("CONFIRMATION_LEVEL_MISMATCH"));
  const result=commands.adopt(1,input),versionId=Number(result.outcome.versionId),parentId=Number(result.outcome.inofitOfferId);
  assert.equal(result.resultCode,"OPPORTUNITY_INOFIT_ADOPTED");
  assert.deepEqual(row(db,"SELECT scope_type,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version FROM inofit_offers WHERE id=?",parentId),
    {scope_type:"opportunity",company_id:1,opportunity_id:1,offer:"Reviewed opportunity fit",confidence:"high",status:"active",current_version_id:versionId,version_row_version:1});
  const version=row(db,`SELECT version_number,parent_version_id,offer,confidence,map_version_id,initiative_id,strategy_version_id,
    capability_library_version_id,playbook_version_id,source_opportunity_inofit_version_id,opportunity_id,created_by FROM inofit_offer_versions WHERE id=?`,versionId);
  assert.deepEqual(version,{version_number:1,parent_version_id:null,offer:"Reviewed opportunity fit",confidence:"high",map_version_id:1,initiative_id:1,strategy_version_id:1,capability_library_version_id:1,playbook_version_id:1,source_opportunity_inofit_version_id:null,opportunity_id:1,created_by:"operator-1"});
  const evidence=JSON.parse(String(scalar(db,"SELECT evidence_snapshot_json FROM inofit_offer_versions WHERE id=1")));
  assert.equal(evidence.length,1);assert.equal(evidence[0].claimId,1);assert.equal(evidence[0].excerpt,"Bounded evidence");
  const provenance=JSON.parse(String(scalar(db,"SELECT provenance_json FROM inofit_offer_versions WHERE id=1")));
  assert.deepEqual(Object.keys(provenance).sort(),["adoptedStrategyVersionId","capabilityLibraryVersionId","commandSource","initiativeId","mapVersionId","playbookVersionId","promotionId","promotionStrategyVersionId","source"].sort());
  assert.deepEqual(frozen(db),{...before,parents:before.parents+1,versions:before.versions+1,audits:before.audits+1});
}));

test("promotion scope and reviewed or superseded exact Map lifecycle are enforced",withFixture(({db})=>{
  seedSource(db);const commands=createDigitalTransformationInoFitAdoptionCommands(db);
  assert.throws(()=>commands.adopt(1,{...adopt("missing-promotion",absent()),payload:{...adopt("x",absent()).payload,promotionId:999},expectedState:{...adopt("x",absent()).expectedState,promotionId:999}}),code("INITIATIVE_PROMOTION_NOT_FOUND"));
  assert.throws(()=>commands.adopt(2,adopt("wrong-opportunity",absent())),code("PROMOTION_SCOPE_MISMATCH"));
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='superseded' WHERE id=1").run();
  assert.equal(commands.adopt(1,adopt("superseded",absent())).resultCode,"OPPORTUNITY_INOFIT_ADOPTED");
}));

test("draft and archived Maps and malformed exact Promotion chains are rejected",withFixture(({db})=>{
  seedSource(db);const commands=createDigitalTransformationInoFitAdoptionCommands(db);
  for(const lifecycle of ["draft","archived"]){db.prepare("UPDATE company_transformation_map_versions SET lifecycle=? WHERE id=1").run(lifecycle);assert.throws(()=>commands.adopt(1,adopt(`map-${lifecycle}`,absent())),code("MAP_NOT_ELIGIBLE_FOR_ADOPTION"));}
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='reviewed' WHERE id=1").run();db.pragma("foreign_keys=OFF");db.prepare("DROP TRIGGER IF EXISTS trg_dt_corrective_promotion_update_guard").run();db.prepare("UPDATE transformation_initiative_opportunity_links SET company_id=2 WHERE id=1").run();db.pragma("foreign_keys=ON");
  assert.throws(()=>commands.adopt(1,adopt("scope-corrupt",absent())),code("PROMOTION_SCOPE_MISMATCH"));
}));

test("current reviewed direct_customer Strategy and exact CAS are required, including newer current Strategy",withFixture(({db})=>{
  seedSource(db);const commands=createDigitalTransformationInoFitAdoptionCommands(db);
  db.prepare("DELETE FROM opportunity_commercial_strategies").run();assert.throws(()=>commands.adopt(1,adopt("strategy-absent",absent())),code("STRATEGY_REVIEW_REQUIRED"));
  db.prepare("INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id,row_version) VALUES(1,1,1)").run();
  for(const value of ["unknown","partner_reseller","investor","strategic_relationship"]){db.prepare("UPDATE opportunity_commercial_strategy_versions SET strategy=? WHERE id=1").run(value);assert.throws(()=>commands.adopt(1,adopt(`strategy-${value}`,absent())),code("STRATEGY_REVIEW_REQUIRED"));}
  db.prepare("UPDATE opportunity_commercial_strategy_versions SET strategy='direct_customer'").run();
  assert.throws(()=>commands.adopt(1,{...adopt("stale-strategy",absent()),expectedState:{...adopt("x",absent()).expectedState,strategyCurrentVersionId:999}}),code("STALE_TRANSFORMATION_STATE"));
  db.prepare(`INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reviewed_by,reviewed_at) VALUES(2,1,2,'direct_customer','reviewed','operator','2026-08-13')`).run();
  db.prepare("UPDATE opportunity_commercial_strategies SET current_version_id=2,row_version=2 WHERE opportunity_id=1").run();
  const result=commands.adopt(1,adopt("newer-strategy",absent(),2,2));assert.equal(result.outcome.strategyVersionId,2);
  const provenance=JSON.parse(String(scalar(db,"SELECT provenance_json FROM inofit_offer_versions WHERE id=?",result.outcome.versionId)));assert.equal(provenance.promotionStrategyVersionId,1);assert.equal(provenance.adoptedStrategyVersionId,2);
}));

test("legacy unversioned parent keeps identity, fabricates no history, and adopts Version 1",withFixture(({db})=>{
  seedSource(db);db.prepare(`INSERT INTO inofit_offers(id,scope_type,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version)
    VALUES(2,'opportunity',1,1,'Legacy offer','legacy','active',NULL,0)`).run();
  const result=createDigitalTransformationInoFitAdoptionCommands(db).adopt(1,adopt("legacy",existingParent(2,null,0)));
  assert.equal(result.outcome.inofitOfferId,2);assert.equal(result.outcome.versionNumber,1);assert.equal(count(db,"inofit_offer_versions"),1);
  assert.equal(scalar(db,"SELECT offer FROM inofit_offers WHERE id=2"),"Reviewed opportunity fit");
}));

test("governed parent appends Version 2, preserves Version 1, and increments CAS once",withFixture(({db})=>{
  seedSource(db);const commands=createDigitalTransformationInoFitAdoptionCommands(db),first=commands.adopt(1,adopt("v1",absent()));
  const firstRow=JSON.stringify(row(db,"SELECT * FROM inofit_offer_versions WHERE id=?",first.outcome.versionId));
  const secondInput=adopt("v2",existingParent(Number(first.outcome.inofitOfferId),Number(first.outcome.versionId),1));secondInput.payload.offer="Second reviewed fit";
  const second=commands.adopt(1,secondInput);
  assert.equal(second.outcome.versionNumber,2);assert.equal(second.outcome.previousVersionId,first.outcome.versionId);
  assert.equal(scalar(db,"SELECT parent_version_id FROM inofit_offer_versions WHERE id=?",second.outcome.versionId),first.outcome.versionId);
  assert.equal(JSON.stringify(row(db,"SELECT * FROM inofit_offer_versions WHERE id=?",first.outcome.versionId)),firstRow);
  assert.equal(scalar(db,"SELECT version_row_version FROM inofit_offers WHERE id=?",first.outcome.inofitOfferId),2);
}));

test("stale parent state and governed corruption fail without partial Version",withFixture(({db})=>{
  seedSource(db);db.prepare(`INSERT INTO inofit_offers(id,scope_type,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version) VALUES(2,'opportunity',1,1,'','','active',NULL,0)`).run();
  const commands=createDigitalTransformationInoFitAdoptionCommands(db),before=count(db,"inofit_offer_versions");
  assert.throws(()=>commands.adopt(1,adopt("stale-parent",existingParent(999,null,0))),code("STALE_TRANSFORMATION_STATE"));assert.equal(count(db,"inofit_offer_versions"),before);
  db.prepare("INSERT INTO inofit_offer_versions(inofit_offer_id,version_number) VALUES(2,1)").run();
  assert.throws(()=>commands.adopt(1,adopt("orphan-history",existingParent(2,null,0))),code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("materialization drift and cross-parent/current scope corruption are rejected",withFixture(({db})=>{
  seedSource(db);const commands=createDigitalTransformationInoFitAdoptionCommands(db),first=commands.adopt(1,adopt("base",absent())),parent=Number(first.outcome.inofitOfferId),version=Number(first.outcome.versionId);
  db.prepare("UPDATE inofit_offers SET offer='drift' WHERE id=?").run(parent);
  assert.throws(()=>commands.adopt(1,adopt("drift",existingParent(parent,version,1))),code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("null current pointer with non-zero CAS is rejected by schema, C1, and C4 without repair",withFixture(({db})=>{
  seedSource(db);db.prepare(`INSERT INTO inofit_offers(id,scope_type,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version)
    VALUES(2,'opportunity',1,1,'legacy','legacy','active',NULL,5)`).run();
  assert.equal(opportunityInoFitAdoptionCommandSchema.safeParse(adopt("invalid-null-cas-schema",existingParent(2,null,5))).success,false);
  assertCorruptionRejected(db,2,"invalid-null-cas",existingParent(2,null,0));
}));

test("non-null current pointer with zero CAS is rejected by schema, C1, and C4 without repair",withFixture(({db})=>{
  seedSource(db);const governed=governedParent(db,"zero-cas-base");db.prepare("UPDATE inofit_offers SET version_row_version=0 WHERE id=?").run(governed.parentId);
  assert.equal(opportunityInoFitAdoptionCommandSchema.safeParse(adopt("invalid-pointer-cas-schema",existingParent(governed.parentId,governed.versionId,0))).success,false);
  assertCorruptionRejected(db,governed.parentId,"invalid-pointer-cas",existingParent(governed.parentId,governed.versionId,1));
}));

test("current pointer to another parent Version is rejected by C1 and C4 without repair",withFixture(({db})=>{
  seedSource(db);const governed=governedParent(db,"cross-parent-base");
  withForeignKeysOff(db,()=>{
    db.prepare(`INSERT INTO inofit_offer_versions(id,inofit_offer_id,version_number,offer,confidence,map_version_id,initiative_id,strategy_version_id,
      capability_library_version_id,playbook_version_id,source_opportunity_inofit_version_id,opportunity_id) VALUES(50,1,1,'Reviewed opportunity fit','high',1,1,1,1,1,NULL,1)`).run();
    db.prepare("UPDATE inofit_offers SET current_version_id=50 WHERE id=?").run(governed.parentId);
  });
  assertCorruptionRejected(db,governed.parentId,"cross-parent-current",existingParent(governed.parentId,50,1));
}));

test("current Version from another Opportunity is rejected by C1 and C4 without repair",withFixture(({db})=>{
  seedSource(db);const governed=governedParent(db,"cross-opportunity-base");
  corruptVersion(db,"UPDATE inofit_offer_versions SET opportunity_id=2 WHERE id=?",governed.versionId);
  assertCorruptionRejected(db,governed.parentId,"cross-opportunity-current",existingParent(governed.parentId,governed.versionId,1));
}));

test("current Version with wrong Initiative and Map relation is rejected by C1 and C4 without repair",withFixture(({db})=>{
  seedSource(db);const governed=governedParent(db,"initiative-map-base");seedAlternateMap(db);
  corruptVersion(db,"UPDATE inofit_offer_versions SET initiative_id=2 WHERE id=?",governed.versionId);
  assertCorruptionRejected(db,governed.parentId,"initiative-map-corrupt",existingParent(governed.parentId,governed.versionId,1));
}));

test("current Version Strategy from another Opportunity is rejected by C1 and C4 without repair",withFixture(({db})=>{
  seedSource(db);const governed=governedParent(db,"strategy-scope-base");seedOtherOpportunityStrategy(db);
  corruptVersion(db,"UPDATE inofit_offer_versions SET strategy_version_id=2 WHERE id=?",governed.versionId);
  assertCorruptionRejected(db,governed.parentId,"strategy-scope-corrupt",existingParent(governed.parentId,governed.versionId,1));
}));

test("current Version Map Library and Playbook provenance mismatch is rejected by C1 and C4 without repair",withFixture(({db})=>{
  seedSource(db);const governed=governedParent(db,"library-playbook-base");seedAlternateLibraryPlaybook(db);
  corruptVersion(db,"UPDATE inofit_offer_versions SET capability_library_version_id=2,playbook_version_id=2 WHERE id=?",governed.versionId);
  assertCorruptionRejected(db,governed.parentId,"library-playbook-corrupt",existingParent(governed.parentId,governed.versionId,1));
}));

test("opportunity-scope current Version source pointer is rejected by C1 and C4 without repair",withFixture(({db})=>{
  seedSource(db);const governed=governedParent(db,"source-version-base");
  withForeignKeysOff(db,()=>db.prepare("UPDATE inofit_offer_versions SET source_opportunity_inofit_version_id=? WHERE id=?").run(governed.versionId,governed.versionId));
  assertCorruptionRejected(db,governed.parentId,"source-version-corrupt",existingParent(governed.parentId,governed.versionId,1));
}));

test("corrupt Promotion historical Strategy scope is rejected before Version or provenance insertion",withFixture(({db})=>{
  seedSource(db);seedOtherOpportunityStrategy(db);corruptPromotion(db,"UPDATE transformation_initiative_opportunity_links SET strategy_version_id=2 WHERE id=1");
  const before=corruptionState(db,null);
  assert.throws(()=>createDigitalTransformationInoFitAdoptionCommands(db).adopt(1,adopt("promotion-strategy-corrupt",absent())),code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.deepEqual(corruptionState(db,null),before);
}));

test("idempotency replays before later parent, Strategy, and Map state and conflicts on changed offer",withFixture(({db})=>{
  seedSource(db);const commands=createDigitalTransformationInoFitAdoptionCommands(db),input=adopt("replay",absent()),first=commands.adopt(1,input);
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='archived' WHERE id=1").run();db.prepare("UPDATE opportunity_commercial_strategy_versions SET strategy='unknown' WHERE id=1").run();
  assert.equal(commands.adopt(1,input).target.id,first.target.id);assert.equal(commands.adopt(1,input).replayed,true);assert.equal(count(db,"inofit_offer_versions"),1);assert.equal(count(db,"battlefield_command_audit"),1);
  assert.throws(()=>commands.adopt(1,{...input,payload:{...input.payload,offer:"Changed"}}),code("IDEMPOTENCY_CONFLICT"));
}));

test("failure after Version insert rolls back new parent, Version, pointer, CAS, and audit",withFixture(({db})=>{
  seedSource(db);const before=frozen(db),commands=createDigitalTransformationInoFitAdoptionCommands(db,{afterVersionInsert:()=>{throw new Error("injected");}});
  assert.throws(()=>commands.adopt(1,adopt("rollback",absent())),code("INOFIT_ADOPTION_FAILED"));assert.deepEqual(frozen(db),before);
}));

test("legacy writer preserves governed current materialization and still updates ungoverned parents",withFixture(({db})=>{
  seedSource(db);const repo=createInofitOffersRepo(db);let result=repo.upsertOpportunity(1,"Legacy","low");assert.equal(result.governedCurrentPreserved,false);
  assert.equal(scalar(db,"SELECT offer FROM inofit_offers WHERE id=?",result.id),"Legacy");
  assert.deepEqual(row(db,"SELECT id,current_version_id currentVersionId,version_row_version versionRowVersion,status FROM inofit_offers WHERE id=?",result.id),{id:result.id,currentVersionId:null,versionRowVersion:0,status:"active"});
  const adopted=createDigitalTransformationInoFitAdoptionCommands(db).adopt(1,adopt("govern",existingParent(result.id,null,0)));
  const snapshot=JSON.stringify(row(db,"SELECT offer,confidence,current_version_id,version_row_version FROM inofit_offers WHERE id=?",result.id));
  result=repo.upsertOpportunity(1,"Generated overwrite","bad");assert.equal(result.governedCurrentPreserved,true);
  assert.equal(JSON.stringify(row(db,"SELECT offer,confidence,current_version_id,version_row_version FROM inofit_offers WHERE id=?",result.id)),snapshot);assert.equal(adopted.outcome.versionId,1);
}));

test("C1 planning returns exact adopted Map/Initiative and retains it after Company Map advances",withFixture(({db})=>{
  seedSource(db);const result=createDigitalTransformationInoFitAdoptionCommands(db).adopt(1,adopt("planning",absent())),runtime=createDigitalTransformationRuntimeService(db);
  let planning=runtime.planningContext(1);assert.equal(planning.opportunityInoFitVersion?.id,result.outcome.versionId);assert.equal(planning.selectedInitiative?.id,1);assert.equal(planning.map?.id,1);assert.equal(planning.proposalVersion,null);
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='superseded' WHERE id=1").run();db.prepare("UPDATE company_transformation_maps SET current_reviewed_version_id=NULL WHERE id=1").run();
  planning=runtime.planningContext(1);assert.equal(planning.map?.id,1);assert.equal(planning.map?.status,"superseded");assert.equal(planning.selectedInitiative?.id,1);
}));

test("HTTP and static boundaries prove one route, typed errors, truthful legacy callers, and no prohibited side effects",withFixture(async({db})=>{
  seedSource(db);const logs:unknown[][]=[],app=express();app.use(express.json());app.use("/api",createDigitalTransformationInoFitAdoptionRouter(db));app.use(createApiErrorHandler((...items:any[])=>{logs.push(items);return null as any;}));
  const server=app.listen(0);try{const address=server.address();if(!address||typeof address==="string")throw new Error("server");const base=`http://127.0.0.1:${address.port}`;
    const invalid=await fetch(`${base}/api/digital-transformation/opportunities/nope/inofit/adopt`,request(adopt("invalid",absent())));assert.equal(invalid.status,400);assert.equal((await invalid.json()).error.code,"INVALID_IDENTIFIER");
    const success=await fetch(`${base}/api/digital-transformation/opportunities/1/inofit/adopt`,request(adopt("http",absent())));assert.equal(success.status,200);assert.equal(logs.length,0);
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
  const route=source("../routes/digitalTransformationInoFitAdoption.routes"),service=source("../services/digitalTransformationInoFitAdoption.commands"),store=source("../db/repositories/digitalTransformationInoFitAdoption.store");
  assert.equal((route.match(/router\.post\(/g)||[]).length,1);for(const value of[route,service,store])assert.doesNotMatch(value,/Azure|Gemini|Vertex|Bedrock|providerRouter|CREATE TABLE|ALTER TABLE|CREATE INDEX|schema_migrations|INSERT INTO communication_events|INSERT INTO battlefields|UPDATE opportunities/i);
  for(const value of[source("../services/accountAutomation.service"),source("../routes/leads.routes")]){assert.match(value,/governedCurrentPreserved/);assert.match(value,/pending_confirmation/);assert.match(value,/Explicit reviewed adoption is required/);}
}));

function withFixture(run:(context:{db:Database.Database})=>void|Promise<void>){return async()=>{const fixture=createCorrectiveFixture(),db=new Database(fixture.source);db.pragma("foreign_keys=ON");migrateDigitalTransformationDataFoundationCorrective(db);migrateBattlefieldsCommandSafety(db);db.exec("ALTER TABLE sales_artifacts ADD COLUMN current_version_id INTEGER");try{await run({db});}finally{db.close();fixture.cleanup();}};}
function seedSource(db:Database.Database){db.exec(`UPDATE capability_library_versions SET lifecycle='active' WHERE id=1;
  INSERT OR IGNORE INTO industry_taxonomy(id,industry_key,display_label) VALUES(1,'technology','Technology');
  INSERT INTO company_industry_classification_versions(id,company_id,version_number,industry_id,review_state,source,reviewed_by,reviewed_at) VALUES(1,1,1,1,'reviewed','manual_review','operator','2026-08-13');
  INSERT INTO company_industry_classifications(company_id,current_reviewed_version_id,row_version) VALUES(1,1,1);
  INSERT INTO industry_playbook_versions(id,industry_id,version_number,label,lifecycle,capability_library_version_id) VALUES(1,1,1,'Playbook','active',1);
  INSERT INTO company_transformation_maps(id,company_id,current_reviewed_version_id,row_version) VALUES(1,1,NULL,1);
  INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id,reviewed_by,reviewed_at) VALUES(1,1,1,1,'reviewed',1,1,1,'operator','2026-08-13');
  UPDATE company_transformation_maps SET current_reviewed_version_id=1 WHERE id=1;
  INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale,status) VALUES(1,1,'candidate','Candidate','Rationale','candidate');
  INSERT INTO transformation_claims(id,map_version_id,initiative_id,claim_key,claim_type,statement,confidence_context) VALUES(1,1,1,'claim','fact','Bounded statement','high');
  INSERT INTO transformation_claim_evidence(id,claim_id,source_evidence_id,source_type_snapshot,title_snapshot,excerpt_snapshot,confidence_snapshot,content_hash) VALUES(1,1,1,'company_site','Evidence title','Bounded evidence','high','hash');
  INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reviewed_by,reviewed_at) VALUES(1,1,1,'direct_customer','reviewed','operator','2026-08-13');
  INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id,row_version) VALUES(1,1,1);
  INSERT INTO transformation_initiative_opportunity_links(id,initiative_id,map_version_id,company_id,opportunity_id,strategy_version_id,link_type,action_reason,idempotency_key) VALUES(1,1,1,1,1,1,'linked_existing','Promotion','promotion-source');`);}
function adopt(key:string,parent:ReturnType<typeof absent>|ReturnType<typeof existingParent>,strategyVersion=1,strategyRow=1){return{idempotencyKey:key,actor,confirmation:{confirmed:true,level:"one_click" as const},expectedState:{promotionId:1,strategyCurrentVersionId:strategyVersion,strategyRowVersion:strategyRow,parent},payload:{promotionId:1,offer:"Reviewed opportunity fit",confidence:"high"},reason:"Explicit reviewed adoption"};}
function absent(){return{exists:false,inofitOfferId:null,currentVersionId:null,versionRowVersion:0,status:null};}
function existingParent(id:number,current:number|null,rowVersion:number){return{exists:true,inofitOfferId:id,currentVersionId:current,versionRowVersion:rowVersion,status:"active" as const};}
function governedParent(db:Database.Database,key:string){const result=createDigitalTransformationInoFitAdoptionCommands(db).adopt(1,adopt(key,absent()));return{parentId:Number(result.outcome.inofitOfferId),versionId:Number(result.outcome.versionId)};}
function assertCorruptionRejected(db:Database.Database,parentId:number,key:string,parent:ReturnType<typeof existingParent>){
  const before=corruptionState(db,parentId),expected="DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION";
  assert.throws(()=>createDigitalTransformationRuntimeService(db).planningContext(1),errorCode(expected));
  assert.deepEqual(corruptionState(db,parentId),before);
  assert.throws(()=>createDigitalTransformationInoFitAdoptionCommands(db).adopt(1,adopt(key,parent)),code(expected));
  assert.deepEqual(corruptionState(db,parentId),before);
}
function corruptionState(db:Database.Database,parentId:number|null){return{
  parent:parentId===null?null:row(db,"SELECT offer,confidence,current_version_id,version_row_version,status,company_id,opportunity_id FROM inofit_offers WHERE id=?",parentId),
  versions:db.prepare("SELECT * FROM inofit_offer_versions ORDER BY id").all(),audits:count(db,"battlefield_command_audit")
};}
function withForeignKeysOff(db:Database.Database,work:()=>void){db.pragma("foreign_keys=OFF");try{work();}finally{db.pragma("foreign_keys=ON");}}
function corruptVersion(db:Database.Database,sql:string,...params:unknown[]){withForeignKeysOff(db,()=>{db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_inofit_version_update_guard");db.prepare(sql).run(...params);});}
function corruptPromotion(db:Database.Database,sql:string,...params:unknown[]){withForeignKeysOff(db,()=>{db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_promotion_update_guard");db.prepare(sql).run(...params);});}
function seedOtherOpportunityStrategy(db:Database.Database){db.prepare(`INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reviewed_by,reviewed_at)
  VALUES(2,2,1,'direct_customer','reviewed','operator','2026-08-13')`).run();}
function seedAlternateMap(db:Database.Database){db.exec(`INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,parent_version_id,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id)
  VALUES(2,1,1,2,1,'superseded',1,1,1);
  INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale,status) VALUES(2,2,'other','Other','Other rationale','candidate');`);}
function seedAlternateLibraryPlaybook(db:Database.Database){db.exec(`INSERT INTO capability_library_versions(id,version_number,label,lifecycle) VALUES(2,2,'Other Library','deprecated');
  INSERT INTO industry_playbook_versions(id,industry_id,version_number,label,lifecycle,capability_library_version_id) VALUES(2,1,2,'Other Playbook','deprecated',2);`);}
function frozen(db:Database.Database){return{parents:countWhere(db,"inofit_offers","scope_type='opportunity'"),versions:count(db,"inofit_offer_versions"),audits:count(db,"battlefield_command_audit"),events:count(db,"communication_events"),actions:count(db,"action_requests"),attempts:count(db,"action_request_attempts"),battlefields:count(db,"battlefields"),artifacts:count(db,"sales_artifacts"),artifactVersions:count(db,"artifact_versions"),stage:scalar(db,"SELECT stage FROM opportunities WHERE id=1"),status:scalar(db,"SELECT status FROM opportunities WHERE id=1")};}
function count(db:Database.Database,table:string){return Number((db.prepare(`SELECT COUNT(*) value FROM ${table}`).get()as any).value);}function countWhere(db:Database.Database,table:string,where:string){return Number((db.prepare(`SELECT COUNT(*) value FROM ${table} WHERE ${where}`).get()as any).value);}function scalar(db:Database.Database,sql:string,...params:unknown[]){const value=db.prepare(sql).get(...params)as Record<string,unknown>;return value[Object.keys(value)[0]];}function row(db:Database.Database,sql:string,...params:unknown[]){return db.prepare(sql).get(...params);}function code(expected:string){return(error:unknown)=>error instanceof DigitalTransformationInoFitAdoptionError&&error.code===expected;}function request(body:unknown){return{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(body)};}function source(modulePath:string){return fs.readFileSync(require.resolve(modulePath),"utf8");}
function errorCode(expected:string){return(error:unknown)=>Boolean(error&&typeof error==="object"&&"code" in error&&(error as {code?:unknown}).code===expected);}
