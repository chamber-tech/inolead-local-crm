import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import Database from "better-sqlite3";
import {
  DIGITAL_TRANSFORMATION_DATA_FOUNDATION_MIGRATION_ID,
  migrateDigitalTransformationDataFoundation
} from "../db/digitalTransformationDataFoundationMigration";

const expectedCapabilityKeys = [
  "customer_revenue_operations", "digital_customer_service", "operational_workflow_control",
  "management_intelligence", "integration_interoperability", "document_knowledge_operations",
  "workforce_internal_services", "industry_operations", "geo_multilingual_operations",
  "intelligent_automation", "digital_sovereignty_security", "focused_transformation_pilot"
];

test("first and second migration runs are stable, no-backfill, and preserve legacy fingerprints", () => {
  const database = currentSchemaFixture();
  const before = legacyFingerprint(database);
  const beforeForeignKeys = database.prepare("PRAGMA foreign_key_check").all();
  const first = migrateDigitalTransformationDataFoundation(database);
  const firstIds = rows(database,"SELECT id,version_number FROM capability_library_versions ORDER BY id");
  const second = migrateDigitalTransformationDataFoundation(database);
  const secondIds = rows(database,"SELECT id,version_number FROM capability_library_versions ORDER BY id");

  assert.deepEqual(beforeForeignKeys,[]);
  assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(),[]);
  assert.equal(first.capabilityLibraryVersions,1);
  assert.equal(first.activeCapabilityLibraryVersions,0);
  assert.equal(first.capabilityDefinitions,12);
  assert.deepEqual(second,first);
  assert.deepEqual(secondIds,firstIds);
  assert.deepEqual(rows(database,"SELECT capability_key FROM capability_definitions ORDER BY capability_key")
    .map((row:any)=>row.capability_key),[...expectedCapabilityKeys].sort());
  assert.deepEqual(rows(database,`SELECT capability_key,COUNT(*) count FROM capability_definitions
    GROUP BY capability_key ORDER BY capability_key`).map((item:any)=>({key:item.capability_key,count:item.count})),
    [...expectedCapabilityKeys].sort().map((key)=>({key,count:1})));
  const reviewedSeeds=rows(database,`SELECT capability_key,relevance_signals_json,
    appropriate_outcomes_json,evidence_sensitive_claims_json
    FROM capability_definitions ORDER BY capability_key`);
  const customerRevenue=reviewedSeeds.find((item:any)=>item.capability_key==="customer_revenue_operations") as any;
  assert.deepEqual(JSON.parse(customerRevenue.relevance_signals_json),
    ["High-touch sales","branches","repeat customers","manual follow-up"]);
  assert.deepEqual(JSON.parse(customerRevenue.appropriate_outcomes_json),["ownership","visibility"]);
  const intelligentAutomation=reviewedSeeds.find((item:any)=>item.capability_key==="intelligent_automation") as any;
  assert.deepEqual(JSON.parse(intelligentAutomation.evidence_sensitive_claims_json),
    ["accuracy","ROI","autonomy claims"]);
  for(const seed of reviewedSeeds){
    const reviewedArrays=[seed.relevance_signals_json,seed.appropriate_outcomes_json,
      seed.evidence_sensitive_claims_json].map((value:string)=>JSON.parse(value));
    assert.equal(reviewedArrays.every((value:any[])=>value.length===0),false,
      `${seed.capability_key} must retain reviewed semantic content`);
  }
  assert.deepEqual(row(database,"SELECT version_number,lifecycle FROM capability_library_versions"),
    {version_number:1,lifecycle:"draft"});
  assert.equal(scalar(database,"SELECT COUNT(*) count FROM schema_migrations WHERE id=?",
    DIGITAL_TRANSFORMATION_DATA_FOUNDATION_MIGRATION_ID),1);
  assertNoBackfill(database);
  assert.equal(legacyFingerprint(database),before);
  assert.deepEqual(row(database,"SELECT id,scope_type,offer,confidence,created_at,updated_at,current_version_id,version_row_version FROM inofit_offers WHERE id=1"),
    {id:1,scope_type:"company",offer:"Stored offer",confidence:"medium",created_at:"2026-01-07",updated_at:"2026-01-08",current_version_id:null,version_row_version:0});
  database.close();
});

