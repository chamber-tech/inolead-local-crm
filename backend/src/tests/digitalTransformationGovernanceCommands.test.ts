import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import express from "express";
import Database from "better-sqlite3";
import { createDigitalTransformationGovernanceCommands, DigitalTransformationGovernanceError } from "../services/digitalTransformationGovernance.commands";
import { createDigitalTransformationGovernanceRouter } from "../routes/digitalTransformationGovernance.routes";
import { createDigitalTransformationRuntimeService } from "../services/digitalTransformationRuntime.service";
import { createApiErrorHandler } from "../utils/errors";
import { createCorrectiveFixture } from "./digitalTransformationCorrectiveTestFixture";
import { migrateBattlefieldsCommandSafety } from "../db/battlefieldsCommandSafetyMigration";
import { migrateContentQualityChecks } from "../db/contentQualityChecksMigration";

const actor = { type: "local_user" as const, id: "operator-1", label: "Local operator", sourceSurface: "api" as const, commandSource: "test" as const };
const confirmation = (level: "one_click" | "strong") => ({ confirmed: true as const, level });

test("Strategy review is confirmed, immutable, CAS-safe, idempotent, and Stage/side-effect free", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db), before = frozenCounts(db), stage = scalar(db, "SELECT stage FROM opportunities WHERE id=1");
  const first = strategy("strategy-1", "unknown", 0, null);
  assert.equal(commands.strategyReview(1, first).resultCode, "STRATEGY_REVIEWED");
  const replay = commands.strategyReview(1, first); assert.equal(replay.replayed, true); assert.equal(replay.target.id, 1);
  assert.equal(count(db, "opportunity_commercial_strategy_versions"), 1); assert.equal(count(db, "battlefield_command_audit"), 1);
  assert.throws(() => commands.strategyReview(1, { ...first, payload: { strategy: "direct_customer" } }), code("IDEMPOTENCY_CONFLICT"));
  assert.throws(() => commands.classificationReview(1, { ...classification("strategy-1", null, 0, null) }), code("IDEMPOTENCY_CONFLICT"));
  assert.throws(() => commands.strategyReview(1, strategy("strategy-stale", "direct_customer", 0, null)), code("STALE_TRANSFORMATION_STATE"));
  const second = commands.strategyReview(1, strategy("strategy-2", "direct_customer", 1, 1));
  assert.equal(second.target.id, 2); assert.equal(scalar(db, "SELECT strategy FROM opportunity_commercial_strategy_versions WHERE id=1"), "unknown");
  assert.equal(commands.strategyReview(1, first).target.id, 1);
  assert.equal(scalar(db, "SELECT row_version FROM opportunity_commercial_strategies WHERE opportunity_id=1"), 2);
  assert.equal(scalar(db, "SELECT stage FROM opportunities WHERE id=1"), stage); assert.deepEqual(frozenCounts(db), before);
  assert.equal(createDigitalTransformationRuntimeService(db).strategy(1).currentAuthority, "direct_customer");
}));

test("Envelope rejects missing/wrong confirmation and invalid actor without mutation", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db), before = state(db), valid = strategy("safe-1", "unknown", 0, null);
  assert.throws(() => commands.strategyReview(1, { ...valid, confirmation: { confirmed: false as true, level: "one_click" } }), code("CONFIRMATION_REQUIRED"));
  assert.throws(() => commands.strategyReview(1, { ...valid, confirmation: confirmation("strong") }), code("CONFIRMATION_LEVEL_MISMATCH"));
  assert.throws(() => commands.strategyReview(1, { ...valid, actor: { ...actor, id: "bad id" } }), (error: unknown) => error instanceof Error && error.name === "ActorContractError");
  assert.equal(state(db), before);
}));

test("Classification review uses exact taxonomy, supports reviewed unknown, preserves legacy industry, CAS, and history", withFixture(({ db }) => {
  db.prepare("INSERT INTO industry_taxonomy(id,industry_key,display_label) VALUES(7,'technology','Technology')").run();
  const commands = createDigitalTransformationGovernanceCommands(db), legacy = scalar(db, "SELECT industry FROM companies WHERE id=1");
  const first = classification("class-1", 7, 0, null); commands.classificationReview(1, first);
  assert.equal(createDigitalTransformationRuntimeService(db).classification(1).currentReviewed?.industry?.id, 7);
  commands.classificationReview(1, classification("class-2", null, 1, 1));
  assert.equal(commands.classificationReview(1, first).target.id, 1);
  assert.equal(createDigitalTransformationRuntimeService(db).classification(1).currentReviewed?.industry, null);
  assert.equal(scalar(db, "SELECT industry_id FROM company_industry_classification_versions WHERE id=1"), 7);
  assert.equal(scalar(db, "SELECT industry FROM companies WHERE id=1"), legacy);
  assert.throws(() => commands.classificationReview(1, classification("class-stale", 7, 1, 1)), code("STALE_TRANSFORMATION_STATE"));
}));

