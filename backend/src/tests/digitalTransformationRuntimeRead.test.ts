import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import test from "node:test";
import express from "express";
import Database from "better-sqlite3";
import { createDigitalTransformationRouter } from "../routes/digitalTransformation.routes";
import { createDigitalTransformationRuntimeService,DigitalTransformationRuntimeError } from "../services/digitalTransformationRuntime.service";
import { createApiErrorHandler } from "../utils/errors";
import { createCorrectiveFixture } from "./digitalTransformationCorrectiveTestFixture";

test("seed-only reads expose draft v1, typed exact semantics, bounded pagination, and no active authority",withFixture(({db})=>{
  const service=createDigitalTransformationRuntimeService(db),before=state(db);
  assert.deepEqual(service.activeCapabilityLibrary(),{active:null});
  const versions=service.capabilityLibraryVersions({pageSize:500});assert.equal(versions.pageSize,50);assert.equal(versions.total,1);assert.equal(versions.items[0].status,"draft");
  const detail=service.capabilityLibraryVersion(versions.items[0].id);assert.equal(detail.capabilities.length,12);assert(detail.capabilities.every(item=>item.relevanceSignals.length&&item.appropriateOutcomes.length&&item.evidenceSensitiveClaims.length));
  assertNoPersistenceJson({versions,detail});assert.equal(state(db),before);
}));

test("Industry and Company classification distinguish legacy text, no review, and reviewed unknown",withFixture(({db,seed})=>{
  const service=createDigitalTransformationRuntimeService(db);
  assert.equal(service.industries().total,0);const absent=service.classification(1);assert.equal(absent.legacyIndustryText,"legacy");assert.equal(absent.currentReviewed,null);assert.equal(absent.requiresReview,true);
  seed.industryGraph(true);const reviewed=service.classification(1);assert.equal(reviewed.currentReviewed?.industry,null);assert.equal(reviewed.requiresReview,false);
  assert.equal(service.industries().total,1);assertNoPersistenceJson(reviewed);
}));

test("reviewed Industry uses the exact unequal taxonomy ID and broken non-null taxonomy references fail safely",withFixture(({db,seed})=>{
  seed.industryGraph(false);const service=createDigitalTransformationRuntimeService(db),reviewed=service.classification(1);
  assert.equal(reviewed.currentReviewed?.versionId,1);assert.equal(reviewed.currentReviewed?.industry?.id,7);assert.notEqual(reviewed.currentReviewed?.versionId,reviewed.currentReviewed?.industry?.id);
  db.pragma("foreign_keys=OFF");db.prepare("UPDATE company_industry_classification_versions SET industry_id=999 WHERE id=1").run();db.pragma("foreign_keys=ON");
  assert.throws(()=>service.classification(1),contractViolation);
}));

test("Playbooks are exact-Industry scoped and parse every persisted array into typed fields",withFixture(({db,seed})=>{
  seed.industryGraph(false);const service=createDigitalTransformationRuntimeService(db),list=service.industryPlaybooks(7,{pageSize:99});
  assert.equal(list.pageSize,50);assert.equal(list.total,1);assert.equal(list.items[0].industry.id,7);assert.deepEqual(list.items[0].operatingModel,["distributed"]);assert.equal(list.items[0].capabilityRefs.length,1);
  db.prepare("INSERT INTO industry_taxonomy(id,industry_key,display_label) VALUES(8,'other','Other')").run();assert.equal(service.industryPlaybooks(8).total,0);assertNoPersistenceJson(list);
}));

test("Strategy preserves not-reviewed and reviewed unknown while rejecting a cross-scope current pointer",withFixture(({db,seed})=>{
  const service=createDigitalTransformationRuntimeService(db);assert.equal(service.strategy(1).authorityState,"not_reviewed");seed.strategy("unknown");
  const reviewed=service.strategy(1);assert.equal(reviewed.currentAuthority,"unknown");assert.equal(reviewed.authorityState,"reviewed");assert.equal(reviewed.requiresReview,false);
  db.pragma("foreign_keys=OFF");db.prepare("UPDATE opportunity_commercial_strategies SET current_version_id=2 WHERE opportunity_id=1").run();db.pragma("foreign_keys=ON");
  assert.throws(()=>service.strategy(1),(error:unknown)=>error instanceof DigitalTransformationRuntimeError&&error.code==="DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"&&!error.message.includes("PRIVATE"));
}));

