import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import express from "express";
import Database from "better-sqlite3";
import { migrateBattlefieldsCommandSafety } from "../db/battlefieldsCommandSafetyMigration";
import { migrateDigitalTransformationDataFoundationCorrective } from "../db/digitalTransformationDataFoundationCorrectiveMigration";
import { createDigitalTransformationInoFitAdoptionCommands } from "../services/digitalTransformationInoFitAdoption.commands";
import { createDigitalTransformationProposalAdoptionCommands } from "../services/digitalTransformationProposalAdoption.commands";
import { createDigitalTransformationLeadEntryInoFitAdoptionCommands, DigitalTransformationLeadEntryInoFitAdoptionError } from "../services/digitalTransformationLeadEntryInoFitAdoption.commands";
import { createDigitalTransformationLeadEntryInoFitAdoptionRouter } from "../routes/digitalTransformationLeadEntryInoFitAdoption.routes";
import { leadEntryInoFitAdoptionCommandSchema } from "../schemas/digitalTransformationLeadEntryInoFitAdoption.schemas";
import { createDigitalTransformationRuntimeService } from "../services/digitalTransformationRuntime.service";
import { createInofitOffersRepo } from "../db/repositories/inofitOffers.repo";
import { createBattlefieldsStore } from "../db/repositories/battlefields.store";
import { createApiErrorHandler } from "../utils/errors";
import { createCorrectiveFixture } from "./digitalTransformationCorrectiveTestFixture";

const actor = { type: "local_user" as const, id: "operator-1", label: "Local operator",
  sourceSurface: "api" as const, commandSource: "test" as const };
type Upstream = { parentId: number; versionId: number; proposalArtifactId: number; proposalVersionId: number };

test("absent parent adopts exact Version 1 with bounded backend provenance and no side effects", withFixture(({ db, upstream }) => {
  const before = frozen(db), result = commands(db).adopt(1, 1, command("lead-entry-create", upstream));
  const parentId = Number(result.outcome.inofitOfferId), versionId = Number(result.outcome.versionId);
  assert.equal(result.resultCode, "LEAD_ENTRY_INOFIT_ADOPTED");
  assert.deepEqual(row(db, `SELECT scope_type,lead_id,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version
    FROM inofit_offers WHERE id=?`, parentId), { scope_type: "lead_entry", lead_id: 1, company_id: 1,
    opportunity_id: null, offer: "Reviewed person entry framing", confidence: "high", status: "active",
    current_version_id: versionId, version_row_version: 1 });
  assert.deepEqual(row(db, `SELECT inofit_offer_id,version_number,parent_version_id,offer,confidence,map_version_id,initiative_id,
    strategy_version_id,capability_library_version_id,playbook_version_id,source_opportunity_inofit_version_id,
    opportunity_id,created_by FROM inofit_offer_versions WHERE id=?`, versionId), {
    inofit_offer_id: parentId, version_number: 1, parent_version_id: null, offer: "Reviewed person entry framing",
    confidence: "high", map_version_id: 1, initiative_id: 1, strategy_version_id: 1,
    capability_library_version_id: 1, playbook_version_id: 1,
    source_opportunity_inofit_version_id: upstream.versionId, opportunity_id: 1, created_by: "operator-1" });
  const evidence = json(db, "SELECT evidence_snapshot_json FROM inofit_offer_versions WHERE id=?", versionId);
  assert.equal(evidence.leadId, 1); assert.equal(evidence.p3Snapshot.length, 2000);
  assert.match(evidence.p3Fingerprint, /^[a-f0-9]{64}$/); assert.equal("rawProvider" in evidence, false);
  const provenance = json(db, "SELECT provenance_json FROM inofit_offer_versions WHERE id=?", versionId);
  assert.equal(provenance.source, "explicit_lead_entry_inofit_adoption");
  assert.equal(provenance.sourceProposalArtifactId, upstream.proposalArtifactId);
  assert.equal(provenance.sourceProposalArtifactVersionId, upstream.proposalVersionId);
  assert.equal(provenance.sourceProposalThesisSnapshot, "One reviewed transformation thesis");
  assert.deepEqual(frozen(db), { ...before, leadEntryParents: before.leadEntryParents + 1,
    inofitVersions: before.inofitVersions + 1, audits: before.audits + 1 });
}));

