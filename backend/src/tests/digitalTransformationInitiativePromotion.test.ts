import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import express from "express";
import Database from "better-sqlite3";
import { createDigitalTransformationPromotionCommands, DigitalTransformationPromotionError } from "../services/digitalTransformationPromotion.commands";
import { createDigitalTransformationPromotionRouter } from "../routes/digitalTransformationPromotion.routes";
import { createApiErrorHandler } from "../utils/errors";
import { migrateBattlefieldsCommandSafety } from "../db/battlefieldsCommandSafetyMigration";
import { migrateDigitalTransformationDataFoundationCorrective } from "../db/digitalTransformationDataFoundationCorrectiveMigration";
import { createCorrectiveFixture } from "./digitalTransformationCorrectiveTestFixture";

const actor = { type: "local_user" as const, id: "operator-1", label: "Local operator", sourceSurface: "api" as const, commandSource: "test" as const };

test("existing target promotion is exact, immutable, strong-confirmed, idempotent, and side-effect free", withFixture(({ db }) => {
  seedReviewedMap(db); seedStrategy(db, 1, "direct_customer");
  const commands = createDigitalTransformationPromotionCommands(db), before = frozen(db), input = existing("promotion-1", 1, 1);
  assert.throws(() => commands.promote(1, { ...input, confirmation: { confirmed: false, level: "strong" } }), code("CONFIRMATION_REQUIRED"));
  assert.throws(() => commands.promote(1, { ...input, confirmation: { confirmed: true, level: "one_click" } }), code("CONFIRMATION_LEVEL_MISMATCH"));
  const result = commands.promote(1, input);
  assert.equal(result.resultCode, "INITIATIVE_PROMOTED"); assert.equal(result.outcome.linkType, "linked_existing");
  assert.equal(count(db, "transformation_initiative_opportunity_links"), 1);
  assert.deepEqual(row(db, `SELECT initiative_id,map_version_id,company_id,opportunity_id,strategy_version_id,link_type,action_request_id,idempotency_key
    FROM transformation_initiative_opportunity_links`), { initiative_id: 1, map_version_id: 1, company_id: 1, opportunity_id: 1,
    strategy_version_id: 1, link_type: "linked_existing", action_request_id: null, idempotency_key: "promotion-1" });
  assert.equal(commands.promote(1, input).replayed, true);
  db.prepare("UPDATE opportunities SET status='closed' WHERE id=1").run();
  assert.equal(commands.promote(1, input).replayed, true);
  assert.throws(() => commands.promote(1, { ...input, reason: "Changed" }), code("IDEMPOTENCY_CONFLICT"));
  assert.throws(() => commands.promote(1, { ...input, idempotencyKey: "promotion-2", expectedState: { ...input.expectedState, opportunityStatus: "closed" } }), code("INITIATIVE_ALREADY_PROMOTED"));
  const after = frozen(db); assert.deepEqual(after, { ...before, audits: before.audits + 1, promotions: before.promotions + 1 });
}));

test("exact Initiative, current reviewed Map, candidate status, and Company are enforced", withFixture(({ db }) => {
  seedReviewedMap(db); seedStrategy(db, 1, "direct_customer"); const commands = createDigitalTransformationPromotionCommands(db);
  assert.throws(() => commands.promote(999, existing("missing", 1, 1)), code("INITIATIVE_NOT_FOUND"));
  db.prepare("UPDATE transformation_initiatives SET status='excluded' WHERE id=1").run();
  assert.throws(() => commands.promote(1, existing("excluded", 1, 1)), code("INITIATIVE_NOT_PROMOTABLE"));
  db.prepare("UPDATE transformation_initiatives SET status='candidate' WHERE id=1").run();
  for (const lifecycle of ["draft", "superseded", "archived"] as const) {
    db.prepare("UPDATE company_transformation_map_versions SET lifecycle=? WHERE id=1").run(lifecycle);
    assert.throws(() => commands.promote(1, existing(`map-${lifecycle}`, 1, 1)), code("MAP_NOT_REVIEWED"));
  }
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='reviewed' WHERE id=1").run();
  assert.throws(() => commands.promote(1, existing("missing-opportunity", 999, 1)), code("OPPORTUNITY_NOT_FOUND"));
  assert.throws(() => commands.promote(1, existing("wrong-company", 2, 1)), code("OPPORTUNITY_COMPANY_MISMATCH"));
}));