test("Map detail is Company-scoped and presents typed Initiatives, exact Claim types, and bounded Evidence snapshots",withFixture(({db,seed})=>{
  seed.fullPlanning();const service=createDigitalTransformationRuntimeService(db),map=service.transformationMap(1,1);
  assert.equal(map.initiatives.length,2);assert.deepEqual(map.initiatives[0].dependencies,["data"]);assert.equal(map.initiatives[0].claims[0].claimType,"fact");assert.equal(map.initiatives[0].claims[0].evidence[0].excerpt,"bounded snapshot");assert(map.initiatives[0].claims[0].evidence[0].excerpt.length<=1000);assertNoPersistenceJson(map);
  assert.equal("confidence" in map.initiatives[0],false);assert.doesNotMatch(JSON.stringify(map.initiatives),/arbitraryNested|providerPayload/);
  assert.throws(()=>service.transformationMap(2,1),(error:unknown)=>error instanceof DigitalTransformationRuntimeError&&error.code==="TRANSFORMATION_MAP_NOT_FOUND");
}));

test("planning context never selects first/latest Initiative or Proposal without exact current provenance",withFixture(({db,seed})=>{
  seed.fullPlanning();const service=createDigitalTransformationRuntimeService(db),empty=service.planningContext(1);
  assert.equal(empty.selectedInitiative,null);assert.equal(empty.opportunityInoFitVersion,null);assert.equal(empty.proposalVersion,null);
  seed.currentInofit();const selected=service.planningContext(1);assert.equal(selected.selectedInitiative?.id,2);assert.equal(selected.opportunityInoFitVersion?.id,1);assert.equal(selected.proposalVersion,null);
  seed.proposal();const exact=service.planningContext(1);assert.deepEqual(exact.proposalVersion,{artifactId:1,versionId:1});
}));

test("current Opportunity InoFit retains its exact superseded Map and Initiative after Company current Map advances",withFixture(({db,seed})=>{
  seed.currentInofit();seed.advanceCurrentMap();const service=createDigitalTransformationRuntimeService(db),context=service.planningContext(1);
  assert.equal(context.map?.id,1);assert.equal(context.map?.status,"superseded");assert.equal(context.selectedInitiative?.id,2);assert.equal(context.opportunityInoFitVersion?.id,1);
  db.pragma("foreign_keys=OFF");db.prepare("UPDATE inofit_offer_versions SET map_version_id=2,initiative_id=2 WHERE id=1").run();db.pragma("foreign_keys=ON");
  assert.throws(()=>service.planningContext(1),contractViolation);
}));

test("current Opportunity InoFit refuses a cross-Company Map chain",withFixture(({db,seed})=>{
  seed.currentInofit();db.pragma("foreign_keys=OFF");db.exec(`INSERT INTO company_transformation_maps(id,company_id) VALUES(2,2);
    INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id) VALUES(3,2,2,1,'reviewed',1,1,1);
    UPDATE inofit_offer_versions SET map_version_id=3 WHERE id=1;`);db.pragma("foreign_keys=ON");
  assert.throws(()=>createDigitalTransformationRuntimeService(db).planningContext(1),contractViolation);
}));

test("BattleField context uses exact persisted identity and rejects invalid Lead-Opportunity mapping without repair",withFixture(({db,seed})=>{
  seed.fullPlanning();const service=createDigitalTransformationRuntimeService(db),context=service.battlefieldContext(1);assert.equal(context.battlefieldId,1);assert.equal(context.leadId,1);assert.equal(context.companyId,1);assert.equal(context.opportunityId,1);
  db.prepare("DELETE FROM opportunity_leads WHERE opportunity_id=1 AND lead_id=1").run();assert.throws(()=>service.battlefieldContext(1),(error:unknown)=>error instanceof DigitalTransformationRuntimeError&&error.code==="DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION");
}));

test("BattleField identity requires Lead, Company, Opportunity, exact Opportunity Company, and opportunity_leads",async()=>{
  const mutations=[
    "DELETE FROM leads WHERE id=1",
    "DELETE FROM companies WHERE id=1",
    "DELETE FROM opportunities WHERE id=1",
    "UPDATE opportunities SET company_id=2 WHERE id=1",
    "DELETE FROM opportunity_leads WHERE opportunity_id=1 AND lead_id=1"
  ];
  for(const sql of mutations)await withFixture(({db})=>{db.pragma("foreign_keys=OFF");db.exec(sql);db.pragma("foreign_keys=ON");assert.throws(()=>createDigitalTransformationRuntimeService(db).battlefieldContext(1),contractViolation);})();
});