test("Capability publish/replacement/deprecate is strong-confirmed, typed, exact, and historical", withFixture(({ db }) => {
  cloneCapabilityDraft(db, 2, 2);
  const commands = createDigitalTransformationGovernanceCommands(db);
  assert.throws(() => commands.capabilityPublish(1, { ...publish("cap-wrong", 0, null, null), confirmation: confirmation("one_click") }), code("CONFIRMATION_LEVEL_MISMATCH"));
  const firstPublish = publish("cap-1", 0, null, null); commands.capabilityPublish(1, firstPublish);
  assert.equal(commands.capabilityPublish(1, firstPublish).replayed, true);
  assert.equal(scalar(db, "SELECT lifecycle FROM capability_library_versions WHERE id=1"), "active");
  assert.throws(() => commands.capabilityPublish(2, publish("cap-replace-missing", 0, 1, null)), code("STALE_TRANSFORMATION_STATE"));
  commands.capabilityPublish(2, publish("cap-2", 0, 1, 1));
  assert.equal(scalar(db, "SELECT lifecycle FROM capability_library_versions WHERE id=1"), "deprecated");
  assert.equal(scalar(db, "SELECT lifecycle FROM capability_library_versions WHERE id=2"), "active");
  assert.equal(countWhere(db, "capability_library_versions", "lifecycle='active'"), 1);
  commands.capabilityDeprecate(2, deprecate("cap-dep", 1, 2));
  assert.equal(countWhere(db, "capability_library_versions", "lifecycle='active'"), 0);
  assert.equal(count(db, "capability_definitions"), 24);
}));

test("Malformed Capability and Playbook content cannot publish", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db);
  db.prepare("UPDATE capability_definitions SET outputs_json='broken' WHERE id=1").run();
  assert.throws(() => commands.capabilityPublish(1, publish("bad-cap", 0, null, null)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  db.prepare("UPDATE capability_definitions SET outputs_json='[]' WHERE id=1").run(); commands.capabilityPublish(1, publish("good-cap", 0, null, null));
  seedIndustryClassification(db); seedPlaybook(db, 1, "draft", 1);
  db.prepare("UPDATE industry_playbook_versions SET operating_model_json='broken' WHERE id=1").run();
  assert.throws(() => commands.playbookPublish(1, publish("bad-play", 0, null, null)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("Playbook publish/replacement/deprecate enforces exact Industry and active Library", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db); commands.capabilityPublish(1, publish("cap-active", 0, null, null));
  seedIndustryClassification(db); seedPlaybook(db, 1, "draft", 1); seedPlaybook(db, 2, "draft", 2);
  const firstPublish = publish("play-1", 0, null, null); commands.playbookPublish(1, firstPublish);
  assert.equal(commands.playbookPublish(1, firstPublish).replayed, true);
  assert.throws(() => commands.playbookPublish(2, publish("play-missing-replace", 0, 1, null)), code("STALE_TRANSFORMATION_STATE"));
  commands.playbookPublish(2, publish("play-2", 0, 1, 1));
  assert.equal(scalar(db, "SELECT lifecycle FROM industry_playbook_versions WHERE id=1"), "deprecated");
  assert.equal(countWhere(db, "industry_playbook_versions", "industry_id=7 AND lifecycle='active'"), 1);
  commands.playbookDeprecate(2, deprecate("play-dep", 1, 2));
  assert.equal(countWhere(db, "industry_playbook_versions", "industry_id=7 AND lifecycle='active'"), 0);
}));

test("Map review passed path atomically supersedes exact current, switches pointer, stores Quality, and preserves content", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db); seedReviewableMap(db, { previous: true, evidence: true });
  const title = scalar(db, "SELECT title FROM transformation_initiatives WHERE id=2");
  const input = mapReview("map-pass", 0, 1, 0), result = commands.mapReview(1, 2, input);
  assert.equal(result.outcome.qualityStatus, "passed"); assert.equal(scalar(db, "SELECT lifecycle FROM company_transformation_map_versions WHERE id=1"), "superseded");
  assert.equal(scalar(db, "SELECT lifecycle FROM company_transformation_map_versions WHERE id=2"), "reviewed");
  assert.equal(scalar(db, "SELECT current_reviewed_version_id FROM company_transformation_maps WHERE id=1"), 2);
  assert.equal(scalar(db, "SELECT row_version FROM company_transformation_maps WHERE id=1"), 1);
  assert.equal(scalar(db, "SELECT title FROM transformation_initiatives WHERE id=2"), title);
  assert.equal(scalar(db, "SELECT status FROM content_quality_checks ORDER BY id DESC LIMIT 1"), "passed");
  assert.equal(createDigitalTransformationRuntimeService(db).transformationMaps(1).items[0].currentReviewedVersionId, 2);
  assert.equal(commands.mapReview(1, 2, input).replayed, true);
}));