test("omitted Strategy review state remains proposed until explicit review",()=>{
  const database=currentSchemaFixture();migrateDigitalTransformationDataFoundation(database);
  const strategyVersionId=Number(database.prepare(`INSERT INTO opportunity_commercial_strategy_versions
    (opportunity_id,version_number,strategy) VALUES(1,1,'direct_customer')`).run().lastInsertRowid);
  assert.equal(row(database,"SELECT review_state FROM opportunity_commercial_strategy_versions WHERE id=?",
    strategyVersionId).review_state,"proposed");
  database.close();
});

test("SQLite enforces governed lifecycle, exact references, claim values, and reviewed unknown", () => {
  const database=currentSchemaFixture();migrateDigitalTransformationDataFoundation(database);
  const libraryId=Number((row(database,"SELECT id FROM capability_library_versions WHERE version_number=1") as any).id);
  database.prepare("INSERT INTO capability_library_versions(version_number,label,lifecycle) VALUES(2,'v2','active')").run();
  assert.throws(()=>database.prepare("INSERT INTO capability_library_versions(version_number,label,lifecycle) VALUES(3,'v3','active')").run());
  const industryId=Number(database.prepare("INSERT INTO industry_taxonomy(industry_key,display_label) VALUES('manufacturing','Manufacturing')").run().lastInsertRowid);
  const unknownId=Number(database.prepare(`INSERT INTO company_industry_classification_versions
    (company_id,version_number,industry_id,review_state) VALUES(1,1,NULL,'reviewed')`).run().lastInsertRowid);
  database.prepare("INSERT INTO company_industry_classifications(company_id,current_reviewed_version_id) VALUES(1,?)").run(unknownId);
  assert.equal(row(database,"SELECT industry_id,review_state FROM company_industry_classification_versions WHERE id=?",unknownId).industry_id,null);
  const playbookId=Number(database.prepare(`INSERT INTO industry_playbook_versions
    (industry_id,version_number,label,lifecycle,capability_library_version_id) VALUES(?,1,'Manufacturing v1','active',?)`).run(industryId,libraryId).lastInsertRowid);
  assert.throws(()=>database.prepare(`INSERT INTO industry_playbook_versions
    (industry_id,version_number,label,lifecycle,capability_library_version_id) VALUES(?,2,'Manufacturing v2','active',?)`).run(industryId,libraryId));
  assert.throws(()=>database.prepare(`INSERT INTO opportunity_commercial_strategy_versions
    (opportunity_id,version_number,strategy) VALUES(1,1,'legacy_general_offer')`).run());
  assert.throws(()=>database.prepare(`INSERT INTO opportunity_commercial_strategy_versions
    (opportunity_id,version_number,strategy) VALUES(999,1,'unknown')`).run());

  const graph=insertPlanningGraph(database,{industryId,playbookId,libraryId});
  assert.throws(()=>database.prepare(`INSERT INTO transformation_claims
    (map_version_id,initiative_id,claim_key,claim_type,statement)
    VALUES(?,?,?,'opinion','Invalid')`).run(graph.mapVersionId,graph.initiativeId,"invalid"));
  const secondLibraryId=Number((row(database,"SELECT id FROM capability_library_versions WHERE version_number=2") as any).id);
  const foreignCapabilityId=Number(database.prepare(`INSERT INTO capability_definitions
    (library_version_id,capability_key,display_name,business_layer,problem_class)
    VALUES(?,'foreign','Foreign','test','test')`).run(secondLibraryId).lastInsertRowid);
  assert.throws(()=>database.prepare(`INSERT INTO industry_playbook_capabilities
    (playbook_version_id,capability_definition_id,capability_library_version_id) VALUES(?,?,?)`)
    .run(playbookId,foreignCapabilityId,secondLibraryId));
  assert.throws(()=>database.prepare(`INSERT INTO transformation_initiative_capabilities
    (initiative_id,map_version_id,capability_definition_id,capability_library_version_id)
    VALUES(?,?,?,?)`).run(graph.initiativeId,graph.mapVersionId,foreignCapabilityId,secondLibraryId));
  const strategyVersionId=Number(database.prepare(`INSERT INTO opportunity_commercial_strategy_versions
    (opportunity_id,version_number,strategy,review_state) VALUES(1,1,'direct_customer','reviewed')`).run().lastInsertRowid);
  database.prepare("INSERT INTO companies VALUES(2,'Other Co','Legacy text','2026-01-01','2026-01-02')").run();
  database.prepare("INSERT INTO opportunities VALUES(2,2,'Other opportunity','','discovery','open',NULL,'','','2026-01-03','2026-01-04')").run();
  assert.throws(()=>database.prepare(`INSERT INTO transformation_initiative_opportunity_links
    (initiative_id,map_version_id,company_id,opportunity_id,strategy_version_id,link_type,action_reason,idempotency_key)
    VALUES(?,?,1,2,?,'linked_existing','mismatch','mismatch-key')`)
    .run(graph.initiativeId,graph.mapVersionId,strategyVersionId));
  database.close();
});

