import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import test from "node:test";
import Database from "better-sqlite3";
import {
  DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID,
  DigitalTransformationCorrectiveMigrationError,
  migrateDigitalTransformationDataFoundationCorrective
} from "../db/digitalTransformationDataFoundationCorrectiveMigration";
import { auditDigitalTransformationPostApplication } from "../scripts/digitalTransformationPostApplicationAudit";
import { createCorrectiveFixture } from "./digitalTransformationCorrectiveTestFixture";

test("old-applied drift is corrected once with only approved semantic data deltas", () => {
  const fixture=createCorrectiveFixture({oldApplied:true});
  try {
    const database=new Database(fixture.source);database.pragma("foreign_keys=ON");
    const beforeNonSemantic=digest(database,`SELECT id,library_version_id,capability_key,display_name,business_layer,problem_class,
      outputs_json,verified_capabilities_json,dependencies_json,exclusions_json,provenance_json,created_at FROM capability_definitions ORDER BY id`);
    const authorityBefore=digest(database,"SELECT * FROM leads ORDER BY id");
    const first=migrateDigitalTransformationDataFoundationCorrective(database);
    const firstState=digest(database,"SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY type,name")+
      digest(database,"SELECT * FROM capability_definitions ORDER BY id");
    const second=migrateDigitalTransformationDataFoundationCorrective(database);
    assert.deepEqual(first,second);
    assert.equal(first.correctiveMarkerCount,1);assert.equal(first.semanticExactMatchCount,12);assert.equal(first.triggerCount,13);
    assert.equal(digest(database,`SELECT id,library_version_id,capability_key,display_name,business_layer,problem_class,
      outputs_json,verified_capabilities_json,dependencies_json,exclusions_json,provenance_json,created_at FROM capability_definitions ORDER BY id`),beforeNonSemantic);
    assert.equal(digest(database,"SELECT * FROM leads ORDER BY id"),authorityBefore);
    assert.equal(digest(database,"SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY type,name")+
      digest(database,"SELECT * FROM capability_definitions ORDER BY id"),firstState);
    database.close();
    const audit=auditDigitalTransformationPostApplication({sourceDb:fixture.source});
    assert.equal(audit.status,"PASS");assert.equal(audit.capabilitySeed.semanticExactMatchCount,12);
    assert(Object.values(audit.schema.relationEnforcement).every((mode)=>mode!=="missing"));
  } finally { fixture.cleanup(); }
});

test("fresh corrected foundation remains data-stable and receives one corrective marker", () => {
  const fixture=createCorrectiveFixture();
  try {
    const database=new Database(fixture.source);database.pragma("foreign_keys=ON");
    const before=digest(database,"SELECT * FROM capability_definitions ORDER BY id");
    migrateDigitalTransformationDataFoundationCorrective(database);
    assert.equal(digest(database,"SELECT * FROM capability_definitions ORDER BY id"),before);
    migrateDigitalTransformationDataFoundationCorrective(database);
    assert.equal(Number((database.prepare("SELECT COUNT(*) AS count FROM schema_migrations WHERE id=?").get(DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID) as {count:number}).count),1);
    database.close();
    assert.equal(auditDigitalTransformationPostApplication({sourceDb:fixture.source}).status,"PASS");
  } finally { fixture.cleanup(); }
});

test("divergent non-empty semantics and runtime-owned data refuse atomically", () => {
  for (const mutate of [
    (db:Database.Database)=>db.prepare("UPDATE capability_definitions SET relevance_signals_json='[\"user-edited\"]' WHERE id=(SELECT MIN(id) FROM capability_definitions)").run(),
    (db:Database.Database)=>db.prepare("INSERT INTO industry_taxonomy(industry_key,display_label) VALUES('runtime','Runtime')").run()
  ]) {
    const fixture=createCorrectiveFixture({oldApplied:true});
    try {
      const db=new Database(fixture.source);mutate(db);const before=fileHash(fixture.source);
      assert.throws(()=>migrateDigitalTransformationDataFoundationCorrective(db),(error:unknown)=>
        error instanceof DigitalTransformationCorrectiveMigrationError && /REVIEW_REQUIRED/.test(error.code));
      assert.equal(Number((db.prepare("SELECT COUNT(*) AS count FROM schema_migrations WHERE id=?").get(DIGITAL_TRANSFORMATION_DATA_FOUNDATION_CORRECTIVE_MIGRATION_ID) as {count:number}).count),0);
      db.close();assert.equal(fileHash(fixture.source),before);
    } finally { fixture.cleanup(); }
  }
});