test("Map review warning preserves valid snapshot with null source reference", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db); seedReviewableMap(db, { previous: false, evidence: true, detachedEvidence: true });
  const result = commands.mapReview(1, 1, mapReview("map-warning", 0, null, 0));
  assert.equal(result.outcome.qualityStatus, "warning"); assert.equal(scalar(db, "SELECT status FROM content_quality_checks ORDER BY id DESC LIMIT 1"), "warning");
}));

test("Blocked Map review commits one blocked Quality and audit, no lifecycle/pointer mutation, and retry is stable", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db); seedReviewableMap(db, { previous: true, evidence: false });
  const input = mapReview("map-blocked", 0, 1, 0);
  assert.throws(() => commands.mapReview(1, 2, input), code("MAP_QUALITY_BLOCKED"));
  assert.equal(count(db, "content_quality_checks"), 1); assert.equal(count(db, "battlefield_command_audit"), 1);
  assert.equal(scalar(db, "SELECT result_code FROM battlefield_command_audit"), "MAP_REVIEW_BLOCKED");
  assert.equal(scalar(db, "SELECT lifecycle FROM company_transformation_map_versions WHERE id=2"), "draft");
  assert.equal(scalar(db, "SELECT lifecycle FROM company_transformation_map_versions WHERE id=1"), "reviewed");
  assert.equal(scalar(db, "SELECT current_reviewed_version_id FROM company_transformation_maps WHERE id=1"), 1);
  assert.throws(() => commands.mapReview(1, 2, input), code("MAP_QUALITY_BLOCKED"));
  assert.equal(count(db, "content_quality_checks"), 1); assert.equal(count(db, "battlefield_command_audit"), 1);
}));

test("Map archive allows draft/superseded, rejects current reviewed, preserves pointer and children", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db); seedReviewableMap(db, { previous: true, evidence: true });
  const childCount = count(db, "transformation_initiatives");
  const input = mapArchive("archive-draft", 0, 1, 0, "draft"); commands.mapArchive(1, 2, input);
  assert.equal(scalar(db, "SELECT lifecycle FROM company_transformation_map_versions WHERE id=2"), "archived");
  assert.equal(scalar(db, "SELECT current_reviewed_version_id FROM company_transformation_maps WHERE id=1"), 1); assert.equal(count(db, "transformation_initiatives"), childCount);
  assert.equal(commands.mapArchive(1, 2, input).replayed, true);
  assert.throws(() => commands.mapArchive(1, 1, mapArchive("archive-current", 0, 1, 0, "superseded")), code("STALE_TRANSFORMATION_STATE"));
}));

test("Map archive permits an exact superseded historical version without pointer fallback", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db); seedReviewableMap(db, { previous: true, evidence: true });
  commands.mapReview(1, 2, mapReview("review-new-current", 0, 1, 0));
  commands.mapArchive(1, 1, mapArchive("archive-superseded", 1, 2, 0, "superseded"));
  assert.equal(scalar(db, "SELECT lifecycle FROM company_transformation_map_versions WHERE id=1"), "archived");
  assert.equal(scalar(db, "SELECT current_reviewed_version_id FROM company_transformation_maps WHERE id=1"), 2);
  assert.equal(scalar(db, "SELECT row_version FROM company_transformation_maps WHERE id=1"), 1);
}));