test("adjacent provenance rejects cross-version Strategy, Playbook, and Initiative references",()=>{
  const database=currentSchemaFixture();migrateDigitalTransformationDataFoundation(database);
  const libraryId=Number((row(database,"SELECT id FROM capability_library_versions WHERE version_number=1") as any).id);
  const secondLibraryId=Number(database.prepare(`INSERT INTO capability_library_versions
    (version_number,label,lifecycle) VALUES(2,'v2','draft')`).run().lastInsertRowid);
  const industryId=Number(database.prepare(`INSERT INTO industry_taxonomy
    (industry_key,display_label) VALUES('services','Services')`).run().lastInsertRowid);
  const classificationId=Number(database.prepare(`INSERT INTO company_industry_classification_versions
    (company_id,version_number,industry_id,review_state) VALUES(1,1,?,'reviewed')`).run(industryId).lastInsertRowid);
  const playbookId=Number(database.prepare(`INSERT INTO industry_playbook_versions
    (industry_id,version_number,label,lifecycle,capability_library_version_id)
    VALUES(?,1,'Services v1','draft',?)`).run(industryId,libraryId).lastInsertRowid);
  const secondPlaybookId=Number(database.prepare(`INSERT INTO industry_playbook_versions
    (industry_id,version_number,label,lifecycle,capability_library_version_id)
    VALUES(?,2,'Services v2','draft',?)`).run(industryId,secondLibraryId).lastInsertRowid);
  const graph=insertPlanningGraph(database,{industryId,playbookId,libraryId,classificationId});
  const strategyVersionId=Number(database.prepare(`INSERT INTO opportunity_commercial_strategy_versions
    (opportunity_id,version_number,strategy,review_state) VALUES(1,1,'direct_customer','reviewed')`).run().lastInsertRowid);

  database.prepare("INSERT INTO companies VALUES(2,'Other Co','Other legacy text','2026-01-01','2026-01-02')").run();
  database.prepare("INSERT INTO opportunities VALUES(2,2,'Other opportunity','','discovery','open',NULL,'','','2026-01-03','2026-01-04')").run();
  const secondStrategyVersionId=Number(database.prepare(`INSERT INTO opportunity_commercial_strategy_versions
    (opportunity_id,version_number,strategy,review_state) VALUES(2,1,'direct_customer','reviewed')`).run().lastInsertRowid);
  const secondClassificationId=Number(database.prepare(`INSERT INTO company_industry_classification_versions
    (company_id,version_number,industry_id,review_state) VALUES(2,1,?,'reviewed')`).run(industryId).lastInsertRowid);
  const secondGraph=insertPlanningGraph(database,{industryId,playbookId,libraryId,
    classificationId:secondClassificationId,companyId:2});

  const insertInoFitVersion=database.prepare(`INSERT INTO inofit_offer_versions
     (inofit_offer_id,version_number,map_version_id,initiative_id,strategy_version_id,
     capability_library_version_id,playbook_version_id,opportunity_id)
    VALUES(1,1,?,?,?,?,?,?)`);
  assert.throws(()=>insertInoFitVersion.run(graph.mapVersionId,graph.initiativeId,
    secondStrategyVersionId,libraryId,playbookId,1));
  assert.throws(()=>insertInoFitVersion.run(graph.mapVersionId,graph.initiativeId,
    strategyVersionId,libraryId,secondPlaybookId,1));
  assert.throws(()=>insertInoFitVersion.run(graph.mapVersionId,secondGraph.initiativeId,
    strategyVersionId,libraryId,playbookId,1));

  assert.throws(()=>database.prepare(`INSERT INTO artifact_version_transformation_provenance
    (artifact_version_id,artifact_id,opportunity_id,strategy_version_id,map_version_id,
     capability_library_version_id,playbook_version_id,thesis_snapshot)
    VALUES(1,1,1,?,?,?,?, 'Cross-opportunity strategy')`)
    .run(secondStrategyVersionId,graph.mapVersionId,libraryId,playbookId));
  assert.throws(()=>database.prepare(`INSERT INTO artifact_version_transformation_provenance
    (artifact_version_id,artifact_id,opportunity_id,strategy_version_id,map_version_id,
     capability_library_version_id,playbook_version_id,thesis_snapshot)
    VALUES(1,1,1,?,?,?,?, 'Cross-library playbook')`)
    .run(strategyVersionId,graph.mapVersionId,libraryId,secondPlaybookId));

  assert.throws(()=>database.prepare(`INSERT INTO communication_event_transformation_provenance
    (communication_event_id,opportunity_id,proposal_artifact_id,proposal_artifact_version_id,
     strategy_version_id,map_version_id,selected_initiative_id,capability_library_version_id,
     playbook_version_id,thesis_snapshot)
    VALUES(1,1,1,1,?,?,?,?,?,'Cross-map initiative')`)
    .run(strategyVersionId,graph.mapVersionId,secondGraph.initiativeId,libraryId,playbookId));
  assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(),[]);
  database.close();
});