test("actual API error handler preserves sanitized C1 500 without DB logging and keeps generic logging",withFixture(async({db})=>{
  db.prepare("UPDATE capability_definitions SET outputs_json='not-json' WHERE id=1").run();
  const logs:unknown[][]=[];const app=express();app.use(express.json());app.use("/api",createDigitalTransformationRouter(db));app.get("/generic",()=>{throw new Error("generic failure");});app.use(createApiErrorHandler((...args:any[])=>{logs.push(args);return null as any;}));
  const server=app.listen(0);try{const address=server.address();if(!address||typeof address==="string")throw new Error("Test server unavailable");
    const base=`http://127.0.0.1:${address.port}`;const corrupt=await fetch(`${base}/api/digital-transformation/capability-library/versions/1`);assert.equal(corrupt.status,500);const body=await corrupt.json();assert.equal(body.error.code,"DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION");assert.doesNotMatch(JSON.stringify(body),/not-json|outputs_json|\[object Object\]/);
    const missing=await fetch(`${base}/api/digital-transformation/playbooks/999`);assert.equal(missing.status,404);assert.equal((await missing.json()).error.code,"PLAYBOOK_NOT_FOUND");
    const bad=await fetch(`${base}/api/digital-transformation/playbooks/nope`);assert.equal(bad.status,400);assert.equal(logs.length,0);
    const generic=await fetch(`${base}/generic`);assert.equal(generic.status,400);assert.equal(logs.length,1);
  }finally{await new Promise<void>((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}
}));

test("all approved routes are GET-only reads with zero event/action mutation and no AI/provider dependency",withFixture(({db,seed})=>{
  seed.fullPlanning();const service=createDigitalTransformationRuntimeService(db),before=state(db),events=count(db,"communication_events"),actions=count(db,"action_requests");
  service.activeCapabilityLibrary();service.capabilityLibraryVersions();service.capabilityLibraryVersion(1);service.industries();service.industryPlaybooks(7);service.playbook(1);service.classification(1);service.transformationMaps(1);service.transformationMap(1,1);service.strategy(1);service.planningContext(1);service.battlefieldContext(1);
  assert.equal(state(db),before);assert.equal(count(db,"communication_events"),events);assert.equal(count(db,"action_requests"),actions);
  const routeSource=fs.readFileSync(require.resolve("../routes/digitalTransformation.routes"),"utf8"),serviceSource=fs.readFileSync(require.resolve("../services/digitalTransformationRuntime.service"),"utf8"),errorSource=fs.readFileSync(require.resolve("../utils/errors"),"utf8");
  const storeSource=fs.readFileSync(require.resolve("../db/repositories/digitalTransformation.store"),"utf8"),modelSource=fs.readFileSync(require.resolve("../domain/digitalTransformationRuntime.models"),"utf8");
  assert.equal((routeSource.match(/router\.get\(/g)||[]).length,12);assert.doesNotMatch(routeSource,/router\.(post|put|patch|delete)\(/);for(const source of[routeSource,serviceSource,storeSource])assert.doesNotMatch(source,/providers|Gemini|Azure|Bedrock|communication_events|action_requests|\bINSERT\b|\bUPDATE\b|\bDELETE\b|\bREPLACE\b|\.run\(/i);
  assert.doesNotMatch(modelSource,/Record<string,\s*unknown>|\bany\b|_json|\bprovenance\b|\bactor\b|\bprovider\b/i);assert.doesNotMatch(serviceSource,/ORDER BY[^\n]+LIMIT 1/i);
  assert.match(errorSource,/candidate\.name !== "DigitalTransformationRuntimeError"/);
}));

function withFixture(run:(context:{db:Database.Database;seed:ReturnType<typeof seeds>})=>void|Promise<void>){return async()=>{const fixture=createCorrectiveFixture();const db=new Database(fixture.source);db.pragma("foreign_keys=ON");db.exec("ALTER TABLE sales_artifacts ADD COLUMN current_version_id INTEGER");try{await run({db,seed:seeds(db)});}finally{db.close();fixture.cleanup();}};}
function seeds(db:Database.Database){let industryDone=false,strategyDone=false,planningDone=false,inofitDone=false,mapAdvanced=false;
  const industryGraph=(unknown=false)=>{if(industryDone)return;db.exec(`INSERT INTO industry_taxonomy(id,industry_key,display_label,description) VALUES(7,'technology','Technology','Reviewed taxonomy');
    INSERT INTO company_industry_classification_versions(id,company_id,version_number,industry_id,review_state,confidence_context,source,reviewed_at) VALUES(1,1,1,${unknown?"NULL":"7"},'reviewed','verified','manual','2026-08-13');
    INSERT INTO company_industry_classifications(company_id,current_reviewed_version_id) VALUES(1,1);
    INSERT INTO industry_playbook_versions(id,industry_id,version_number,label,lifecycle,capability_library_version_id,operating_model_json,transformation_layers_json,process_areas_json,bottleneck_hypotheses_json,maturity_signals_json,opportunity_patterns_json,system_layers_json,dependencies_json,exclusions_json,evidence_requirements_json,validation_questions_json,sequencing_json,examples_json) VALUES(1,7,1,'Technology v1','draft',1,'["distributed"]','["workflow"]','["service"]','["handoff"]','["manual"]','["portal"]','["integration"]','["review"]','[]','["evidence"]','["question"]','["first"]','["example"]');
    INSERT INTO industry_playbook_capabilities VALUES(1,1,1);`);industryDone=true;};
  const strategy=(value="direct_customer")=>{if(strategyDone)return;db.exec(`INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reason,source,reviewed_at) VALUES(1,1,1,'${value}','reviewed','Reviewed','manual','2026-08-13');
    INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state) VALUES(2,2,1,'unknown','reviewed');
    INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id) VALUES(1,1);`);strategyDone=true;};
  const fullPlanning=()=>{if(planningDone)return;industryGraph(false);strategy();db.exec(`INSERT INTO company_transformation_maps(id,company_id) VALUES(1,1);
    INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id,overall_confidence_json,unknowns_json,exclusions_json,evidence_snapshot_json,reviewed_at) VALUES(1,1,1,1,'reviewed',1,1,1,'{"label":"medium"}','["unknown"]','[]','[]','2026-08-13');
    UPDATE company_transformation_maps SET current_reviewed_version_id=1 WHERE id=1;
    INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale,priority,confidence_json,dependencies_json,unknowns_json,exclusions_json) VALUES(1,1,'first','First','Reason','high','{"arbitraryNested":{"providerPayload":"hidden"}}','["data"]','[]','[]');
    INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale,priority,confidence_json,dependencies_json,unknowns_json,exclusions_json) VALUES(2,1,'second','Second','Reason','medium','{}','[]','[]','[]');
    INSERT INTO transformation_initiative_capabilities VALUES(1,1,1,1);
    INSERT INTO transformation_claims(id,map_version_id,initiative_id,claim_key,claim_type,statement) VALUES(1,1,1,'fact','fact','Verified fact');
    INSERT INTO transformation_claims(id,map_version_id,initiative_id,claim_key,claim_type,statement) VALUES(2,1,2,'hypothesis','hypothesis','Hypothesis');
    INSERT INTO transformation_claims(id,map_version_id,initiative_id,claim_key,claim_type,statement) VALUES(3,1,NULL,'unknown','unknown','Unknown');
    INSERT INTO transformation_claim_evidence(id,claim_id,source_evidence_id,source_type_snapshot,title_snapshot,excerpt_snapshot,content_hash) VALUES(1,1,1,'company_site','Evidence','bounded snapshot','hash');`);planningDone=true;};
  const currentInofit=()=>{if(inofitDone)return;fullPlanning();db.exec(`INSERT INTO inofit_offers(id,scope_type,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version) VALUES(2,'opportunity',1,1,'Offer','medium','active',NULL,0);
    INSERT INTO inofit_offer_versions(id,inofit_offer_id,version_number,offer,confidence,map_version_id,initiative_id,strategy_version_id,capability_library_version_id,playbook_version_id,opportunity_id) VALUES(1,2,1,'Offer','medium',1,2,1,1,1,1);
    UPDATE inofit_offers SET current_version_id=1,version_row_version=1 WHERE id=2;`);inofitDone=true;};
  const advanceCurrentMap=()=>{if(mapAdvanced)return;currentInofit();db.exec(`UPDATE company_transformation_map_versions SET lifecycle='superseded' WHERE id=1;
    INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,parent_version_id,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id) VALUES(2,1,1,2,1,'reviewed',1,1,1);
    UPDATE company_transformation_maps SET current_reviewed_version_id=2 WHERE id=1;`);mapAdvanced=true;};
  const proposal=()=>{currentInofit();db.exec(`UPDATE sales_artifacts SET current_version_id=1 WHERE id=1;
    INSERT INTO artifact_version_transformation_provenance(artifact_version_id,artifact_id,opportunity_id,strategy_version_id,map_version_id,opportunity_inofit_version_id,capability_library_version_id,playbook_version_id,thesis_snapshot) VALUES(1,1,1,1,1,1,1,1,'Exact thesis');`);};
  return{industryGraph,strategy,fullPlanning,currentInofit,advanceCurrentMap,proposal};}
function count(db:Database.Database,table:string){return Number((db.prepare(`SELECT COUNT(*) count FROM ${table}`).get() as any).count);}
function state(db:Database.Database){return createHash("sha256").update(JSON.stringify({changes:(db.prepare("SELECT total_changes() changes").get() as any).changes,events:count(db,"communication_events"),actions:count(db,"action_requests"),markers:db.prepare("SELECT * FROM schema_migrations ORDER BY id").all()})).digest("hex");}
function assertNoPersistenceJson(value:unknown){const output=JSON.stringify(value);assert.doesNotMatch(output,/_[jJ]son|\[object Object\]/);}
function contractViolation(error:unknown){return error instanceof DigitalTransformationRuntimeError&&error.code==="DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"&&!/PRIVATE|not-json|\[object Object\]/.test(error.message);}