test("cross-Map Claim relation blocks with one Quality/audit and no Map mutation", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db); seedReviewableMap(db, { previous: true, evidence: true });
  db.pragma("foreign_keys=OFF"); db.prepare("UPDATE transformation_claims SET initiative_id=1 WHERE id=2").run(); db.pragma("foreign_keys=ON");
  assert.throws(() => commands.mapReview(1, 2, mapReview("cross-map-claim", 0, 1, 0)), code("MAP_QUALITY_BLOCKED"));
  assert.equal(count(db, "content_quality_checks"), 1); assert.equal(count(db, "battlefield_command_audit"), 1);
  assert.equal(scalar(db, "SELECT lifecycle FROM company_transformation_map_versions WHERE id=2"), "draft");
  assert.equal(scalar(db, "SELECT lifecycle FROM company_transformation_map_versions WHERE id=1"), "reviewed");
  assert.equal(scalar(db, "SELECT current_reviewed_version_id FROM company_transformation_maps WHERE id=1"), 1);
}));

test("existing Initiative Capability link with missing Definition blocks safely", withFixture(({ db }) => {
  const commands = createDigitalTransformationGovernanceCommands(db); seedReviewableMap(db, { previous: true, evidence: true });
  db.pragma("foreign_keys=OFF"); db.prepare("DELETE FROM capability_definitions WHERE id=1").run(); db.pragma("foreign_keys=ON");
  assert.throws(() => commands.mapReview(1, 2, mapReview("missing-capability-definition", 0, 1, 0)), code("MAP_QUALITY_BLOCKED"));
  assert.equal(count(db, "content_quality_checks"), 1); assert.equal(count(db, "battlefield_command_audit"), 1);
  assert.equal(scalar(db, "SELECT lifecycle FROM company_transformation_map_versions WHERE id=2"), "draft");
  assert.equal(scalar(db, "SELECT current_reviewed_version_id FROM company_transformation_maps WHERE id=1"), 1);
}));

test("all 8 POST routes enforce typed HTTP contracts and actual error handler logging exclusion", withFixture(async ({ db }) => {
  const logs: unknown[][] = [], app = express(); app.use(express.json()); app.use("/api", createDigitalTransformationGovernanceRouter(db));
  app.get("/generic", () => { throw new Error("generic private failure"); }); app.use(createApiErrorHandler((...items: any[]) => { logs.push(items); return null as any; }));
  const server = app.listen(0); try {
    const address = server.address(); if (!address || typeof address === "string") throw new Error("Test server unavailable"); const base = `http://127.0.0.1:${address.port}`;
    const routes: Array<[string, unknown]> = [
      ["/api/digital-transformation/opportunities/1/commercial-strategy/review", strategy("http-strategy", "unknown", 0, null)],
      ["/api/digital-transformation/companies/1/industry-classification/review", classification("http-class", null, 0, null)],
      ["/api/digital-transformation/capability-library/versions/999/publish", publish("http-cap-pub", 0, null, null)],
      ["/api/digital-transformation/capability-library/versions/999/deprecate", deprecate("http-cap-dep", 0, 999)],
      ["/api/digital-transformation/playbooks/999/publish", publish("http-play-pub", 0, null, null)],
      ["/api/digital-transformation/playbooks/999/deprecate", deprecate("http-play-dep", 0, 999)],
      ["/api/digital-transformation/companies/1/transformation-maps/999/review", mapReview("http-map-review", 0, null, 0)],
      ["/api/digital-transformation/companies/1/transformation-maps/999/archive", mapArchive("http-map-archive", 0, null, 0, "draft")]
    ];
    const statuses: number[] = []; for (const [path, body] of routes) { const response = await fetch(base + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }); statuses.push(response.status); const json = await response.json(); assert(json.error?.code || json.resultCode); }
    assert.deepEqual(statuses.slice(0, 2), [200, 200]); assert(statuses.slice(2).every(value => value === 404)); assert.equal(logs.length, 0);
    const invalid = await fetch(base + "/api/digital-transformation/capability-library/versions/nope/publish", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(publish("invalid-path", 0, null, null)) });
    assert.equal(invalid.status, 400); assert.equal((await invalid.json()).error.code, "INVALID_IDENTIFIER"); assert.equal(logs.length, 0);
    const generic = await fetch(base + "/generic"); assert.equal(generic.status, 400); assert.equal(logs.length, 1);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}));