test("historical provenance is one-to-one, restrictive, and Evidence snapshots survive source removal",()=>{
  const database=currentSchemaFixture();migrateDigitalTransformationDataFoundation(database);
  const libraryId=Number((row(database,"SELECT id FROM capability_library_versions WHERE version_number=1") as any).id);
  const industryId=Number(database.prepare("INSERT INTO industry_taxonomy(industry_key,display_label) VALUES('services','Services')").run().lastInsertRowid);
  const classificationId=Number(database.prepare(`INSERT INTO company_industry_classification_versions
    (company_id,version_number,industry_id,review_state) VALUES(1,1,?,'reviewed')`).run(industryId).lastInsertRowid);
  database.prepare("INSERT INTO company_industry_classifications(company_id,current_reviewed_version_id) VALUES(1,?)").run(classificationId);
  const playbookId=Number(database.prepare(`INSERT INTO industry_playbook_versions
    (industry_id,version_number,label,lifecycle,capability_library_version_id) VALUES(?,1,'Services v1','draft',?)`).run(industryId,libraryId).lastInsertRowid);
  const graph=insertPlanningGraph(database,{industryId,playbookId,libraryId,classificationId});
  const claimId=Number(database.prepare(`INSERT INTO transformation_claims
    (map_version_id,initiative_id,claim_key,claim_type,statement)
    VALUES(?,?,'claim-1','fact','Verified statement')`).run(graph.mapVersionId,graph.initiativeId).lastInsertRowid);
  database.prepare(`INSERT INTO transformation_claim_evidence
    (claim_id,source_evidence_id,source_type_snapshot,title_snapshot,excerpt_snapshot,content_hash)
    VALUES(?,1,'web','Stored title','Bounded cited excerpt','hash-1')`).run(claimId);
  database.prepare("DELETE FROM source_evidence WHERE id=1").run();
  assert.deepEqual(row(database,"SELECT source_evidence_id,title_snapshot,excerpt_snapshot FROM transformation_claim_evidence"),
    {source_evidence_id:null,title_snapshot:"Stored title",excerpt_snapshot:"Bounded cited excerpt"});

  const strategyVersionId=Number(database.prepare(`INSERT INTO opportunity_commercial_strategy_versions
    (opportunity_id,version_number,strategy,review_state) VALUES(1,1,'direct_customer','reviewed')`).run().lastInsertRowid);
  database.prepare("INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id) VALUES(1,?)").run(strategyVersionId);
  const inofitVersionId=Number(database.prepare(`INSERT INTO inofit_offer_versions
    (inofit_offer_id,version_number,offer,confidence,map_version_id,initiative_id,strategy_version_id,
     capability_library_version_id,playbook_version_id,opportunity_id)
    VALUES(1,1,'Versioned offer','medium',?,?,?,?,?,1)`)
    .run(graph.mapVersionId,graph.initiativeId,strategyVersionId,libraryId,playbookId).lastInsertRowid);
  database.prepare(`INSERT INTO artifact_version_transformation_provenance
    (artifact_version_id,artifact_id,opportunity_id,strategy_version_id,map_version_id,
     opportunity_inofit_version_id,capability_library_version_id,playbook_version_id,thesis_snapshot)
    VALUES(1,1,1,?,?,?,?,?,'One thesis')`)
    .run(strategyVersionId,graph.mapVersionId,inofitVersionId,libraryId,playbookId);
  assert.throws(()=>database.prepare(`INSERT INTO artifact_version_transformation_provenance
    (artifact_version_id,artifact_id,opportunity_id,strategy_version_id,map_version_id,
     capability_library_version_id,playbook_version_id,thesis_snapshot)
    VALUES(1,1,1,?,?,?,?,'Duplicate')`).run(strategyVersionId,graph.mapVersionId,libraryId,playbookId));
  database.prepare(`INSERT INTO communication_event_transformation_provenance
    (communication_event_id,opportunity_id,proposal_artifact_id,proposal_artifact_version_id,
     strategy_version_id,map_version_id,selected_initiative_id,opportunity_inofit_version_id,
     capability_library_version_id,playbook_version_id,thesis_snapshot)
    VALUES(1,1,1,1,?,?,?,?,?,?,'One supported thesis')`)
    .run(strategyVersionId,graph.mapVersionId,graph.initiativeId,inofitVersionId,libraryId,playbookId);
  assert.throws(()=>database.prepare("DELETE FROM communication_events WHERE id=1").run());
  assert.throws(()=>database.prepare("DELETE FROM opportunities WHERE id=1").run());
  assert.deepEqual(database.prepare("PRAGMA foreign_key_check").all(),[]);
  database.close();
});