test("existing target requires exact status and exact current reviewed direct_customer Strategy", withFixture(({ db }) => {
  seedReviewedMap(db); const commands = createDigitalTransformationPromotionCommands(db);
  assert.throws(() => commands.promote(1, existing("strategy-absent", 1, 1)), code("STRATEGY_REVIEW_REQUIRED"));
  for (const value of ["unknown", "partner_reseller"] as const) {
    db.prepare("DELETE FROM opportunity_commercial_strategies").run(); db.prepare("DELETE FROM opportunity_commercial_strategy_versions").run();
    seedStrategy(db, 1, value);
    assert.throws(() => commands.promote(1, existing(`strategy-${value}`, 1, 1)), code("STRATEGY_REVIEW_REQUIRED"));
  }
  db.prepare("UPDATE opportunity_commercial_strategy_versions SET review_state='proposed' WHERE id=1").run();
  assert.throws(() => commands.promote(1, existing("strategy-unreviewed", 1, 1)), code("STRATEGY_REVIEW_REQUIRED"));
  db.prepare("DELETE FROM opportunity_commercial_strategies").run(); db.prepare("DELETE FROM opportunity_commercial_strategy_versions").run(); seedStrategy(db, 1, "direct_customer");
  assert.throws(() => commands.promote(1, { ...existing("stale-version", 1, 1), expectedState: { ...existing("x", 1, 1).expectedState, strategyVersionId: 999 } }), code("STALE_TRANSFORMATION_STATE"));
  assert.throws(() => commands.promote(1, { ...existing("stale-row", 1, 1), expectedState: { ...existing("x", 1, 1).expectedState, strategyRowVersion: 2 } }), code("STALE_TRANSFORMATION_STATE"));
  assert.throws(() => commands.promote(1, { ...existing("stale-status", 1, 1), expectedState: { ...existing("x", 1, 1).expectedState, opportunityStatus: "won" } }), code("STALE_TRANSFORMATION_STATE"));
}));

test("create mode atomically creates one normal Opportunity and reviewed Strategy Version 1", withFixture(({ db }) => {
  seedReviewedMap(db); const commands = createDigitalTransformationPromotionCommands(db), before = frozen(db);
  const result = commands.promote(1, create("create-1")); const opportunityId = Number(result.outcome.opportunityId);
  assert.deepEqual(row(db, "SELECT company_id,title,description,stage,status FROM opportunities WHERE id=?", opportunityId),
    { company_id: 1, title: "Explicit opportunity", description: "Confirmed scope", stage: "discovery", status: "open" });
  assert.deepEqual(row(db, `SELECT version_number,strategy,review_state,source,reason,reviewed_by FROM opportunity_commercial_strategy_versions
    WHERE opportunity_id=?`, opportunityId), { version_number: 1, strategy: "direct_customer", review_state: "reviewed",
    source: "explicit_promotion_creation", reason: "Explicit promotion", reviewed_by: "operator-1" });
  assert.deepEqual(row(db, "SELECT current_version_id,row_version FROM opportunity_commercial_strategies WHERE opportunity_id=?", opportunityId),
    { current_version_id: result.outcome.strategyVersionId, row_version: 1 });
  assert.equal(result.outcome.linkType, "created_existing_opportunity"); assert.equal(count(db, "battlefields"), before.battlefields);
  assert.equal(count(db, "communication_events"), before.events); assert.equal(count(db, "action_requests"), before.actions);
  assert.equal(count(db, "action_request_attempts"), before.attempts); assert.equal(count(db, "inofit_offer_versions"), before.inofitVersions);
}));

test("optional Lead link is exact, does not change primary Company, and never rewrites an existing relation", withFixture(({ db }) => {
  seedReviewedMap(db); const commands = createDigitalTransformationPromotionCommands(db), primary = scalar(db, "SELECT primary_company_id FROM leads WHERE id=1");
  const result = commands.promote(1, create("create-lead", { leadId: 1, relationshipRole: "sponsor", isPrimary: true }, false));
  assert.deepEqual(row(db, "SELECT lead_id,relationship_role,is_primary FROM opportunity_leads WHERE opportunity_id=?", result.outcome.opportunityId),
    { lead_id: 1, relationship_role: "sponsor", is_primary: 1 });
  assert.equal(scalar(db, "SELECT primary_company_id FROM leads WHERE id=1"), primary);
}));