test("static C2 boundaries prove 8 POSTs, no schema/provider/frontend/write side effects outside owned tables", () => {
  const route = source("../routes/digitalTransformationGovernance.routes"), service = source("../services/digitalTransformationGovernance.commands"), store = source("../db/repositories/digitalTransformationGovernance.store");
  assert.equal((route.match(/router\.post\(/g) || []).length, 8); assert.doesNotMatch(route, /initiatives\/:initiativeId\/promote/);
  for (const text of [route, service, store]) assert.doesNotMatch(text, /Azure|Gemini|Vertex|Bedrock|providerRouter|action_request_attempts|INSERT INTO action_requests|INSERT INTO communication_events|UPDATE opportunities SET stage/i);
  assert.doesNotMatch(service, /ORDER BY[^\n]+LIMIT 1/i); assert.doesNotMatch(store, /CREATE TABLE|ALTER TABLE|CREATE INDEX|schema_migrations/i);
  assert.match(service, /store\.transaction[\s\S]{0,200}replayInsideTransaction/);
});

function withFixture(run: (context: { db: Database.Database }) => void | Promise<void>) { return async () => { const fixture = createCorrectiveFixture(), db = new Database(fixture.source); db.pragma("foreign_keys=ON"); db.exec("DROP TABLE content_quality_checks"); migrateContentQualityChecks(db); migrateBattlefieldsCommandSafety(db); try { await run({ db }); } finally { db.close(); fixture.cleanup(); } }; }
function strategy(key: string, value: "unknown" | "direct_customer", rowVersion: number, currentVersionId: number | null) { return { idempotencyKey: key, actor, confirmation: confirmation("one_click"), expectedState: { rowVersion, currentVersionId }, payload: { strategy: value }, reason: "Explicit review" }; }
function classification(key: string, industryId: number | null, rowVersion: number, currentReviewedVersionId: number | null) { return { idempotencyKey: key, actor, confirmation: confirmation("one_click"), expectedState: { rowVersion, currentReviewedVersionId }, payload: { industryId, confidenceContext: "Reviewed" }, reason: "Explicit review" }; }
function publish(key: string, rowVersion: number, activeVersionId: number | null, replaceActiveVersionId: number | null) { return { idempotencyKey: key, actor, confirmation: confirmation("strong"), expectedState: { rowVersion, lifecycle: "draft" as const, activeVersionId }, payload: { replaceActiveVersionId }, reason: "Governed publication" }; }
function deprecate(key: string, rowVersion: number, activeVersionId: number) { return { idempotencyKey: key, actor, confirmation: confirmation("strong"), expectedState: { rowVersion, lifecycle: "active" as const, activeVersionId }, payload: {}, reason: "Governed deprecation" }; }
function mapReview(key: string, aggregateRowVersion: number, currentReviewedVersionId: number | null, draftRowVersion: number) { return { idempotencyKey: key, actor, confirmation: confirmation("one_click"), expectedState: { aggregateRowVersion, currentReviewedVersionId, draftRowVersion, draftLifecycle: "draft" as const }, payload: {}, reason: "Explicit Map review" }; }
function mapArchive(key: string, aggregateRowVersion: number, currentReviewedVersionId: number | null, targetRowVersion: number, targetLifecycle: "draft" | "superseded") { return { idempotencyKey: key, actor, confirmation: confirmation("one_click"), expectedState: { aggregateRowVersion, currentReviewedVersionId, targetRowVersion, targetLifecycle }, payload: {}, reason: "Explicit archive" }; }

function seedIndustryClassification(db: Database.Database) { db.exec(`INSERT OR IGNORE INTO industry_taxonomy(id,industry_key,display_label) VALUES(7,'technology','Technology'); INSERT OR IGNORE INTO company_industry_classification_versions(id,company_id,version_number,industry_id,review_state,source) VALUES(1,1,1,7,'reviewed','manual_review'); INSERT OR IGNORE INTO company_industry_classifications(company_id,current_reviewed_version_id,row_version) VALUES(1,1,1);`); }
function seedPlaybook(db: Database.Database, id: number, lifecycle: "draft" | "active", version: number) { db.prepare(`INSERT INTO industry_playbook_versions(id,industry_id,version_number,label,lifecycle,capability_library_version_id,operating_model_json,transformation_layers_json,process_areas_json,bottleneck_hypotheses_json,maturity_signals_json,opportunity_patterns_json,system_layers_json,dependencies_json,exclusions_json,evidence_requirements_json,validation_questions_json,sequencing_json,examples_json) VALUES(?,7,?,'Technology',?,1,'[]','[]','[]','[]','[]','[]','[]','[]','[]','[]','[]','[]','[]')`).run(id, version, lifecycle); db.prepare("INSERT INTO industry_playbook_capabilities VALUES(?,?,1)").run(id, 1); }
function cloneCapabilityDraft(db: Database.Database, id: number, version: number) { db.prepare("INSERT INTO capability_library_versions(id,version_number,label,lifecycle) VALUES(?,?,?,'draft')").run(id, version, `Library ${version}`); db.prepare(`INSERT INTO capability_definitions(library_version_id,capability_key,display_name,business_layer,problem_class,outputs_json,verified_capabilities_json,dependencies_json,exclusions_json,relevance_signals_json,appropriate_outcomes_json,evidence_sensitive_claims_json) SELECT ?,capability_key,display_name,business_layer,problem_class,outputs_json,verified_capabilities_json,dependencies_json,exclusions_json,relevance_signals_json,appropriate_outcomes_json,evidence_sensitive_claims_json FROM capability_definitions WHERE library_version_id=1`).run(id); }
function seedReviewableMap(db: Database.Database, options: { previous: boolean; evidence: boolean; detachedEvidence?: boolean }) {
  db.prepare("UPDATE capability_library_versions SET lifecycle='active' WHERE id=1").run(); seedIndustryClassification(db); seedPlaybook(db, 1, "active", 1);
  db.prepare("INSERT INTO company_transformation_maps(id,company_id,current_reviewed_version_id,row_version) VALUES(1,1,NULL,0)").run();
  if (options.previous) db.prepare(`INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id,overall_confidence_json,unknowns_json,exclusions_json,evidence_snapshot_json) VALUES(1,1,1,1,'reviewed',1,1,1,'{"label":"medium","factors":[]}','[]','[]','[]')`).run();
  if (options.previous) db.prepare("UPDATE company_transformation_maps SET current_reviewed_version_id=1 WHERE id=1").run();
  const id = options.previous ? 2 : 1, version = options.previous ? 2 : 1;
  db.prepare(`INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id,overall_confidence_json,unknowns_json,exclusions_json,evidence_snapshot_json) VALUES(?,1,1,?,'draft',1,1,1,'{"label":"medium","factors":[]}','[]','[]','[]')`).run(id, version);
  db.prepare("INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale,dependencies_json,unknowns_json,exclusions_json) VALUES(?,?,'initiative','Operational improvement','Evidence-based rationale','[]','[]','[]')").run(id, id);
  db.prepare("INSERT INTO transformation_initiative_capabilities VALUES(?,?,1,1)").run(id, id);
  db.prepare("INSERT INTO transformation_claims(id,map_version_id,initiative_id,claim_key,claim_type,statement) VALUES(?,?,?,'fact','fact','Verified statement')").run(id, id, id);
  if (options.evidence) db.prepare("INSERT INTO transformation_claim_evidence(id,claim_id,source_evidence_id,source_type_snapshot,title_snapshot,excerpt_snapshot,content_hash) VALUES(?,?,?,'company_site','Evidence','Bounded excerpt','hash')").run(id, id, options.detachedEvidence ? null : 1);
}
function frozenCounts(db: Database.Database) { return { events: count(db, "communication_events"), actions: count(db, "action_requests"), attempts: count(db, "action_request_attempts"), battlefields: count(db, "battlefields") }; }
function state(db: Database.Database) { return JSON.stringify({ strategies: count(db, "opportunity_commercial_strategy_versions"), audits: count(db, "battlefield_command_audit"), frozen: frozenCounts(db) }); }
function count(db: Database.Database, table: string) { return Number((db.prepare(`SELECT COUNT(*) value FROM ${table}`).get() as any).value); }
function countWhere(db: Database.Database, table: string, where: string) { return Number((db.prepare(`SELECT COUNT(*) value FROM ${table} WHERE ${where}`).get() as any).value); }
function scalar(db: Database.Database, sql: string) { const row = db.prepare(sql).get() as Record<string, unknown>; return row[Object.keys(row)[0]]; }
function code(expected: string) { return (error: unknown) => error instanceof DigitalTransformationGovernanceError && error.code === expected; }
function source(modulePath: string) { return fs.readFileSync(require.resolve(modulePath), "utf8"); }