test("migration marker and partial schema roll back when the migration transaction fails",()=>{
  const database=new Database(":memory:");database.pragma("foreign_keys=ON");
  database.exec(`CREATE TABLE schema_migrations(id TEXT PRIMARY KEY,applied_at TEXT DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE capability_library_versions(id INTEGER PRIMARY KEY);`);
  assert.throws(()=>migrateDigitalTransformationDataFoundation(database));
  assert.equal(scalar(database,"SELECT COUNT(*) count FROM schema_migrations WHERE id=?",
    DIGITAL_TRANSFORMATION_DATA_FOUNDATION_MIGRATION_ID),0);
  assert.equal(scalar(database,"SELECT COUNT(*) count FROM sqlite_master WHERE type='table' AND name='industry_taxonomy'"),0);
  database.close();
});

function currentSchemaFixture(){
  const database=new Database(":memory:");database.pragma("foreign_keys=ON");database.exec(`
    CREATE TABLE schema_migrations(id TEXT PRIMARY KEY,applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE TABLE leads(id INTEGER PRIMARY KEY,name TEXT,company TEXT,primary_company_id INTEGER);
    CREATE TABLE companies(id INTEGER PRIMARY KEY,name TEXT,industry TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE opportunities(id INTEGER PRIMARY KEY,company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,title TEXT,description TEXT,stage TEXT,status TEXT,estimated_value REAL,currency TEXT,confidence TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE opportunity_leads(opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE CASCADE,lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,relationship_role TEXT,is_primary INTEGER,created_at TEXT,PRIMARY KEY(opportunity_id,lead_id));
    CREATE TABLE battlefields(id INTEGER PRIMARY KEY,lead_id INTEGER REFERENCES leads(id) ON DELETE RESTRICT,company_id INTEGER REFERENCES companies(id) ON DELETE RESTRICT,opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE RESTRICT,lifecycle_stage TEXT,pinned INTEGER,created_at TEXT,updated_at TEXT,UNIQUE(lead_id,company_id,opportunity_id));
    CREATE TABLE p3_analysis(lead_id INTEGER PRIMARY KEY REFERENCES leads(id) ON DELETE CASCADE,snapshot TEXT,card TEXT,confidence TEXT,updated_at TEXT);
    CREATE TABLE b3_profiles(id INTEGER PRIMARY KEY,company_id INTEGER UNIQUE REFERENCES companies(id) ON DELETE CASCADE,snapshot TEXT,card TEXT,confidence TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE source_evidence(id INTEGER PRIMARY KEY,scope_type TEXT,lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE CASCADE,source_type TEXT,title TEXT,url TEXT,excerpt TEXT,confidence TEXT,metadata_json TEXT,observed_at TEXT,created_at TEXT);
    CREATE TABLE inofit_offers(id INTEGER PRIMARY KEY,scope_type TEXT,lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,opportunity_id INTEGER REFERENCES opportunities(id) ON DELETE CASCADE,offer TEXT,confidence TEXT,status TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE communication_events(id INTEGER PRIMARY KEY,lead_id INTEGER REFERENCES leads(id) ON DELETE CASCADE,company_id INTEGER REFERENCES companies(id) ON DELETE SET NULL,battlefield_id INTEGER REFERENCES battlefields(id) ON DELETE SET NULL,type TEXT,channel TEXT,status TEXT,body TEXT,metadata_json TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE sales_artifacts(id INTEGER PRIMARY KEY,lead_id INTEGER,company_id INTEGER,artifact_type TEXT,title TEXT,status TEXT,content_json TEXT,markdown_content TEXT,created_at TEXT,updated_at TEXT);
    CREATE TABLE artifact_versions(id INTEGER PRIMARY KEY,artifact_id INTEGER REFERENCES sales_artifacts(id) ON DELETE CASCADE,version_number INTEGER,content_json TEXT,markdown_content TEXT,created_at TEXT,UNIQUE(artifact_id,version_number));
    CREATE TABLE artifact_exports(id INTEGER PRIMARY KEY,artifact_id INTEGER REFERENCES sales_artifacts(id) ON DELETE CASCADE,export_type TEXT,file_path TEXT,created_at TEXT);
    CREATE TABLE content_quality_checks(id INTEGER PRIMARY KEY,content_type TEXT,entity_type TEXT,entity_id INTEGER,content_hash TEXT,status TEXT,issues_json TEXT,warnings_json TEXT,blocked_reasons_json TEXT,created_at TEXT);
    CREATE TABLE action_requests(id INTEGER PRIMARY KEY,battlefield_id INTEGER REFERENCES battlefields(id) ON DELETE RESTRICT,status TEXT);
    INSERT INTO schema_migrations(id) VALUES('2026-07-01-notification-states-v1');
    INSERT INTO leads VALUES(1,'Ada','Legacy Co',1);
    INSERT INTO companies VALUES(1,'Acme','Legacy manufacturing text','2026-01-01','2026-01-02');
    INSERT INTO opportunities VALUES(1,1,'Modernization','Stored description','discovery','open',125000,'USD','medium','2026-01-03','2026-01-04');
    INSERT INTO opportunity_leads VALUES(1,1,'buyer',1,'2026-01-05');
    INSERT INTO battlefields VALUES(1,1,1,1,'Preparing',1,'2026-01-05','2026-01-06');
    INSERT INTO p3_analysis VALUES(1,'P3 snapshot','P3 card','medium','2026-01-06');
    INSERT INTO b3_profiles VALUES(1,1,'B3 snapshot','B3 card','medium','2026-01-06','2026-01-07');
    INSERT INTO source_evidence VALUES(1,'company',NULL,1,NULL,'web','Evidence title','https://example.invalid','Exact excerpt','high','{}','2026-01-06','2026-01-07');
    INSERT INTO inofit_offers VALUES(1,'company',NULL,1,NULL,'Stored offer','medium','active','2026-01-07','2026-01-08');
    INSERT INTO communication_events VALUES(1,1,1,1,'outreach_draft','email','draft','Stored body','{}','2026-01-08','2026-01-09');
    INSERT INTO sales_artifacts VALUES(1,1,1,'proposal','Stored proposal','draft','{}','Stored markdown','2026-01-09','2026-01-10');
    INSERT INTO artifact_versions VALUES(1,1,1,'{}','Version markdown','2026-01-10');
    INSERT INTO artifact_exports VALUES(1,1,'pdf','/fixture/proposal.pdf','2026-01-11');
    INSERT INTO content_quality_checks VALUES(1,'proposal','artifact',1,'hash','warning','[]','["review"]','[]','2026-01-11');
  `);return database;
}