test("existing and stale Lead links are rejected without silent update", withFixture(({ db }) => {
  seedReviewedMap(db); seedStrategy(db, 1, "direct_customer"); const commands = createDigitalTransformationPromotionCommands(db);
  const mismatch = existing("lead-mismatch", 1, 1, { leadId: 1, relationshipRole: "sponsor", isPrimary: true }, true);
  assert.throws(() => commands.promote(1, mismatch), code("STALE_TRANSFORMATION_STATE"));
  assert.deepEqual(row(db, "SELECT relationship_role,is_primary FROM opportunity_leads WHERE opportunity_id=1 AND lead_id=1"), { relationship_role: "", is_primary: 0 });
  assert.throws(() => commands.promote(1, existing("lead-stale", 1, 1, { leadId: 1 }, false)), code("STALE_TRANSFORMATION_STATE"));
  assert.throws(() => commands.promote(1, existing("lead-missing", 1, 1, { leadId: 999 }, false)), code("LEAD_NOT_FOUND"));
}));

test("create-mode failure rolls back Opportunity, Strategy, Lead link, promotion, and audit", withFixture(({ db }) => {
  seedReviewedMap(db); const before = frozen(db);
  const commands = createDigitalTransformationPromotionCommands(db, { beforePromotionInsert: () => { throw new Error("injected test failure"); } });
  assert.throws(() => commands.promote(1, create("rollback", { leadId: 1 }, false)), code("PROMOTION_FAILED"));
  assert.deepEqual(frozen(db), before);
}));