test("route identifiers, strict envelope, and one_click confirmation are enforced", withFixture(async ({ db, upstream }) => {
  const input = command("route", upstream), service = commands(db);
  assert.throws(() => service.adopt(1, 1, { ...input, confirmation: { confirmed: false, level: "one_click" } }), code("CONFIRMATION_REQUIRED"));
  assert.throws(() => service.adopt(1, 1, { ...input, confirmation: { confirmed: true, level: "strong" } }), code("CONFIRMATION_LEVEL_MISMATCH"));
  assert.equal(leadEntryInoFitAdoptionCommandSchema.safeParse({ ...input, payload: { ...input.payload, mapVersionId: 1 } }).success, false);
  const invalidParent = { ...input, expectedState: { ...input.expectedState,
    parent: { exists: true, inofitOfferId: 9, currentVersionId: null, versionRowVersion: 2, status: "active" } } };
  assert.equal(leadEntryInoFitAdoptionCommandSchema.safeParse(invalidParent).success, false);
  const app = express(), logs: unknown[][] = []; app.use(express.json());
  app.use("/api", createDigitalTransformationLeadEntryInoFitAdoptionRouter(db));
  app.use(createApiErrorHandler((...items: any[]) => { logs.push(items); return null as any; }));
  const server = app.listen(0);
  try {
    const address = server.address(); if (!address || typeof address === "string") throw new Error("server");
    for (const path of ["nope/leads/1", "1/leads/nope"]) {
      const response: globalThis.Response = await fetch(`http://127.0.0.1:${address.port}/api/digital-transformation/opportunities/${path}/entry-inofit/adopt`, request(input));
      assert.equal(response.status, 400); assert.equal((await response.json()).error.code, "INVALID_IDENTIFIER");
    }
    assert.equal(logs.length, 0);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}));

test("exact Opportunity Lead identity is required without primary Company inference or mutation", withFixture(({ db, upstream }) => {
  const service = commands(db), primary = scalar(db, "SELECT primary_company_id FROM leads WHERE id=1");
  assert.throws(() => service.adopt(999, 1, command("missing-opportunity", upstream)), code("OPPORTUNITY_NOT_FOUND"));
  assert.throws(() => service.adopt(1, 999, command("missing-lead", upstream)), code("LEAD_NOT_FOUND"));
  db.prepare("DELETE FROM opportunity_leads WHERE opportunity_id=1 AND lead_id=1").run();
  db.prepare("UPDATE leads SET company='Unrelated free text',primary_company_id=NULL WHERE id=1").run();
  assert.throws(() => service.adopt(1, 1, command("missing-link", upstream)), code("LEAD_OPPORTUNITY_LINK_REQUIRED"));
  assert.equal(scalar(db, "SELECT primary_company_id FROM leads WHERE id=1"), null);
  db.prepare("INSERT INTO opportunity_leads(opportunity_id,lead_id,relationship_role,is_primary) VALUES(1,1,'entry_contact',0)").run();
  assert.equal(service.adopt(1, 1, command("primary-not-required", upstream)).resultCode, "LEAD_ENTRY_INOFIT_ADOPTED");
  assert.equal(scalar(db, "SELECT primary_company_id FROM leads WHERE id=1"), null);
  assert.notEqual(primary, "Unrelated free text");
}));

test("reviewed direct_customer Strategy CAS and source equality are required", withFixture(({ db, upstream }) => {
  const input = command("strategy", upstream);
  assert.throws(() => commands(db).adopt(1, 1, { ...input, expectedState: { ...input.expectedState, strategyRowVersion: 9 } }), code("STALE_TRANSFORMATION_STATE"));
  db.prepare("UPDATE opportunity_commercial_strategy_versions SET strategy='unknown' WHERE id=1").run();
  assert.throws(() => commands(db).adopt(1, 1, command("wrong-strategy", upstream)), code("STRATEGY_REVIEW_REQUIRED"));
}));

test("current governed Opportunity InoFit pointer, materialization, and source contract are required", withFixture(({ db, upstream }) => {
  const parentBefore = row(db, "SELECT * FROM inofit_offers WHERE id=?", upstream.parentId);
  db.prepare("UPDATE inofit_offers SET offer='drift' WHERE id=?").run(upstream.parentId);
  assert.throws(() => commands(db).adopt(1, 1, command("source-drift", upstream)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.equal(scalar(db, "SELECT offer FROM inofit_offers WHERE id=?", upstream.parentId), "drift");
  db.prepare("UPDATE inofit_offers SET offer=? WHERE id=?").run((parentBefore as any).offer, upstream.parentId);
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_inofit_version_update_guard");
    db.prepare("UPDATE inofit_offer_versions SET source_opportunity_inofit_version_id=? WHERE id=?").run(upstream.versionId, upstream.versionId);
  });
  assert.throws(() => commands(db).adopt(1, 1, command("source-sourced", upstream)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("reviewed and superseded exact Map are accepted while lifecycle and knowledge drift are rejected", withFixture(({ db, upstream }) => {
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='superseded' WHERE id=1").run();
  assert.equal(commands(db).adopt(1, 1, command("superseded-map", upstream)).resultCode, "LEAD_ENTRY_INOFIT_ADOPTED");
}));

test("draft and archived Maps are ineligible", withFixture(({ db, upstream }) => {
  for (const lifecycle of ["draft", "archived"]) {
    db.prepare("UPDATE company_transformation_map_versions SET lifecycle=? WHERE id=1").run(lifecycle);
    assert.throws(() => commands(db).adopt(1, 1, command(`map-${lifecycle}`, upstream)), code("MAP_NOT_ELIGIBLE_FOR_ADOPTION"));
  }
}));

test("exact current governed Proposal, expected IDs, usable status, thesis, and materialization are required", withFixture(({ db, upstream }) => {
  const artifactId = upstream.proposalArtifactId, versionId = upstream.proposalVersionId;
  const input = command("proposal-preconditions", upstream);
  assert.throws(() => commands(db).adopt(1, 1, { ...input, expectedState: { ...input.expectedState,
    proposal: { artifactId: artifactId + 99, artifactVersionId: versionId } } }), code("STALE_TRANSFORMATION_STATE"));
  db.prepare("UPDATE sales_artifacts SET status='requested' WHERE id=?").run(artifactId);
  assert.throws(() => commands(db).adopt(1, 1, command("proposal-requested", upstream)), code("TRANSFORMATION_PROPOSAL_NOT_ELIGIBLE"));
  db.prepare("UPDATE sales_artifacts SET status='draft_ready',markdown_content='drift' WHERE id=?").run(artifactId);
  assert.throws(() => commands(db).adopt(1, 1, command("proposal-drift", upstream)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  db.prepare("UPDATE sales_artifacts SET markdown_content=(SELECT markdown_content FROM artifact_versions WHERE id=?) WHERE id=?").run(versionId, artifactId);
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_artifact_provenance_update_guard");
    db.prepare("UPDATE artifact_version_transformation_provenance SET thesis_snapshot='' WHERE artifact_version_id=?").run(versionId);
  });
  assert.throws(() => commands(db).adopt(1, 1, command("proposal-thesis", upstream)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("missing Proposal and missing selected Proposal Initiative relation are rejected", withFixture(({ db, upstream }) => {
  db.prepare("UPDATE sales_artifacts SET current_version_id=NULL WHERE id=?").run(upstream.proposalArtifactId);
  assert.throws(() => commands(db).adopt(1, 1, command("proposal-missing", upstream)), code("TRANSFORMATION_PROPOSAL_REQUIRED"));
  db.prepare("UPDATE sales_artifacts SET current_version_id=? WHERE id=?").run(upstream.proposalVersionId, upstream.proposalArtifactId);
  db.prepare("DELETE FROM artifact_version_transformation_initiatives WHERE artifact_version_id=?").run(upstream.proposalVersionId);
  assert.throws(() => commands(db).adopt(1, 1, command("proposal-initiative", upstream)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("multiple current governed Proposals are a data-contract violation", withFixture(({ db, upstream }) => {
  db.prepare(`INSERT INTO sales_artifacts(company_id,artifact_type,title,status,language,tone,template_style,content_json,markdown_content,
    content_format,current_version_id,quality_status_cache) VALUES(1,'executive_proposal','Duplicate','draft_ready','English','executive',
    'minimal','{}','Duplicate','markdown_legacy',NULL,'not_checked')`).run();
  const artifactId = Number(scalar(db, "SELECT last_insert_rowid()"));
  db.prepare(`INSERT INTO artifact_versions(artifact_id,version_number,content_json,markdown_content,trigger_reason,created_by,content_format,confidence_json)
    VALUES(?,1,'{}','Duplicate','transformation_proposal_adoption','operator','markdown_legacy','{}')`).run(artifactId);
  const versionId = Number(scalar(db, "SELECT last_insert_rowid()"));
  db.prepare(`INSERT INTO artifact_version_transformation_provenance(artifact_version_id,artifact_id,opportunity_id,strategy_version_id,map_version_id,
    opportunity_inofit_version_id,capability_library_version_id,playbook_version_id,thesis_snapshot)
    VALUES(?,?,1,1,1,?,1,1,'Duplicate thesis')`).run(versionId, artifactId, upstream.versionId);
  db.prepare("INSERT INTO artifact_version_transformation_initiatives VALUES(?,1)").run(versionId);
  db.prepare("UPDATE sales_artifacts SET current_version_id=? WHERE id=?").run(versionId, artifactId);
  assert.throws(() => commands(db).adopt(1, 1, command("proposal-ambiguous", upstream)),
    code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("usable P3 is required and bounded without AI generation", withFixture(({ db, upstream }) => {
  db.prepare("UPDATE p3_analysis SET snapshot='',card='' WHERE lead_id=1").run();
  assert.throws(() => commands(db).adopt(1, 1, command("p3-empty", upstream)), code("LEAD_P3_REQUIRED"));
  assert.equal(count(db, "p3_analysis"), 1);
  const source = sourceText("../services/digitalTransformationLeadEntryInoFitAdoption.commands");
  assert.doesNotMatch(source, /Azure|Gemini|Vertex|Bedrock|providerRouter|aiClient|generateOpportunityAutomation|researchLeadAutomation/);
}));

test("legacy unversioned exact parent preserves ID and fabricates no history", withFixture(({ db, upstream }) => {
  const parentId = Number(db.prepare(`INSERT INTO inofit_offers(scope_type,lead_id,company_id,offer,confidence,status,current_version_id,version_row_version)
    VALUES('lead_entry',1,1,'legacy offer','legacy confidence','active',NULL,0)`).run().lastInsertRowid);
  const result = commands(db).adopt(1, 1, command("legacy-parent", upstream, existingParent(parentId, null, 0)));
  assert.equal(result.outcome.inofitOfferId, parentId); assert.equal(result.outcome.versionNumber, 1);
  assert.equal(result.outcome.previousVersionId, null); assert.equal(countWhere(db, "inofit_offer_versions", `inofit_offer_id=${parentId}`), 1);
  assert.equal(scalar(db, "SELECT offer FROM inofit_offer_versions WHERE inofit_offer_id=?", parentId), "Reviewed person entry framing");
}));

test("governed parent appends N+1 with exact lineage and immutable previous Version", withFixture(({ db, upstream }) => {
  const first = commands(db).adopt(1, 1, command("governed-first", upstream));
  const parentId = Number(first.outcome.inofitOfferId), versionId = Number(first.outcome.versionId);
  const historical = JSON.stringify(row(db, "SELECT * FROM inofit_offer_versions WHERE id=?", versionId));
  const second = commands(db).adopt(1, 1, command("governed-second", upstream, existingParent(parentId, versionId, 1)));
  assert.equal(second.outcome.versionNumber, 2); assert.equal(second.outcome.previousVersionId, versionId);
  assert.equal(scalar(db, "SELECT parent_version_id FROM inofit_offer_versions WHERE id=?", second.outcome.versionId), versionId);
  assert.equal(JSON.stringify(row(db, "SELECT * FROM inofit_offer_versions WHERE id=?", versionId)), historical);
}));

test("existing Lead Entry history may validly source another Opportunity for the same Lead and Company", withFixture(({ db, upstream }) => {
  const historical = seedOtherOpportunityLeadEntry(db);
  let context = createDigitalTransformationRuntimeService(db).battlefieldContext(1);
  assert.equal(context.leadEntryInoFitVersion, null);
  const result = commands(db).adopt(1, 1, command("cross-opportunity-history", upstream,
    existingParent(historical.parentId, historical.versionId, 1)));
  assert.equal(result.outcome.versionNumber, 2); assert.equal(result.outcome.previousVersionId, historical.versionId);
  context = createDigitalTransformationRuntimeService(db).battlefieldContext(1);
  assert.deepEqual(context.leadEntryInoFitVersion, { id: result.outcome.versionId, versionNumber: 2 });
}));

test("governed pointer/CAS/history/materialization corruption rejects with zero repair", withFixture(({ db, upstream }) => {
  const first = commands(db).adopt(1, 1, command("corruption-first", upstream));
  const parentId = Number(first.outcome.inofitOfferId), versionId = Number(first.outcome.versionId);
  const corruptions: Array<[string, string, unknown[]]> = [
    ["null-nonzero", "UPDATE inofit_offers SET current_version_id=NULL WHERE id=?", [parentId]],
    ["pointer-zero", "UPDATE inofit_offers SET version_row_version=0 WHERE id=?", [parentId]],
    ["materialization", "UPDATE inofit_offers SET offer='drift' WHERE id=?", [parentId]]
  ];
  for (const [name, sql, params] of corruptions) {
    const fixture = snapshotRows(db, parentId);
    db.prepare(sql).run(...params);
    const corrupted = snapshotRows(db, parentId), counts = frozen(db);
    assert.throws(() => commands(db).adopt(1, 1, command(`corrupt-${name}`, upstream,
      existingParent(parentId, name === "null-nonzero" ? null : versionId, name === "pointer-zero" ? 0 : 1))),
    code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
    assert.deepEqual(frozen(db), counts); assert.deepEqual(snapshotRows(db, parentId), corrupted);
    restoreRows(db, fixture);
  }
}));

test("historical governed source corruption and cross-parent pointers reject with zero repair", withFixture(({ db, upstream }) => {
  const first = commands(db).adopt(1, 1, command("historical-corrupt-first", upstream));
  const parentId = Number(first.outcome.inofitOfferId), versionId = Number(first.outcome.versionId);
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_inofit_version_update_guard");
    db.prepare("UPDATE inofit_offer_versions SET source_opportunity_inofit_version_id=999 WHERE id=?").run(versionId);
  });
  let corrupted = snapshotRows(db, parentId), counts = frozen(db);
  assert.throws(() => commands(db).adopt(1, 1, command("historical-source-missing", upstream,
    existingParent(parentId, versionId, 1))), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.deepEqual(frozen(db), counts); assert.deepEqual(snapshotRows(db, parentId), corrupted);
  db.prepare("UPDATE inofit_offer_versions SET source_opportunity_inofit_version_id=? WHERE id=?").run(upstream.versionId, versionId);
  db.prepare("UPDATE inofit_offers SET current_version_id=? WHERE id=?").run(upstream.versionId, parentId);
  corrupted = snapshotRows(db, parentId); counts = frozen(db);
  assert.throws(() => commands(db).adopt(1, 1, command("cross-parent-current", upstream,
    existingParent(parentId, upstream.versionId, 1))), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.deepEqual(frozen(db), counts); assert.deepEqual(snapshotRows(db, parentId), corrupted);
}));

test("stale parent pointer, row version, and status leave no partial Version", withFixture(({ db, upstream }) => {
  const first = commands(db).adopt(1, 1, command("cas-first", upstream));
  const parentId = Number(first.outcome.inofitOfferId), versionId = Number(first.outcome.versionId), before = frozen(db);
  assert.throws(() => commands(db).adopt(1, 1, command("cas-stale", upstream, existingParent(parentId, versionId, 9))), code("STALE_TRANSFORMATION_STATE"));
  assert.deepEqual(frozen(db), before);
}));

test("transaction-first replay survives later state changes and changed offer conflicts", withFixture(({ db, upstream }) => {
  const service = commands(db), input = command("lead-entry-replay", upstream), first = service.adopt(1, 1, input);
  db.prepare("UPDATE opportunity_commercial_strategy_versions SET strategy='unknown' WHERE id=1").run();
  db.prepare("UPDATE inofit_offers SET version_row_version=9 WHERE id=?").run(upstream.parentId);
  db.prepare("UPDATE sales_artifacts SET status='archived' WHERE id=?").run(upstream.proposalArtifactId);
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='archived' WHERE id=1").run();
  const replay = service.adopt(1, 1, input); assert.equal(replay.replayed, true); assert.equal(replay.target.id, first.target.id);
  assert.equal(countWhere(db, "battlefield_command_audit", "command_type='lead_entry_inofit_adopt'"), 1);
  assert.throws(() => service.adopt(1, 1, { ...input, payload: { ...input.payload, offer: "Changed offer" } }), code("IDEMPOTENCY_CONFLICT"));
}));

test("injected failure rolls back new parent, Version, materialization, and audit", withFixture(({ db, upstream }) => {
  const before = frozen(db), service = createDigitalTransformationLeadEntryInoFitAdoptionCommands(db,
    { afterVersionInsert: () => { throw new Error("injected"); } });
  assert.throws(() => service.adopt(1, 1, command("lead-entry-rollback", upstream)), code("LEAD_ENTRY_INOFIT_ADOPTION_FAILED"));
  assert.deepEqual(frozen(db), before);
}));

test("legacy writer preserves governed current and corrupt governed history but remains compatible otherwise", withFixture(({ db, upstream }) => {
  const first = commands(db).adopt(1, 1, command("legacy-guard-first", upstream));
  const parentId = Number(first.outcome.inofitOfferId), repo = createInofitOffersRepo(db);
  const governed = snapshotRows(db, parentId);
  assert.equal(repo.upsertLeadEntry(1, 1, "unsafe", "low").governedCurrentPreserved, true);
  assert.deepEqual(snapshotRows(db, parentId), governed);
  db.prepare("UPDATE inofit_offers SET current_version_id=NULL WHERE id=?").run(parentId);
  const corrupt = snapshotRows(db, parentId);
  assert.equal(repo.upsertLeadEntry(1, 1, "unsafe again", "low").governedCurrentPreserved, true);
  assert.deepEqual(snapshotRows(db, parentId), corrupt);
  db.prepare("UPDATE leads SET phone='12345' WHERE id=1").run(); assert.equal(scalar(db, "SELECT phone FROM leads WHERE id=1"), "12345");
}));

test("ungoverned legacy writer and null-Company legacy authority remain backward compatible and separate", withFixture(({ db }) => {
  const repo = createInofitOffersRepo(db);
  const legacy = repo.upsertLeadEntry(1, null, "null company legacy", "medium");
  assert.equal(legacy.governedCurrentPreserved, false);
  const exact = repo.upsertLeadEntry(1, 1, "company exact legacy", "high");
  assert.equal(exact.governedCurrentPreserved, false); assert.notEqual(exact.id, legacy.id);
  assert.equal(repo.upsertLeadEntry(1, 1, "updated", "high").governedCurrentPreserved, false);
  assert.equal(scalar(db, "SELECT offer FROM inofit_offers WHERE id=?", exact.id), "updated");
}));

test("BattleField read returns only exact current same-Opportunity Lead Entry and validates corruption", withFixture(({ db, upstream }) => {
  let context = createDigitalTransformationRuntimeService(db).battlefieldContext(1);
  assert.equal(context.leadEntryInoFitVersion, null);
  const adopted = commands(db).adopt(1, 1, command("battlefield-read", upstream));
  context = createDigitalTransformationRuntimeService(db).battlefieldContext(1);
  assert.deepEqual(context.leadEntryInoFitVersion, { id: adopted.outcome.versionId, versionNumber: 1 });
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_inofit_version_update_guard");
    db.prepare("UPDATE inofit_offer_versions SET opportunity_id=2 WHERE id=?").run(adopted.outcome.versionId);
  });
  assert.throws(() => createDigitalTransformationRuntimeService(db).battlefieldContext(1), errorCode("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("exact Company-scoped BattleField readers never leak a newer Lead Entry from another Company", withFixture(({ db, upstream }) => {
  const adopted = commands(db).adopt(1, 1, command("cross-company-reader", upstream));
  db.prepare(`INSERT INTO inofit_offers(scope_type,lead_id,company_id,opportunity_id,offer,confidence,status,
    current_version_id,version_row_version,created_at,updated_at)
    VALUES('lead_entry',1,2,NULL,'Company B newer entry','high','active',NULL,0,'2099-01-01','2099-01-01')`).run();
  const lifecycle = createBattlefieldsStore(db);
  assert.equal((lifecycle.getLifecycleLead(1) as any).inofitOffer, "Reviewed person entry framing");
  assert.deepEqual(createDigitalTransformationRuntimeService(db).battlefieldContext(1).leadEntryInoFitVersion,
    { id: adopted.outcome.versionId, versionNumber: 1 });
  db.prepare("UPDATE inofit_offers SET status='inactive' WHERE id=?").run(adopted.outcome.inofitOfferId);
  assert.equal((lifecycle.getLifecycleLead(1) as any).inofitOffer, null);
}));

test("null current pointer with zero CAS and existing history rejects without repair", withFixture(({ db, upstream }) => {
  const adopted = commands(db).adopt(1, 1, command("null-pointer-history-first", upstream));
  const parentId = Number(adopted.outcome.inofitOfferId);
  db.prepare("UPDATE inofit_offers SET current_version_id=NULL,version_row_version=0 WHERE id=?").run(parentId);
  const corrupted = snapshotRows(db, parentId), counts = frozen(db);
  assert.throws(() => commands(db).adopt(1, 1, command("null-pointer-history", upstream,
    existingParent(parentId, null, 0))), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.deepEqual(frozen(db), counts);
  assert.deepEqual(snapshotRows(db, parentId), corrupted);
}));

test("each historical relational-source mismatch rejects with zero repair", withFixture(({ db, upstream }) => {
  const historical = seedOtherOpportunityLeadEntry(db);
  withForeignKeysOff(db, () => { db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_inofit_version_update_guard"); });
  const original = row(db, "SELECT * FROM inofit_offer_versions WHERE id=?", historical.versionId) as any;
  const corruptions: Array<[string, string, unknown]> = [
    ["opportunity", "opportunity_id", 1],
    ["map", "map_version_id", 999],
    ["initiative", "initiative_id", 999],
    ["strategy", "strategy_version_id", 1],
    ["library", "capability_library_version_id", 999],
    ["playbook", "playbook_version_id", 999]
  ];
  for (const [name, field, value] of corruptions) {
    withForeignKeysOff(db, () => { db.prepare(`UPDATE inofit_offer_versions SET ${field}=? WHERE id=?`).run(value, historical.versionId); });
    const corrupted = snapshotRows(db, historical.parentId), counts = frozen(db);
    assert.throws(() => commands(db).adopt(1, 1, command(`historical-${name}-mismatch`, upstream,
      existingParent(historical.parentId, historical.versionId, 1))), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
    assert.deepEqual(frozen(db), counts);
    assert.deepEqual(snapshotRows(db, historical.parentId), corrupted);
    withForeignKeysOff(db, () => { db.prepare(`UPDATE inofit_offer_versions SET ${field}=? WHERE id=?`)
      .run(original[field], historical.versionId); });
  }
}));

test("static boundaries preserve Planning DTO, truthful legacy callers, and no D2 side effects", withFixture(({ db }) => {
  const route = sourceText("../routes/digitalTransformationLeadEntryInoFitAdoption.routes");
  const service = sourceText("../services/digitalTransformationLeadEntryInoFitAdoption.commands");
  const store = sourceText("../db/repositories/digitalTransformationLeadEntryInoFitAdoption.store");
  assert.equal((route.match(/router\.post\(/g) || []).length, 1);
  for (const value of [route, service, store]) assert.doesNotMatch(value,
    /Azure|Gemini|Vertex|Bedrock|providerRouter|CREATE TABLE|ALTER TABLE|CREATE INDEX|schema_migrations|INSERT INTO communication_events|INSERT INTO action_requests|INSERT INTO battlefields|INSERT INTO sales_artifacts|INSERT INTO artifact_versions|UPDATE opportunities/i);
  assert.doesNotMatch(sourceText("../domain/digitalTransformationRuntime.models"), /TransformationPlanningContext=.*leadEntryInoFitVersion/);
  assert.match(sourceText("../services/accountAutomation.service"), /pending_confirmation/);
  assert.match(sourceText("../routes/automation.routes"), /explicitAdoptionRequired/);
  const leadsSource = sourceText("../leads");
  assert.match(leadsSource, /governedCurrentPreserved/);
  assert.match(leadsSource, /o\.company_id = l\.primary_company_id AND o\.status = 'active'/);
  assert.doesNotMatch(leadsSource, /scope_type = 'lead_entry'[\s\S]{0,100}ORDER BY io\.updated_at/);
  const exactReaders = [sourceText("../services/salesArtifacts.service"),
    sourceText("../services/meetingLifecycle.service"), sourceText("../services/briefs/meetingPrepBrief.service")];
  for (const reader of exactReaders) {
    assert.match(reader, /scope_type='lead_entry'[\s\S]{0,160}lead_id=\?[\s\S]{0,80}company_id=\?[\s\S]{0,80}status='active'/);
    assert.doesNotMatch(reader, /scope_type='lead_entry' AND lead_id=\? ORDER BY/);
  }
}));

function withFixture(run: (context: { db: Database.Database; upstream: Upstream }) => void | Promise<void>) {
  return async () => {
    const fixture = createCorrectiveFixture(), db = new Database(fixture.source);
    db.pragma("foreign_keys=ON"); migrateDigitalTransformationDataFoundationCorrective(db); migrateBattlefieldsCommandSafety(db);
    extendArtifactFixture(db); seedSource(db);
    db.prepare(`INSERT INTO p3_analysis(id,lead_id,snapshot,card,confidence,evidence_limitations)
      VALUES(100,1,?,'P3 card','high','bounded limits')`).run("S".repeat(2500));
    const source = createDigitalTransformationInoFitAdoptionCommands(db).adopt(1, inofitCommand("d2-source"));
    db.prepare("DELETE FROM battlefield_command_audit").run();
    const proposal = createDigitalTransformationProposalAdoptionCommands(db).adopt(1,
      proposalCommand("d2-proposal", Number(source.outcome.inofitOfferId), Number(source.outcome.versionId)));
    db.prepare("DELETE FROM battlefield_command_audit").run();
    const upstream = { parentId: Number(source.outcome.inofitOfferId), versionId: Number(source.outcome.versionId),
      proposalArtifactId: Number(proposal.outcome.artifactId), proposalVersionId: Number(proposal.outcome.artifactVersionId) };
    try { await run({ db, upstream }); } finally { db.close(); fixture.cleanup(); }
  };
}

function command(key: string, upstream: Upstream, parent: ReturnType<typeof absentParent> | ReturnType<typeof existingParent> = absentParent()) {
  return { idempotencyKey: key, actor, confirmation: { confirmed: true, level: "one_click" as const }, expectedState: {
    strategyCurrentVersionId: 1, strategyRowVersion: 1,
    opportunityInoFit: { inofitOfferId: upstream.parentId, currentVersionId: upstream.versionId, versionRowVersion: 1, status: "active" as const },
    proposal: { artifactId: upstream.proposalArtifactId, artifactVersionId: upstream.proposalVersionId }, parent
  }, payload: { offer: "Reviewed person entry framing", confidence: "high" }, reason: "Explicit reviewed Lead Entry adoption" };
}
function absentParent() { return { exists: false as const, inofitOfferId: null, currentVersionId: null, versionRowVersion: 0 as const, status: null }; }
function existingParent(id: number, currentVersionId: number | null, versionRowVersion: number) {
  return { exists: true as const, inofitOfferId: id, currentVersionId, versionRowVersion, status: "active" as const };
}
function inofitCommand(key: string) { return { idempotencyKey: key, actor, confirmation: { confirmed: true, level: "one_click" as const },
  expectedState: { promotionId: 1, strategyCurrentVersionId: 1, strategyRowVersion: 1,
    parent: { exists: false, inofitOfferId: null, currentVersionId: null, versionRowVersion: 0, status: null } },
  payload: { promotionId: 1, offer: "Reviewed fit", confidence: "high" }, reason: "Source adoption" }; }
function proposalCommand(key: string, parentId: number, versionId: number) { return { idempotencyKey: key, actor,
  confirmation: { confirmed: true, level: "one_click" as const }, expectedState: { strategyCurrentVersionId: 1, strategyRowVersion: 1,
    opportunityInoFit: { inofitOfferId: parentId, currentVersionId: versionId, versionRowVersion: 1, status: "active" as const },
    artifact: { mode: "create_artifact" as const } }, payload: { target: { mode: "create_artifact" as const },
    thesisSnapshot: "One reviewed transformation thesis", includedInitiativeIds: [1], proposal: {
      artifactType: "executive_proposal" as const, title: "Reviewed transformation proposal", markdownContent: "# Reviewed proposal",
      language: "English", tone: "executive", templateStyle: "minimal" } }, reason: "Proposal adoption" }; }

function extendArtifactFixture(db: Database.Database) {
  const artifactColumns = ["battlefield_id INTEGER", "lead_id INTEGER", "company_id INTEGER", "meeting_id INTEGER", "source_event_id INTEGER",
    "artifact_type TEXT NOT NULL DEFAULT ''", "status TEXT NOT NULL DEFAULT 'requested'", "language TEXT NOT NULL DEFAULT 'English'",
    "tone TEXT NOT NULL DEFAULT 'executive'", "template_style TEXT NOT NULL DEFAULT 'minimal'", "objective TEXT NOT NULL DEFAULT ''",
    "recommended_angle TEXT NOT NULL DEFAULT ''", "outline_json TEXT NOT NULL DEFAULT '[]'", "content_json TEXT NOT NULL DEFAULT '{}'",
    "markdown_content TEXT NOT NULL DEFAULT ''", "content_format TEXT NOT NULL DEFAULT 'markdown_legacy'", "export_format TEXT DEFAULT ''",
    "external_url TEXT DEFAULT ''", "metadata_json TEXT NOT NULL DEFAULT '{}'", "current_version_id INTEGER",
    "latest_quality_check_id INTEGER", "quality_status_cache TEXT NOT NULL DEFAULT 'not_checked'", "updated_at TEXT DEFAULT ''"];
  const versionColumns = ["content_json TEXT NOT NULL DEFAULT '{}'", "markdown_content TEXT NOT NULL DEFAULT ''", "change_note TEXT DEFAULT ''",
    "parent_version_id INTEGER", "trigger_reason TEXT NOT NULL DEFAULT 'legacy'", "user_instruction TEXT NOT NULL DEFAULT ''",
    "model_used TEXT NOT NULL DEFAULT ''", "created_by TEXT NOT NULL DEFAULT 'legacy'", "content_format TEXT NOT NULL DEFAULT 'markdown_legacy'",
    "confidence_json TEXT NOT NULL DEFAULT '{}'", "latest_quality_check_id INTEGER", "created_at TEXT DEFAULT ''"];
  for (const column of artifactColumns) db.exec(`ALTER TABLE sales_artifacts ADD COLUMN ${column}`);
  for (const column of versionColumns) db.exec(`ALTER TABLE artifact_versions ADD COLUMN ${column}`);
  for (const column of ["snapshot TEXT NOT NULL DEFAULT ''", "card TEXT NOT NULL DEFAULT ''",
    "confidence TEXT NOT NULL DEFAULT ''", "evidence_limitations TEXT NOT NULL DEFAULT ''"]) {
    db.exec(`ALTER TABLE p3_analysis ADD COLUMN ${column}`);
  }
  for (const column of ["company TEXT NOT NULL DEFAULT ''", "job_title TEXT NOT NULL DEFAULT ''",
    "location TEXT NOT NULL DEFAULT ''", "platform TEXT NOT NULL DEFAULT ''", "phone TEXT NOT NULL DEFAULT ''",
    "linkedin_url TEXT NOT NULL DEFAULT ''", "msg TEXT NOT NULL DEFAULT ''"]) {
    db.exec(`ALTER TABLE leads ADD COLUMN ${column}`);
  }
  for (const table of ["b3_profiles", "b3_analysis"]) {
    for (const column of ["snapshot TEXT NOT NULL DEFAULT ''", "card TEXT NOT NULL DEFAULT ''"]) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${column}`);
    }
  }
}
function seedSource(db: Database.Database) { db.exec(`UPDATE capability_library_versions SET lifecycle='active' WHERE id=1;
  INSERT INTO industry_taxonomy(id,industry_key,display_label) VALUES(1,'technology','Technology');
  INSERT INTO company_industry_classification_versions(id,company_id,version_number,industry_id,review_state,source) VALUES(1,1,1,1,'reviewed','manual');
  INSERT INTO company_industry_classifications(company_id,current_reviewed_version_id,row_version) VALUES(1,1,1);
  INSERT INTO industry_playbook_versions(id,industry_id,version_number,label,lifecycle,capability_library_version_id) VALUES(1,1,1,'Playbook','active',1);
  INSERT INTO company_transformation_maps(id,company_id,current_reviewed_version_id,row_version) VALUES(1,1,NULL,1);
  INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id) VALUES(1,1,1,1,'reviewed',1,1,1);
  UPDATE company_transformation_maps SET current_reviewed_version_id=1 WHERE id=1;
  INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale,status) VALUES(1,1,'selected','Selected','Rationale','candidate');
  INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reviewed_by,reviewed_at) VALUES(1,1,1,'direct_customer','reviewed','operator','2026-08-24');
  INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id,row_version) VALUES(1,1,1);
  INSERT INTO transformation_initiative_opportunity_links(id,initiative_id,map_version_id,company_id,opportunity_id,strategy_version_id,link_type,action_reason,idempotency_key) VALUES(1,1,1,1,1,1,'linked_existing','Promotion','promotion-one');`); }

function seedOtherOpportunityLeadEntry(db: Database.Database) {
  db.exec(`INSERT INTO opportunities(id,company_id,title,description,stage,status) VALUES(3,1,'Historical opportunity','','discovery','open');
    INSERT INTO opportunity_leads(opportunity_id,lead_id,relationship_role,is_primary) VALUES(3,1,'historical_entry',0);
    INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reviewed_by,reviewed_at)
      VALUES(3,3,1,'direct_customer','reviewed','operator','2026-08-24');
    INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id,row_version) VALUES(3,3,1);
    INSERT INTO inofit_offers(id,scope_type,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version)
      VALUES(30,'opportunity',1,3,'Historical source','high','active',NULL,0);
    INSERT INTO inofit_offer_versions(id,inofit_offer_id,version_number,offer,confidence,map_version_id,initiative_id,strategy_version_id,
      capability_library_version_id,playbook_version_id,source_opportunity_inofit_version_id,opportunity_id,created_by)
      VALUES(30,30,1,'Historical source','high',1,1,3,1,1,NULL,3,'operator');
    UPDATE inofit_offers SET current_version_id=30,version_row_version=1 WHERE id=30;
    INSERT INTO inofit_offers(id,scope_type,lead_id,company_id,opportunity_id,offer,confidence,status,current_version_id,version_row_version)
      VALUES(31,'lead_entry',1,1,NULL,'Historical entry','medium','active',NULL,0);
    INSERT INTO inofit_offer_versions(id,inofit_offer_id,version_number,offer,confidence,map_version_id,initiative_id,strategy_version_id,
      capability_library_version_id,playbook_version_id,source_opportunity_inofit_version_id,opportunity_id,created_by)
      VALUES(31,31,1,'Historical entry','medium',1,1,3,1,1,30,3,'operator');
    UPDATE inofit_offers SET current_version_id=31,version_row_version=1 WHERE id=31;`);
  return { parentId: 31, versionId: 31 };
}

function frozen(db: Database.Database) { return { leadEntryParents: countWhere(db, "inofit_offers", "scope_type='lead_entry'"),
  inofitVersions: count(db, "inofit_offer_versions"), audits: count(db, "battlefield_command_audit"),
  events: count(db, "communication_events"), actions: count(db, "action_requests"), attempts: count(db, "action_request_attempts"),
  battlefields: count(db, "battlefields"), artifacts: count(db, "sales_artifacts"),
  artifactVersions: count(db, "artifact_versions"), exports: count(db, "artifact_exports"), quality: count(db, "content_quality_checks"),
  stage: scalar(db, "SELECT stage FROM opportunities WHERE id=1"), status: scalar(db, "SELECT status FROM opportunities WHERE id=1"),
  primaryCompanyId: scalar(db, "SELECT primary_company_id FROM leads WHERE id=1") }; }
function snapshotRows(db: Database.Database, parentId: number) { return { parent: row(db, "SELECT * FROM inofit_offers WHERE id=?", parentId),
  versions: all(db, "SELECT * FROM inofit_offer_versions WHERE inofit_offer_id=? ORDER BY id", parentId) }; }
function restoreRows(db: Database.Database, snapshot: any) { const p = snapshot.parent;
  db.prepare("UPDATE inofit_offers SET offer=?,confidence=?,current_version_id=?,version_row_version=? WHERE id=?")
    .run(p.offer, p.confidence, p.current_version_id, p.version_row_version, p.id); }
function commands(db: Database.Database) { return createDigitalTransformationLeadEntryInoFitAdoptionCommands(db); }
function withForeignKeysOff(db: Database.Database, work: () => void) { db.pragma("foreign_keys=OFF"); try { work(); } finally { db.pragma("foreign_keys=ON"); } }
function count(db: Database.Database, table: string) { return Number((db.prepare(`SELECT COUNT(*) value FROM ${table}`).get() as any).value); }
function countWhere(db: Database.Database, table: string, where: string) { return Number((db.prepare(`SELECT COUNT(*) value FROM ${table} WHERE ${where}`).get() as any).value); }
function scalar(db: Database.Database, sql: string, ...params: unknown[]) { const value = db.prepare(sql).get(...params) as Record<string, unknown>; return value[Object.keys(value)[0]]; }
function row(db: Database.Database, sql: string, ...params: unknown[]) { return db.prepare(sql).get(...params); }
function all(db: Database.Database, sql: string, ...params: unknown[]) { return db.prepare(sql).all(...params); }
function json(db: Database.Database, sql: string, ...params: unknown[]) { return JSON.parse(String(scalar(db, sql, ...params))); }
function code(expected: string) { return (error: unknown) => error instanceof DigitalTransformationLeadEntryInoFitAdoptionError && error.code === expected; }
function errorCode(expected: string) { return (error: unknown) => Boolean(error && typeof error === "object" && "code" in error && (error as any).code === expected); }
function request(body: unknown) { return { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }; }
function sourceText(modulePath: string) { return fs.readFileSync(require.resolve(modulePath), "utf8"); }