function insertPlanningGraph(database:Database.Database,input:{industryId:number;playbookId:number;libraryId:number;classificationId?:number;companyId?:number}){
  const companyId=input.companyId||1;
  const classificationId=input.classificationId||Number((row(database,"SELECT id FROM company_industry_classification_versions WHERE company_id=? ORDER BY id DESC LIMIT 1",companyId) as any).id);
  const mapId=Number(database.prepare("INSERT INTO company_transformation_maps(company_id) VALUES(?)").run(companyId).lastInsertRowid);
  const mapVersionId=Number(database.prepare(`INSERT INTO company_transformation_map_versions
    (map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id)
    VALUES(?,?,1,'reviewed',?,?,?)`).run(mapId,companyId,classificationId,input.playbookId,input.libraryId).lastInsertRowid);
  database.prepare("UPDATE company_transformation_maps SET current_reviewed_version_id=? WHERE id=?").run(mapVersionId,mapId);
  const initiativeId=Number(database.prepare(`INSERT INTO transformation_initiatives
    (map_version_id,initiative_key,title,rationale) VALUES(?,'pilot','Focused Pilot','Evidence-backed first scope')`).run(mapVersionId).lastInsertRowid);
  return {mapId,mapVersionId,initiativeId};
}

function assertNoBackfill(database:Database.Database){for(const table of [
  "opportunity_commercial_strategy_versions","opportunity_commercial_strategies",
  "company_industry_classification_versions","company_industry_classifications","industry_taxonomy",
  "industry_playbook_versions","company_transformation_maps","company_transformation_map_versions",
  "transformation_initiatives","transformation_initiative_opportunity_links","inofit_offer_versions",
  "artifact_version_transformation_provenance","communication_event_transformation_provenance"
])assert.equal(scalar(database,`SELECT COUNT(*) count FROM ${table}`),0,`${table} must start empty`);}