test("HTTP route is the single C3 POST and returns typed path and domain errors without out-of-band logging", withFixture(async ({ db }) => {
  seedReviewedMap(db); seedStrategy(db, 1, "direct_customer"); const logs: unknown[][] = [];
  const app = express(); app.use(express.json()); app.use("/api", createDigitalTransformationPromotionRouter(db));
  app.use(createApiErrorHandler((...items: any[]) => { logs.push(items); return null as any; }));
  const server = app.listen(0); try {
    const address = server.address(); if (!address || typeof address === "string") throw new Error("Server unavailable");
    const base = `http://127.0.0.1:${address.port}`;
    const invalid = await fetch(`${base}/api/digital-transformation/initiatives/nope/promote`, request(existing("http-invalid", 1, 1)));
    assert.equal(invalid.status, 400); assert.equal((await invalid.json()).error.code, "INVALID_IDENTIFIER");
    const success = await fetch(`${base}/api/digital-transformation/initiatives/1/promote`, request(existing("http-success", 1, 1)));
    assert.equal(success.status, 200); assert.equal((await success.json()).resultCode, "INITIATIVE_PROMOTED"); assert.equal(logs.length, 0);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}));

test("static C3 boundaries prove one route, supplied Database, and no migration/provider/BattleField/Timeline/InoFit writes", () => {
  const route = source("../routes/digitalTransformationPromotion.routes"), service = source("../services/digitalTransformationPromotion.commands"), store = source("../db/repositories/digitalTransformationPromotion.store");
  assert.equal((route.match(/router\.post\(/g) || []).length, 1);
  for (const text of [route, service, store]) assert.doesNotMatch(text, /Azure|Gemini|Vertex|Bedrock|providerRouter|CREATE TABLE|ALTER TABLE|CREATE INDEX|schema_migrations|INSERT INTO communication_events|INSERT INTO battlefields|INSERT INTO inofit_offer_versions|UPDATE opportunities/i);
  assert.doesNotMatch(service, /findOpenByCompanyAndTitle|createBattlefield|createFromIdentity|action_request_attempts/);
  assert.match(service, /store\.transaction[\s\S]{0,180}store\.auditByKey/);
});

function withFixture(run: (context: { db: Database.Database }) => void | Promise<void>) { return async () => {
  const fixture = createCorrectiveFixture(), db = new Database(fixture.source); db.pragma("foreign_keys=ON");
  migrateDigitalTransformationDataFoundationCorrective(db); migrateBattlefieldsCommandSafety(db);
  try { await run({ db }); } finally { db.close(); fixture.cleanup(); }
}; }

function seedReviewedMap(db: Database.Database) {
  db.exec(`UPDATE capability_library_versions SET lifecycle='active' WHERE id=1;
    INSERT OR IGNORE INTO industry_taxonomy(id,industry_key,display_label) VALUES(1,'technology','Technology');
    INSERT INTO company_industry_classification_versions(id,company_id,version_number,industry_id,review_state,source,reviewed_by,reviewed_at) VALUES(1,1,1,1,'reviewed','manual_review','operator','2026-08-13');
    INSERT INTO company_industry_classifications(company_id,current_reviewed_version_id,row_version) VALUES(1,1,1);
    INSERT INTO industry_playbook_versions(id,industry_id,version_number,label,lifecycle,capability_library_version_id) VALUES(1,1,1,'Playbook','active',1);
    INSERT INTO company_transformation_maps(id,company_id,current_reviewed_version_id,row_version) VALUES(1,1,NULL,3);
    INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id,reviewed_by,reviewed_at) VALUES(1,1,1,1,'reviewed',1,1,1,'operator','2026-08-13');
    UPDATE company_transformation_maps SET current_reviewed_version_id=1 WHERE id=1;
    INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale,status) VALUES(1,1,'candidate','Candidate','Reviewed rationale','candidate');`);
}
function seedStrategy(db: Database.Database, opportunityId: number, strategy: string) {
  db.prepare(`INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reason,source,actor_json,reviewed_by,reviewed_at)
    VALUES(1,?,1,?,'reviewed','Explicit review','manual_review','{}','operator','2026-08-13')`).run(opportunityId, strategy);
  db.prepare("INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id,row_version,updated_by) VALUES(?,1,1,'operator')").run(opportunityId);
}
function existing(key: string, opportunityId: number, strategyVersionId: number, leadLink?: { leadId: number; relationshipRole?: string; isPrimary?: boolean }, linked?: boolean) { return {
  idempotencyKey: key, actor, confirmation: { confirmed: true, level: "strong" as const },
  expectedState: { mapVersionId: 1, mapAggregateRowVersion: 3, mapCurrentReviewedVersionId: 1, strategyVersionId,
    strategyRowVersion: 1, existingPromotionId: null, opportunityCompanyId: opportunityId === 2 ? 2 : 1, opportunityStatus: "open", ...(leadLink ? { leadOpportunityLinked: Boolean(linked) } : {}) },
  payload: { target: { mode: "existing_opportunity" as const, opportunityId }, ...(leadLink ? { leadLink } : {}) }, reason: "Explicit promotion"
}; }
function create(key: string, leadLink?: { leadId: number; relationshipRole?: string; isPrimary?: boolean }, linked?: boolean) { return {
  idempotencyKey: key, actor, confirmation: { confirmed: true, level: "strong" as const },
  expectedState: { mapVersionId: 1, mapAggregateRowVersion: 3, mapCurrentReviewedVersionId: 1, strategyVersionId: null,
    strategyRowVersion: 0, existingPromotionId: null, newOpportunityStrategyAuthorityAbsent: true as const, ...(leadLink ? { leadOpportunityLinked: Boolean(linked) } : {}) },
  payload: { target: { mode: "create_opportunity" as const, title: "Explicit opportunity", description: "Confirmed scope", strategy: { value: "direct_customer" as const } }, ...(leadLink ? { leadLink } : {}) }, reason: "Explicit promotion"
}; }
function frozen(db: Database.Database) { return { opportunities: count(db, "opportunities"), strategies: count(db, "opportunity_commercial_strategy_versions"), authorities: count(db, "opportunity_commercial_strategies"), leadLinks: count(db, "opportunity_leads"), promotions: count(db, "transformation_initiative_opportunity_links"), audits: count(db, "battlefield_command_audit"), battlefields: count(db, "battlefields"), events: count(db, "communication_events"), actions: count(db, "action_requests"), attempts: count(db, "action_request_attempts"), inofitVersions: count(db, "inofit_offer_versions") }; }
function count(db: Database.Database, table: string) { return Number((db.prepare(`SELECT COUNT(*) value FROM ${table}`).get() as any).value); }
function scalar(db: Database.Database, sql: string) { const value = db.prepare(sql).get() as Record<string, unknown>; return value[Object.keys(value)[0]]; }
function row(db: Database.Database, sql: string, ...params: unknown[]) { return db.prepare(sql).get(...params); }
function code(expected: string) { return (error: unknown) => error instanceof DigitalTransformationPromotionError && error.code === expected; }
function request(body: unknown) { return { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }; }
function source(modulePath: string) { return fs.readFileSync(require.resolve(modulePath), "utf8"); }