test("corrective compatibility guards reject every mismatched relation and accept matching writes", () => {
  const fixture=createCorrectiveFixture({oldApplied:true});
  try {
    const db=new Database(fixture.source);db.pragma("foreign_keys=ON");migrateDigitalTransformationDataFoundationCorrective(db);
    assert.throws(()=>db.prepare("INSERT INTO opportunity_commercial_strategy_versions(opportunity_id,version_number,strategy) VALUES(1,1,'unknown')").run(),/DT_STRATEGY_REVIEW_REQUIRED/);
    db.prepare("INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reviewed_by,reviewed_at) VALUES(1,1,1,'direct_customer','reviewed','reviewer','2026-08-13')").run();
    db.prepare("INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state) VALUES(2,2,1,'unknown','proposed')").run();
    assert.throws(()=>db.prepare("INSERT INTO opportunity_commercial_strategies VALUES(2,2,0,'','')").run(),/DT_STRATEGY_REVIEW_REQUIRED/);
    db.prepare("INSERT INTO opportunity_commercial_strategies VALUES(1,1,0,'reviewer','2026-08-13')").run();
    seedRelationGraph(db);
    const mismatches = [
      ["INSERT INTO transformation_initiative_opportunity_links(initiative_id,map_version_id,company_id,opportunity_id,strategy_version_id,link_type,action_reason,idempotency_key) VALUES(1,1,1,2,1,'linked_existing','x','p1')","DT_PROMOTION_RELATION_MISMATCH"],
      ["INSERT INTO transformation_initiative_capabilities VALUES(1,1,1,2)","DT_MAP_CAPABILITY_LIBRARY_MISMATCH"],
      ["INSERT INTO inofit_offer_versions(inofit_offer_id,version_number,strategy_version_id,opportunity_id) VALUES(1,1,1,2)","DT_INOFIT_RELATION_MISMATCH"],
      ["INSERT INTO inofit_offer_versions(inofit_offer_id,version_number,playbook_version_id,capability_library_version_id) VALUES(1,1,1,2)","DT_INOFIT_RELATION_MISMATCH"],
      ["INSERT INTO inofit_offer_versions(inofit_offer_id,version_number,initiative_id,map_version_id) VALUES(1,1,1,2)","DT_INOFIT_RELATION_MISMATCH"],
      ["INSERT INTO artifact_version_transformation_provenance VALUES(1,1,2,1,1,NULL,1,1,'x','{}','')","DT_ARTIFACT_RELATION_MISMATCH"],
      ["INSERT INTO artifact_version_transformation_provenance VALUES(1,1,1,1,1,NULL,2,1,'x','{}','')","DT_ARTIFACT_RELATION_MISMATCH"],
      ["INSERT INTO communication_event_transformation_provenance VALUES(1,2,1,1,1,1,1,NULL,NULL,1,1,'x','[]','{}','')","DT_EVENT_RELATION_MISMATCH"],
      ["INSERT INTO communication_event_transformation_provenance VALUES(1,1,1,1,1,1,1,NULL,NULL,2,1,'x','[]','{}','')","DT_EVENT_RELATION_MISMATCH"],
      ["INSERT INTO communication_event_transformation_provenance VALUES(1,1,1,1,1,2,1,NULL,NULL,1,1,'x','[]','{}','')","DT_EVENT_RELATION_MISMATCH"]
    ] as const;
    for(const [sql,code] of mismatches) assert.throws(()=>db.exec(sql),new RegExp(code));
    db.exec("INSERT INTO transformation_initiative_capabilities VALUES(1,1,1,1)");
    db.exec("INSERT INTO transformation_initiative_opportunity_links(initiative_id,map_version_id,company_id,opportunity_id,strategy_version_id,link_type,action_reason,idempotency_key) VALUES(1,1,1,1,1,'linked_existing','ok','ok')");
    db.exec("INSERT INTO inofit_offer_versions(inofit_offer_id,version_number,map_version_id,initiative_id,strategy_version_id,capability_library_version_id,playbook_version_id,opportunity_id) VALUES(1,1,1,1,1,1,1,1)");
    db.exec("INSERT INTO artifact_version_transformation_provenance VALUES(1,1,1,1,1,1,1,1,'ok','{}','')");
    db.exec("INSERT INTO communication_event_transformation_provenance VALUES(1,1,1,1,1,1,1,1,1,1,1,'ok','[]','{}','')");
    db.close();
  } finally { fixture.cleanup(); }
});

function seedRelationGraph(db:Database.Database){
  db.exec(`INSERT INTO industry_taxonomy(id,industry_key,display_label) VALUES(1,'industry','Industry');
    INSERT INTO company_industry_classification_versions(id,company_id,version_number,industry_id,review_state) VALUES(1,1,1,1,'reviewed');
    INSERT INTO industry_playbook_versions(id,industry_id,version_number,label,lifecycle,capability_library_version_id) VALUES(1,1,1,'P','draft',1);
    INSERT INTO company_transformation_maps(id,company_id) VALUES(1,1);
    INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id) VALUES(1,1,1,1,'reviewed',1,1,1);
    INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale) VALUES(1,1,'i','I','R');`);
}
function digest(db:Database.Database,sql:string){return createHash("sha256").update(JSON.stringify(db.prepare(sql).all())).digest("hex");}
function fileHash(file:string){return createHash("sha256").update(fs.readFileSync(file)).digest("hex");}