function legacyFingerprint(database:Database.Database){const queries=[
  "SELECT * FROM leads ORDER BY id","SELECT * FROM companies ORDER BY id","SELECT * FROM opportunities ORDER BY id",
  "SELECT * FROM opportunity_leads ORDER BY opportunity_id,lead_id","SELECT * FROM battlefields ORDER BY id",
  "SELECT * FROM p3_analysis ORDER BY lead_id","SELECT * FROM b3_profiles ORDER BY id",
  "SELECT * FROM source_evidence ORDER BY id","SELECT id,scope_type,lead_id,company_id,opportunity_id,offer,confidence,status,created_at,updated_at FROM inofit_offers ORDER BY id",
  "SELECT * FROM communication_events ORDER BY id","SELECT * FROM sales_artifacts ORDER BY id",
  "SELECT * FROM artifact_versions ORDER BY id","SELECT * FROM artifact_exports ORDER BY id",
  "SELECT * FROM content_quality_checks ORDER BY id"
];return createHash("sha256").update(JSON.stringify(queries.map((sql)=>rows(database,sql)))).digest("hex");}
function rows(database:Database.Database,sql:string,...params:any[]){return database.prepare(sql).all(...params) as any[];}
function row(database:Database.Database,sql:string,...params:any[]){return database.prepare(sql).get(...params) as any;}
function scalar(database:Database.Database,sql:string,...params:any[]){return Number((row(database,sql,...params) as any)?.count||0);}
