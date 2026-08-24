import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import express from "express";
import Database from "better-sqlite3";
import { migrateBattlefieldsCommandSafety } from "../db/battlefieldsCommandSafetyMigration";
import { migrateDigitalTransformationDataFoundationCorrective } from "../db/digitalTransformationDataFoundationCorrectiveMigration";
import { createDigitalTransformationInoFitAdoptionCommands } from "../services/digitalTransformationInoFitAdoption.commands";
import { createDigitalTransformationProposalAdoptionCommands, DigitalTransformationProposalAdoptionError } from "../services/digitalTransformationProposalAdoption.commands";
import { createDigitalTransformationProposalAdoptionRouter } from "../routes/digitalTransformationProposalAdoption.routes";
import { createDigitalTransformationRuntimeService } from "../services/digitalTransformationRuntime.service";
import { createArtifactVersioningStore, DigitalTransformationProposalCompatibilityError } from "../db/repositories/artifactVersioning.store";
import { transformationProposalAdoptionCommandSchema } from "../schemas/digitalTransformationProposalAdoption.schemas";
import { createApiErrorHandler } from "../utils/errors";
import { createCorrectiveFixture } from "./digitalTransformationCorrectiveTestFixture";

const actor = { type: "local_user" as const, id: "operator-1", label: "Local operator",
  sourceSurface: "api" as const, commandSource: "test" as const };

test("create mode adopts one exact governed Proposal Version with provenance and no side effects", withFixture(({ db, source }) => {
  const before = frozen(db);
  const result = commands(db).adopt(1, command("proposal-create", source));
  const artifactId = Number(result.outcome.artifactId), versionId = Number(result.outcome.artifactVersionId);
  assert.equal(result.resultCode, "TRANSFORMATION_PROPOSAL_ADOPTED");
  assert.deepEqual(row(db, `SELECT company_id,battlefield_id,lead_id,artifact_type,status,current_version_id,content_format,
    latest_quality_check_id,quality_status_cache,markdown_content FROM sales_artifacts WHERE id=?`, artifactId), {
    company_id: 1, battlefield_id: null, lead_id: null, artifact_type: "executive_proposal", status: "draft_ready",
    current_version_id: versionId, content_format: "markdown_legacy", latest_quality_check_id: null,
    quality_status_cache: "not_checked", markdown_content: "# Reviewed proposal\n\nExact scope."
  });
  assert.deepEqual(row(db, `SELECT artifact_id,version_number,parent_version_id,trigger_reason,user_instruction,model_used,
    created_by,content_format,latest_quality_check_id FROM artifact_versions WHERE id=?`, versionId), {
    artifact_id: artifactId, version_number: 1, parent_version_id: null, trigger_reason: "transformation_proposal_adoption",
    user_instruction: "Explicit reviewed Proposal adoption", model_used: "", created_by: "operator-1",
    content_format: "markdown_legacy", latest_quality_check_id: null
  });
  assert.deepEqual(row(db, `SELECT artifact_id,opportunity_id,strategy_version_id,map_version_id,opportunity_inofit_version_id,
    capability_library_version_id,playbook_version_id,thesis_snapshot FROM artifact_version_transformation_provenance WHERE artifact_version_id=?`, versionId), {
    artifact_id: artifactId, opportunity_id: 1, strategy_version_id: 1, map_version_id: 1,
    opportunity_inofit_version_id: source.versionId, capability_library_version_id: 1, playbook_version_id: 1,
    thesis_snapshot: "One reviewed transformation thesis"
  });
  assert.deepEqual(all(db, "SELECT initiative_id FROM artifact_version_transformation_initiatives WHERE artifact_version_id=?", versionId), [{ initiative_id: 1 }]);
  assert.deepEqual(frozen(db), { ...before, artifacts: before.artifacts + 1, artifactVersions: before.artifactVersions + 1,
    proposalProvenance: before.proposalProvenance + 1, proposalInitiatives: before.proposalInitiatives + 1, audits: before.audits + 1 });
}));

test("confirmation, strict target, duplicate Initiatives, and invalid identifiers are rejected", withFixture(async ({ db, source }) => {
  const service = commands(db), input = command("confirmation", source);
  assert.throws(() => service.adopt(1, { ...input, confirmation: { confirmed: false, level: "one_click" } }), code("CONFIRMATION_REQUIRED"));
  assert.throws(() => service.adopt(1, { ...input, confirmation: { confirmed: true, level: "strong" } }), code("CONFIRMATION_LEVEL_MISMATCH"));
  assert.equal(transformationProposalAdoptionCommandSchema.safeParse({ ...input, payload: { ...input.payload, includedInitiativeIds: [1, 1] } }).success, false);
  const app = express(), logs: unknown[][] = []; app.use(express.json()); app.use("/api", createDigitalTransformationProposalAdoptionRouter(db));
  app.use(createApiErrorHandler((...items: any[]) => { logs.push(items); return null as any; }));
  const server = app.listen(0);
  try {
    const address = server.address(); if (!address || typeof address === "string") throw new Error("server");
    const response = await fetch(`http://127.0.0.1:${address.port}/api/digital-transformation/opportunities/nope/proposals/adopt`, request(input));
    assert.equal(response.status, 400); assert.equal((await response.json()).error.code, "INVALID_IDENTIFIER"); assert.equal(logs.length, 0);
  } finally { await new Promise<void>((resolve, reject) => server.close(error => error ? reject(error) : resolve())); }
}));

test("a current governed Opportunity InoFit and exact pointer/materialization contract are required", withFixture(({ db, source }) => {
  const service = commands(db);
  db.prepare("UPDATE inofit_offers SET current_version_id=NULL,version_row_version=0 WHERE id=?").run(source.parentId);
  db.prepare("DELETE FROM inofit_offer_versions WHERE id=?").run(source.versionId);
  db.prepare("DELETE FROM inofit_offers WHERE id=?").run(source.parentId);
  assert.throws(() => service.adopt(1, command("missing-inofit", source)), code("OPPORTUNITY_INOFIT_REQUIRED"));
}));

test("legacy unversioned InoFit, pointer/CAS corruption, and materialization drift are rejected", withFixture(({ db, source }) => {
  const service = commands(db);
  db.prepare("UPDATE inofit_offers SET current_version_id=NULL,version_row_version=0 WHERE id=?").run(source.parentId);
  assert.throws(() => service.adopt(1, command("legacy-inofit", source)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  db.prepare("UPDATE inofit_offers SET current_version_id=?,version_row_version=0 WHERE id=?").run(source.versionId, source.parentId);
  assert.throws(() => service.adopt(1, command("cas-corrupt", source)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  db.prepare("UPDATE inofit_offers SET version_row_version=1,offer='drift' WHERE id=?").run(source.parentId);
  assert.throws(() => service.adopt(1, command("materialization-drift", source)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("current reviewed direct_customer Strategy CAS must equal the source InoFit Strategy", withFixture(({ db, source }) => {
  const service = commands(db), base = command("strategy", source);
  assert.throws(() => service.adopt(1, { ...base, expectedState: { ...base.expectedState, strategyRowVersion: 9 } }), code("STALE_TRANSFORMATION_STATE"));
  db.prepare(`INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reviewed_by,reviewed_at)
    VALUES(2,1,2,'direct_customer','reviewed','operator','2026-08-24')`).run();
  db.prepare("UPDATE opportunity_commercial_strategies SET current_version_id=2,row_version=2 WHERE opportunity_id=1").run();
  assert.throws(() => service.adopt(1, command("advanced-strategy", source, { strategyCurrentVersionId: 2, strategyRowVersion: 2 })), code("STALE_TRANSFORMATION_STATE"));
  db.prepare("UPDATE opportunity_commercial_strategy_versions SET strategy='unknown' WHERE id=2").run();
  assert.throws(() => service.adopt(1, command("wrong-strategy", source, { strategyCurrentVersionId: 2, strategyRowVersion: 2 })), code("STRATEGY_REVIEW_REQUIRED"));
}));

test("reviewed and superseded source Maps are accepted while draft and archived are rejected", withFixture(({ db, source }) => {
  const service = commands(db);
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='superseded' WHERE id=1").run();
  assert.equal(service.adopt(1, command("superseded-map", source)).resultCode, "TRANSFORMATION_PROPOSAL_ADOPTED");
}));

test("draft and archived source Maps are ineligible and knowledge-chain corruption is not repaired", withFixture(({ db, source }) => {
  for (const lifecycle of ["draft", "archived"]) {
    db.prepare("UPDATE company_transformation_map_versions SET lifecycle=? WHERE id=1").run(lifecycle);
    assert.throws(() => commands(db).adopt(1, command(`map-${lifecycle}`, source)), code("MAP_NOT_ELIGIBLE_FOR_ADOPTION"));
  }
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='reviewed'").run();
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_inofit_version_update_guard");
    db.prepare("UPDATE inofit_offer_versions SET playbook_version_id=NULL WHERE id=?").run(source.versionId);
  });
  assert.throws(() => commands(db).adopt(1, command("knowledge-corrupt", source)), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("included Initiatives require selected source scope, candidate state, and same-Opportunity promotion", withFixture(({ db, source }) => {
  seedSecondInitiative(db, false); const service = commands(db);
  assert.throws(() => service.adopt(1, command("missing-selected", source, {}, [2])), code("PROPOSAL_SCOPE_MISMATCH"));
  assert.throws(() => service.adopt(1, command("unpromoted-extra", source, {}, [1, 2])), code("PROPOSAL_SCOPE_MISMATCH"));
  db.prepare(`INSERT INTO transformation_initiative_opportunity_links
    (initiative_id,map_version_id,company_id,opportunity_id,strategy_version_id,link_type,action_reason,idempotency_key)
    VALUES(2,1,1,1,1,'linked_existing','Second promotion','promotion-two')`).run();
  const accepted = service.adopt(1, command("promoted-extra", source, {}, [1, 2]));
  assert.deepEqual(accepted.outcome.includedInitiativeIds, [1, 2]);
}));

test("wrong-Map and excluded Initiatives cannot broaden Proposal scope", withFixture(({ db, source }) => {
  seedSecondInitiative(db, true);
  assert.throws(() => commands(db).adopt(1, command("wrong-map", source, {}, [1, 2])), code("PROPOSAL_SCOPE_MISMATCH"));
  db.prepare("UPDATE transformation_initiatives SET map_version_id=1,status='excluded' WHERE id=2").run();
  assert.throws(() => commands(db).adopt(1, command("excluded", source, {}, [1, 2])), code("PROPOSAL_SCOPE_MISMATCH"));
}));

test("optional exact BattleField is accepted and invalid identity or scope is rejected without creation", withFixture(({ db, source }) => {
  const before = count(db, "battlefields");
  db.prepare("UPDATE battlefields SET opportunity_id=2 WHERE id=1").run();
  const wrongOpportunity = battlefieldCommand("battlefield-wrong-opportunity", source, 1);
  assert.throws(() => commands(db).adopt(1, wrongOpportunity), code("PROPOSAL_SCOPE_MISMATCH"));
  db.prepare("UPDATE battlefields SET opportunity_id=1,company_id=2 WHERE id=1").run();
  const wrongCompany = battlefieldCommand("battlefield-wrong-company", source, 1);
  assert.throws(() => commands(db).adopt(1, wrongCompany), code("PROPOSAL_SCOPE_MISMATCH"));
  db.prepare("UPDATE battlefields SET company_id=1 WHERE id=1").run();
  db.prepare("DELETE FROM opportunity_leads WHERE opportunity_id=1 AND lead_id=1").run();
  const invalidIdentity = battlefieldCommand("battlefield-invalid-identity", source, 1);
  assert.throws(() => commands(db).adopt(1, invalidIdentity), code("PROPOSAL_SCOPE_MISMATCH"));
  db.prepare("INSERT INTO opportunity_leads(opportunity_id,lead_id,relationship_role,is_primary) VALUES(1,1,'',0)").run();
  const valid = battlefieldCommand("battlefield-valid", source, 1);
  const result = commands(db).adopt(1, valid);
  assert.deepEqual(row(db, "SELECT battlefield_id,lead_id,company_id FROM sales_artifacts WHERE id=?", result.outcome.artifactId),
    { battlefield_id: 1, lead_id: 1, company_id: 1 });
  assert.equal(count(db, "battlefields"), before);
}));

test("existing Artifact requires exact Company scope, approved type, BattleField integrity, and pointer/status CAS", withFixture(({ db, source }) => {
  prepareLegacyArtifact(db);
  db.prepare("UPDATE sales_artifacts SET company_id=2 WHERE id=1").run();
  assert.throws(() => commands(db).adopt(1, existingCommand("artifact-company", source, 1, 1, "requested")), code("PROPOSAL_SCOPE_MISMATCH"));
  db.prepare("UPDATE sales_artifacts SET company_id=1,artifact_type='executive_presentation_deck' WHERE id=1").run();
  assert.throws(() => commands(db).adopt(1, existingCommand("artifact-type", source, 1, 1, "requested")), code("INVALID_PROPOSAL_ARTIFACT_TYPE"));
  db.prepare("UPDATE sales_artifacts SET artifact_type='executive_proposal' WHERE id=1").run();
  assert.throws(() => commands(db).adopt(1, existingCommand("artifact-pointer-stale", source, 1, null, "requested")), code("STALE_TRANSFORMATION_STATE"));
  assert.throws(() => commands(db).adopt(1, existingCommand("artifact-status-stale", source, 1, 1, "draft_ready")), code("STALE_TRANSFORMATION_STATE"));
  db.prepare("UPDATE sales_artifacts SET battlefield_id=1 WHERE id=1").run();
  db.prepare("DELETE FROM opportunity_leads WHERE opportunity_id=1 AND lead_id=1").run();
  assert.throws(() => commands(db).adopt(1, existingCommand("artifact-battlefield-invalid", source, 1, 1, "requested")), code("PROPOSAL_SCOPE_MISMATCH"));
}));

test("existing legacy Artifact appends N+1, preserves history, and fabricates no old provenance", withFixture(({ db, source }) => {
  prepareLegacyArtifact(db); const input = existingCommand("legacy-artifact", source, 1, 1, "requested");
  const old = JSON.stringify(row(db, "SELECT * FROM artifact_versions WHERE id=1"));
  const result = commands(db).adopt(1, input), versionId = Number(result.outcome.artifactVersionId);
  assert.equal(result.outcome.artifactCreated, false); assert.equal(result.outcome.versionNumber, 2);
  assert.equal(result.outcome.previousVersionId, 1); assert.equal(scalar(db, "SELECT parent_version_id FROM artifact_versions WHERE id=?", versionId), 1);
  assert.equal(JSON.stringify(row(db, "SELECT * FROM artifact_versions WHERE id=1")), old);
  assert.equal(countWhere(db, "artifact_version_transformation_provenance", "artifact_version_id=1"), 0);
}));

test("null Artifact pointer with history and cross-Artifact pointer are data-contract violations", withFixture(({ db, source }) => {
  prepareLegacyArtifact(db); db.prepare("UPDATE sales_artifacts SET current_version_id=NULL WHERE id=1").run();
  assert.throws(() => commands(db).adopt(1, existingCommand("null-pointer-history", source, 1, null, "requested")), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  db.prepare(`INSERT INTO sales_artifacts(id,company_id,artifact_type,title,status,current_version_id) VALUES(3,1,'executive_proposal','Other','requested',NULL)`).run();
  db.prepare("UPDATE sales_artifacts SET current_version_id=1 WHERE id=3").run();
  assert.throws(() => commands(db).adopt(1, existingCommand("cross-pointer", source, 3, 1, "requested")), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("governed Artifact appends only after full current provenance validation", withFixture(({ db, source }) => {
  const first = commands(db).adopt(1, command("governed-first", source));
  const artifactId = Number(first.outcome.artifactId), firstVersion = Number(first.outcome.artifactVersionId);
  const second = commands(db).adopt(1, existingCommand("governed-second", source, artifactId, firstVersion, "draft_ready"));
  assert.equal(second.outcome.versionNumber, 2); assert.equal(second.outcome.previousVersionId, firstVersion);
  assert.equal(countWhere(db, "artifact_version_transformation_provenance", `artifact_id=${artifactId}`), 2);
  assert.equal(countWhere(db, "artifact_version_transformation_initiatives", `artifact_version_id=${firstVersion}`), 1);
}));

test("governed parent markdown drift rejects append with zero repair", withFixture(({ db, source }) => {
  const first = commands(db).adopt(1, command("parent-markdown-first", source));
  const artifactId = Number(first.outcome.artifactId), versionId = Number(first.outcome.artifactVersionId);
  db.prepare("UPDATE sales_artifacts SET markdown_content='drifted parent markdown' WHERE id=?").run(artifactId);
  assertGovernedAppendRejectedWithoutRepair(db, source, artifactId, versionId, "parent-markdown-drift");
}));

test("governed parent content_json drift rejects append with zero repair", withFixture(({ db, source }) => {
  const first = commands(db).adopt(1, command("parent-content-first", source));
  const artifactId = Number(first.outcome.artifactId), versionId = Number(first.outcome.artifactVersionId);
  db.prepare("UPDATE sales_artifacts SET content_json='{}' WHERE id=?").run(artifactId);
  assertGovernedAppendRejectedWithoutRepair(db, source, artifactId, versionId, "parent-content-drift");
}));

test("governed parent content_format drift rejects append with zero repair", withFixture(({ db, source }) => {
  const first = commands(db).adopt(1, command("parent-format-first", source));
  const artifactId = Number(first.outcome.artifactId), versionId = Number(first.outcome.artifactVersionId);
  db.prepare("UPDATE sales_artifacts SET content_format='structured_blocks' WHERE id=?").run(artifactId);
  assertGovernedAppendRejectedWithoutRepair(db, source, artifactId, versionId, "parent-format-drift");
}));

test("corrupted governed current provenance blocks append without silent repair", withFixture(({ db, source }) => {
  const first = commands(db).adopt(1, command("corrupt-first", source));
  const artifactId = Number(first.outcome.artifactId), versionId = Number(first.outcome.artifactVersionId), before = frozen(db);
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_artifact_provenance_update_guard");
    db.prepare("UPDATE artifact_version_transformation_provenance SET opportunity_id=2 WHERE artifact_version_id=?").run(versionId);
  });
  const corrupted = frozen(db);
  assert.throws(() => commands(db).adopt(1, existingCommand("corrupt-append", source, artifactId, versionId, "draft_ready")), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.deepEqual(frozen(db), corrupted); assert.equal(before.artifactVersions, corrupted.artifactVersions);
}));

test("every governed current Provenance authority reference is validated before append", withFixture(({ db, source }) => {
  const first = commands(db).adopt(1, command("reference-first", source));
  const artifactId = Number(first.outcome.artifactId), versionId = Number(first.outcome.artifactVersionId);
  const fields = ["strategy_version_id", "map_version_id", "opportunity_inofit_version_id", "capability_library_version_id", "playbook_version_id"];
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_artifact_provenance_update_guard");
    for (const field of fields) {
      db.prepare(`UPDATE artifact_version_transformation_provenance SET ${field}=999 WHERE artifact_version_id=?`).run(versionId);
      assert.throws(() => commands(db).adopt(1, existingCommand(`bad-${field}`, source, artifactId, versionId, "draft_ready")), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
      const original = field === "opportunity_inofit_version_id" ? source.versionId : 1;
      db.prepare(`UPDATE artifact_version_transformation_provenance SET ${field}=? WHERE artifact_version_id=?`).run(original, versionId);
    }
  });
  db.prepare("DELETE FROM artifact_version_transformation_initiatives WHERE artifact_version_id=?").run(versionId);
  assert.throws(() => commands(db).adopt(1, existingCommand("bad-initiative-relation", source, artifactId, versionId, "draft_ready")), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("single-current Proposal rule rejects second create, allows exact append, and rejects persisted ambiguity", withFixture(({ db, source }) => {
  const first = commands(db).adopt(1, command("single-first", source));
  assert.throws(() => commands(db).adopt(1, command("single-create-again", source)), code("TRANSFORMATION_PROPOSAL_ALREADY_EXISTS"));
  const artifactId = Number(first.outcome.artifactId), versionId = Number(first.outcome.artifactVersionId);
  assert.equal(commands(db).adopt(1, existingCommand("single-append", source, artifactId, versionId, "draft_ready")).resultCode,
    "TRANSFORMATION_PROPOSAL_ADOPTED");
}));

test("multiple persisted current Proposal candidates are a data-contract violation for D1 and C1", withFixture(({ db, source }) => {
  const first = commands(db).adopt(1, command("ambiguity-first", source));
  const firstVersion = Number(first.outcome.artifactVersionId);
  db.prepare(`INSERT INTO sales_artifacts(company_id,artifact_type,title,status,language,tone,template_style,content_json,markdown_content,
    content_format,current_version_id,quality_status_cache) VALUES(1,'executive_proposal','Duplicate','draft_ready','English','executive','minimal','{}','Duplicate','markdown_legacy',NULL,'not_checked')`).run();
  const artifactId = Number(scalar(db, "SELECT last_insert_rowid()"));
  db.prepare(`INSERT INTO artifact_versions(artifact_id,version_number,content_json,markdown_content,trigger_reason,created_by,content_format,confidence_json)
    VALUES(?,1,'{}','Duplicate','transformation_proposal_adoption','operator','markdown_legacy','{}')`).run(artifactId);
  const versionId = Number(scalar(db, "SELECT last_insert_rowid()"));
  db.prepare(`INSERT INTO artifact_version_transformation_provenance(artifact_version_id,artifact_id,opportunity_id,strategy_version_id,map_version_id,
    opportunity_inofit_version_id,capability_library_version_id,playbook_version_id,thesis_snapshot) VALUES(?,?,1,1,1,?,1,1,'Duplicate thesis')`)
    .run(versionId, artifactId, source.versionId);
  db.prepare("INSERT INTO artifact_version_transformation_initiatives VALUES(?,1)").run(versionId);
  db.prepare("UPDATE sales_artifacts SET current_version_id=? WHERE id=?").run(versionId, artifactId);
  assert.throws(() => commands(db).adopt(1, existingCommand("ambiguity-append", source, Number(first.outcome.artifactId), firstVersion, "draft_ready")), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.throws(() => createDigitalTransformationRuntimeService(db).planningContext(1), errorCode("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
}));

test("transaction-first replay survives later Artifact/InoFit/Strategy/Map state and changed content conflicts", withFixture(({ db, source }) => {
  const service = commands(db), input = command("replay-proposal", source), first = service.adopt(1, input);
  db.prepare("UPDATE sales_artifacts SET status='archived' WHERE id=?").run(first.outcome.artifactId);
  db.prepare("UPDATE inofit_offers SET version_row_version=9 WHERE id=?").run(source.parentId);
  db.prepare("UPDATE opportunity_commercial_strategy_versions SET strategy='unknown' WHERE id=1").run();
  db.prepare("UPDATE company_transformation_map_versions SET lifecycle='archived' WHERE id=1").run();
  const replay = service.adopt(1, input); assert.equal(replay.replayed, true); assert.equal(replay.target.id, first.target.id);
  assert.equal(count(db, "battlefield_command_audit"), 1); assert.equal(countWhere(db, "artifact_version_transformation_provenance", `artifact_id=${first.outcome.artifactId}`), 1);
  assert.throws(() => service.adopt(1, { ...input, payload: { ...input.payload, proposal: { ...input.payload.proposal, markdownContent: "Changed" } } }), code("IDEMPOTENCY_CONFLICT"));
}));

test("injected failure rolls back parent, Version, provenance, joins, materialization, and audit", withFixture(({ db, source }) => {
  const before = frozen(db), service = createDigitalTransformationProposalAdoptionCommands(db, { afterProvenanceInsert: () => { throw new Error("injected"); } });
  assert.throws(() => service.adopt(1, command("rollback-proposal", source)), code("TRANSFORMATION_PROPOSAL_ADOPTION_FAILED"));
  assert.deepEqual(frozen(db), before);
}));

test("generic Version writers are blocked for governed current Proposal and unchanged for legacy Artifact", withFixture(({ db, source }) => {
  const adopted = commands(db).adopt(1, command("guarded", source));
  const versions = createArtifactVersioningStore(db), artifactId = Number(adopted.outcome.artifactId);
  assert.throws(() => versions.save(artifactId, { content: {}, markdownContent: "unsafe", contentFormat: "markdown_legacy",
    triggerReason: "manual_edit" }), error => error instanceof DigitalTransformationProposalCompatibilityError &&
      error.code === "GOVERNED_TRANSFORMATION_PROPOSAL_REQUIRES_EXPLICIT_ADOPTION");
  assert.throws(() => versions.rollback(artifactId, Number(adopted.outcome.artifactVersionId)),
    error => error instanceof DigitalTransformationProposalCompatibilityError);
  prepareLegacyArtifact(db);
  const saved = versions.save(1, { content: { safe: true }, markdownContent: "Legacy edit", contentFormat: "structured_blocks",
    triggerReason: "manual_edit" });
  assert.equal(saved?.versionNumber, 2); assert.equal(scalar(db, "SELECT current_version_id FROM sales_artifacts WHERE id=1"), saved?.id);
}));

test("governed history with a null current pointer cannot re-enter generic Versioning", withFixture(({ db, source }) => {
  const adopted = commands(db).adopt(1, command("guard-null-first", source));
  const artifactId = Number(adopted.outcome.artifactId);
  db.prepare("UPDATE sales_artifacts SET current_version_id=NULL WHERE id=?").run(artifactId);
  assertGenericSaveBlockedWithoutRepair(db, artifactId);
}));

test("governed history with an unprovenanced current Version cannot re-enter generic Versioning", withFixture(({ db, source }) => {
  const adopted = commands(db).adopt(1, command("guard-unprovenanced-first", source));
  const artifactId = Number(adopted.outcome.artifactId), previousVersionId = Number(adopted.outcome.artifactVersionId);
  db.prepare(`INSERT INTO artifact_versions(artifact_id,version_number,content_json,markdown_content,parent_version_id,trigger_reason,
    created_by,content_format,confidence_json) VALUES(?,2,'{}','corrupt ungoverned current',?,'legacy','legacy','markdown_legacy','{}')`)
    .run(artifactId, previousVersionId);
  const corruptVersionId = Number(scalar(db, "SELECT last_insert_rowid()"));
  db.prepare("UPDATE sales_artifacts SET current_version_id=? WHERE id=?").run(corruptVersionId, artifactId);
  assertGenericSaveBlockedWithoutRepair(db, artifactId);
}));

test("governed history with a cross-Artifact current pointer cannot re-enter generic Versioning", withFixture(({ db, source }) => {
  const adopted = commands(db).adopt(1, command("guard-cross-first", source));
  const artifactId = Number(adopted.outcome.artifactId);
  assert.equal(Number(scalar(db, "SELECT artifact_id FROM artifact_versions WHERE id=1")), 1);
  db.prepare("UPDATE sales_artifacts SET current_version_id=1 WHERE id=?").run(artifactId);
  assertGenericSaveBlockedWithoutRepair(db, artifactId);
}));

test("governed current provenance with a mismatched Artifact cannot re-enter generic Versioning", withFixture(({ db, source }) => {
  const adopted = commands(db).adopt(1, command("guard-provenance-artifact-first", source));
  const artifactId = Number(adopted.outcome.artifactId), versionId = Number(adopted.outcome.artifactVersionId);
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_artifact_provenance_update_guard");
    db.prepare("UPDATE artifact_version_transformation_provenance SET artifact_id=1 WHERE artifact_version_id=?").run(versionId);
  });
  assertGenericSaveBlockedWithoutRepair(db, artifactId);
}));

test("historical governed Proposal rejects a sourced Opportunity InoFit Version with zero repair", withFixture(({ db, source }) => {
  const adopted = commands(db).adopt(1, command("historical-source-first", source));
  const artifactId = Number(adopted.outcome.artifactId), proposalVersionId = Number(adopted.outcome.artifactVersionId);
  db.prepare(`INSERT INTO inofit_offer_versions(inofit_offer_id,version_number,parent_version_id,offer,confidence,map_version_id,initiative_id,
    strategy_version_id,capability_library_version_id,playbook_version_id,opportunity_id) VALUES(?,2,?,'next fit','high',1,1,1,1,1,1)`)
    .run(source.parentId, source.versionId);
  const nextInoFitVersionId = Number(scalar(db, "SELECT last_insert_rowid()"));
  db.prepare("UPDATE inofit_offers SET current_version_id=?,version_row_version=2,offer='next fit',confidence='high' WHERE id=?")
    .run(nextInoFitVersionId, source.parentId);
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_inofit_version_update_guard");
    db.prepare("UPDATE inofit_offer_versions SET source_opportunity_inofit_version_id=? WHERE id=?").run(source.versionId, source.versionId);
  });
  const corrupted = frozen(db);
  const corruptedSource = row(db, "SELECT * FROM inofit_offer_versions WHERE id=?", source.versionId);
  const input = existingCommand("historical-source-append", { parentId: source.parentId, versionId: nextInoFitVersionId },
    artifactId, proposalVersionId, "draft_ready");
  input.expectedState.opportunityInoFit.versionRowVersion = 2;
  assert.throws(() => commands(db).adopt(1, input), code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.deepEqual(frozen(db), corrupted);
  assert.deepEqual(row(db, "SELECT * FROM inofit_offer_versions WHERE id=?", source.versionId), corruptedSource);
}));

test("empty governed thesis snapshot rejects append with zero repair", withFixture(({ db, source }) => {
  const adopted = commands(db).adopt(1, command("empty-thesis-first", source));
  const artifactId = Number(adopted.outcome.artifactId), versionId = Number(adopted.outcome.artifactVersionId);
  withForeignKeysOff(db, () => {
    db.exec("DROP TRIGGER IF EXISTS trg_dt_corrective_artifact_provenance_update_guard");
    db.prepare("UPDATE artifact_version_transformation_provenance SET thesis_snapshot='' WHERE artifact_version_id=?").run(versionId);
  });
  const corrupted = frozen(db), provenance = row(db,
    "SELECT * FROM artifact_version_transformation_provenance WHERE artifact_version_id=?", versionId);
  assert.throws(() => commands(db).adopt(1, existingCommand("empty-thesis-append", source, artifactId, versionId, "draft_ready")),
    code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.deepEqual(frozen(db), corrupted);
  assert.deepEqual(row(db, "SELECT * FROM artifact_version_transformation_provenance WHERE artifact_version_id=?", versionId), provenance);
}));

test("C1 planning returns the exact current Proposal and drops historical Proposal after InoFit advances", withFixture(({ db, source }) => {
  const adopted = commands(db).adopt(1, command("planning-proposal", source));
  let planning = createDigitalTransformationRuntimeService(db).planningContext(1);
  assert.deepEqual(planning.proposalVersion, { artifactId: adopted.outcome.artifactId, versionId: adopted.outcome.artifactVersionId });
  db.prepare(`INSERT INTO inofit_offer_versions(inofit_offer_id,version_number,parent_version_id,offer,confidence,map_version_id,initiative_id,
    strategy_version_id,capability_library_version_id,playbook_version_id,opportunity_id) VALUES(?,2,?,'new','high',1,1,1,1,1,1)`)
    .run(source.parentId, source.versionId);
  const next = Number(scalar(db, "SELECT last_insert_rowid() value"));
  db.prepare("UPDATE inofit_offers SET current_version_id=?,version_row_version=2,offer='new' WHERE id=?").run(next, source.parentId);
  planning = createDigitalTransformationRuntimeService(db).planningContext(1);
  assert.equal(planning.proposalVersion, null); assert.equal(count(db, "artifact_version_transformation_provenance"), 1);
}));

test("static boundaries prove exactly one D1 route and no schema, AI, Timeline, Stage, or export writer", withFixture(({ db }) => {
  const route = sourceText("../routes/digitalTransformationProposalAdoption.routes");
  const service = sourceText("../services/digitalTransformationProposalAdoption.commands");
  const store = sourceText("../db/repositories/digitalTransformationProposalAdoption.store");
  assert.equal((route.match(/router\.post\(/g) || []).length, 1);
  for (const value of [route, service, store]) assert.doesNotMatch(value,
    /Azure|Gemini|Vertex|Bedrock|providerRouter|CREATE TABLE|ALTER TABLE|CREATE INDEX|schema_migrations|INSERT INTO communication_events|INSERT INTO action_requests|INSERT INTO battlefields|INSERT INTO artifact_exports|UPDATE opportunities/i);
  assert.equal(count(db, "content_quality_checks"), 1);
  assert.ok((sourceText("../services/salesArtifacts.service").match(/assertGenericVersioningAllowed/g) || []).length >= 5);
}));

type Source = { parentId: number; versionId: number };

function withFixture(run: (context: { db: Database.Database; source: Source }) => void | Promise<void>) {
  return async () => {
    const fixture = createCorrectiveFixture(), db = new Database(fixture.source);
    db.pragma("foreign_keys=ON"); migrateDigitalTransformationDataFoundationCorrective(db); migrateBattlefieldsCommandSafety(db);
    extendArtifactFixture(db); seedSource(db);
    const adopted = createDigitalTransformationInoFitAdoptionCommands(db).adopt(1, inofitCommand("proposal-source"));
    const source = { parentId: Number(adopted.outcome.inofitOfferId), versionId: Number(adopted.outcome.versionId) };
    db.prepare("DELETE FROM battlefield_command_audit").run();
    try { await run({ db, source }); } finally { db.close(); fixture.cleanup(); }
  };
}

function extendArtifactFixture(db: Database.Database) {
  const artifactColumns = [
    "battlefield_id INTEGER", "lead_id INTEGER", "company_id INTEGER", "meeting_id INTEGER", "source_event_id INTEGER",
    "artifact_type TEXT NOT NULL DEFAULT ''", "status TEXT NOT NULL DEFAULT 'requested'", "language TEXT NOT NULL DEFAULT 'English'",
    "tone TEXT NOT NULL DEFAULT 'executive'", "template_style TEXT NOT NULL DEFAULT 'minimal'", "objective TEXT NOT NULL DEFAULT ''",
    "recommended_angle TEXT NOT NULL DEFAULT ''", "outline_json TEXT NOT NULL DEFAULT '[]'", "content_json TEXT NOT NULL DEFAULT '{}'",
    "markdown_content TEXT NOT NULL DEFAULT ''", "content_format TEXT NOT NULL DEFAULT 'markdown_legacy'", "export_format TEXT DEFAULT ''",
    "external_url TEXT DEFAULT ''", "metadata_json TEXT NOT NULL DEFAULT '{}'", "current_version_id INTEGER",
    "latest_quality_check_id INTEGER", "quality_status_cache TEXT NOT NULL DEFAULT 'not_checked'", "updated_at TEXT DEFAULT ''"
  ];
  const versionColumns = ["content_json TEXT NOT NULL DEFAULT '{}'", "markdown_content TEXT NOT NULL DEFAULT ''", "change_note TEXT DEFAULT ''",
    "parent_version_id INTEGER", "trigger_reason TEXT NOT NULL DEFAULT 'legacy'", "user_instruction TEXT NOT NULL DEFAULT ''",
    "model_used TEXT NOT NULL DEFAULT ''", "created_by TEXT NOT NULL DEFAULT 'legacy'", "content_format TEXT NOT NULL DEFAULT 'markdown_legacy'",
    "confidence_json TEXT NOT NULL DEFAULT '{}'", "latest_quality_check_id INTEGER", "created_at TEXT DEFAULT ''"];
  for (const column of artifactColumns) db.exec(`ALTER TABLE sales_artifacts ADD COLUMN ${column}`);
  for (const column of versionColumns) db.exec(`ALTER TABLE artifact_versions ADD COLUMN ${column}`);
}

function seedSource(db: Database.Database) {
  db.exec(`UPDATE capability_library_versions SET lifecycle='active' WHERE id=1;
    INSERT INTO industry_taxonomy(id,industry_key,display_label) VALUES(1,'technology','Technology');
    INSERT INTO company_industry_classification_versions(id,company_id,version_number,industry_id,review_state,source) VALUES(1,1,1,1,'reviewed','manual');
    INSERT INTO company_industry_classifications(company_id,current_reviewed_version_id,row_version) VALUES(1,1,1);
    INSERT INTO industry_playbook_versions(id,industry_id,version_number,label,lifecycle,capability_library_version_id) VALUES(1,1,1,'Playbook','active',1);
    INSERT INTO company_transformation_maps(id,company_id,current_reviewed_version_id,row_version) VALUES(1,1,NULL,1);
    INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id)
      VALUES(1,1,1,1,'reviewed',1,1,1);
    UPDATE company_transformation_maps SET current_reviewed_version_id=1 WHERE id=1;
    INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale,status) VALUES(1,1,'selected','Selected','Rationale','candidate');
    INSERT INTO opportunity_commercial_strategy_versions(id,opportunity_id,version_number,strategy,review_state,reviewed_by,reviewed_at)
      VALUES(1,1,1,'direct_customer','reviewed','operator','2026-08-24');
    INSERT INTO opportunity_commercial_strategies(opportunity_id,current_version_id,row_version) VALUES(1,1,1);
    INSERT INTO transformation_initiative_opportunity_links(id,initiative_id,map_version_id,company_id,opportunity_id,strategy_version_id,link_type,action_reason,idempotency_key)
      VALUES(1,1,1,1,1,1,'linked_existing','Promotion','promotion-one');`);
}

function inofitCommand(key: string) {
  return { idempotencyKey: key, actor, confirmation: { confirmed: true, level: "one_click" as const },
    expectedState: { promotionId: 1, strategyCurrentVersionId: 1, strategyRowVersion: 1,
      parent: { exists: false, inofitOfferId: null, currentVersionId: null, versionRowVersion: 0, status: null } },
    payload: { promotionId: 1, offer: "Reviewed fit", confidence: "high" }, reason: "Source adoption" };
}

function command(key: string, source: Source, strategy: { strategyCurrentVersionId?: number; strategyRowVersion?: number } = {}, initiatives = [1]) {
  return { idempotencyKey: key, actor, confirmation: { confirmed: true, level: "one_click" as const }, expectedState: {
    strategyCurrentVersionId: strategy.strategyCurrentVersionId || 1, strategyRowVersion: strategy.strategyRowVersion || 1,
    opportunityInoFit: { inofitOfferId: source.parentId, currentVersionId: source.versionId, versionRowVersion: 1, status: "active" as const },
    artifact: { mode: "create_artifact" as const }
  }, payload: { target: { mode: "create_artifact" as const }, thesisSnapshot: "One reviewed transformation thesis",
    includedInitiativeIds: initiatives, proposal: { artifactType: "executive_proposal" as const, title: "Reviewed transformation proposal",
      markdownContent: "# Reviewed proposal\n\nExact scope.", language: "English", tone: "executive", templateStyle: "minimal" } },
    reason: "Explicit reviewed Proposal adoption" };
}

function existingCommand(key: string, source: Source, artifactId: number, currentVersionId: number | null, status: string) {
  const input = command(key, source);
  return { ...input, expectedState: { ...input.expectedState,
    artifact: { mode: "existing_artifact" as const, artifactId, currentVersionId, status } },
    payload: { ...input.payload, target: { mode: "existing_artifact" as const, artifactId } } };
}

function battlefieldCommand(key: string, source: Source, battlefieldId: number) {
  const input = command(key, source);
  return { ...input, payload: { ...input.payload, target: { mode: "create_artifact" as const, battlefieldId } } };
}

function prepareLegacyArtifact(db: Database.Database) {
  db.prepare(`UPDATE sales_artifacts SET company_id=1,artifact_type='executive_proposal',title='Legacy',status='requested',
    current_version_id=1,content_json='{}',markdown_content='Legacy',content_format='markdown_legacy' WHERE id=1`).run();
  db.prepare(`UPDATE artifact_versions SET content_json='{}',markdown_content='Legacy',trigger_reason='legacy',content_format='markdown_legacy' WHERE id=1`).run();
}

function assertGovernedAppendRejectedWithoutRepair(db: Database.Database, source: Source, artifactId: number,
  versionId: number, key: string) {
  const corrupted = frozen(db);
  const parent = row(db, "SELECT content_json,markdown_content,content_format,current_version_id FROM sales_artifacts WHERE id=?", artifactId);
  assert.throws(() => commands(db).adopt(1, existingCommand(key, source, artifactId, versionId, "draft_ready")),
    code("DIGITAL_TRANSFORMATION_DATA_CONTRACT_VIOLATION"));
  assert.deepEqual(frozen(db), corrupted);
  assert.deepEqual(row(db, "SELECT content_json,markdown_content,content_format,current_version_id FROM sales_artifacts WHERE id=?", artifactId), parent);
}

function assertGenericSaveBlockedWithoutRepair(db: Database.Database, artifactId: number) {
  const versionsBefore = count(db, "artifact_versions");
  const pointerBefore = scalar(db, "SELECT current_version_id FROM sales_artifacts WHERE id=?", artifactId);
  assert.throws(() => createArtifactVersioningStore(db).save(artifactId, { content: {}, markdownContent: "unsafe",
    contentFormat: "markdown_legacy", triggerReason: "manual_edit" }),
  error => error instanceof DigitalTransformationProposalCompatibilityError &&
    error.code === "GOVERNED_TRANSFORMATION_PROPOSAL_REQUIRES_EXPLICIT_ADOPTION");
  assert.equal(count(db, "artifact_versions"), versionsBefore);
  assert.equal(scalar(db, "SELECT current_version_id FROM sales_artifacts WHERE id=?", artifactId), pointerBefore);
}

function seedSecondInitiative(db: Database.Database, otherMap: boolean) {
  if (otherMap) db.exec(`INSERT INTO company_transformation_map_versions(id,map_id,company_id,version_number,lifecycle,industry_classification_version_id,playbook_version_id,capability_library_version_id)
    VALUES(2,1,1,2,'superseded',1,1,1)`);
  db.prepare(`INSERT INTO transformation_initiatives(id,map_version_id,initiative_key,title,rationale,status)
    VALUES(2,?,'second','Second','Rationale','candidate')`).run(otherMap ? 2 : 1);
}

function frozen(db: Database.Database) {
  return { events: count(db, "communication_events"), actions: count(db, "action_requests"), attempts: count(db, "action_request_attempts"),
    battlefields: count(db, "battlefields"), exports: count(db, "artifact_exports"), artifacts: count(db, "sales_artifacts"),
    artifactVersions: count(db, "artifact_versions"), proposalProvenance: count(db, "artifact_version_transformation_provenance"),
    proposalInitiatives: count(db, "artifact_version_transformation_initiatives"), audits: count(db, "battlefield_command_audit"),
    quality: count(db, "content_quality_checks"), stage: scalar(db, "SELECT stage FROM opportunities WHERE id=1"),
    status: scalar(db, "SELECT status FROM opportunities WHERE id=1") };
}

function commands(db: Database.Database) { return createDigitalTransformationProposalAdoptionCommands(db); }
function withForeignKeysOff(db: Database.Database, work: () => void) { db.pragma("foreign_keys=OFF"); try { work(); } finally { db.pragma("foreign_keys=ON"); } }
function count(db: Database.Database, table: string) { return Number((db.prepare(`SELECT COUNT(*) value FROM ${table}`).get() as any).value); }
function countWhere(db: Database.Database, table: string, where: string) { return Number((db.prepare(`SELECT COUNT(*) value FROM ${table} WHERE ${where}`).get() as any).value); }
function scalar(db: Database.Database, sql: string, ...params: unknown[]) { const value = db.prepare(sql).get(...params) as Record<string, unknown>; return value[Object.keys(value)[0]]; }
function row(db: Database.Database, sql: string, ...params: unknown[]) { return db.prepare(sql).get(...params); }
function all(db: Database.Database, sql: string, ...params: unknown[]) { return db.prepare(sql).all(...params); }
function code(expected: string) { return (error: unknown) => error instanceof DigitalTransformationProposalAdoptionError && error.code === expected; }
function errorCode(expected: string) { return (error: unknown) => Boolean(error && typeof error === "object" && "code" in error && (error as { code?: unknown }).code === expected); }
function request(body: unknown) { return { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }; }
function sourceText(modulePath: string) { return fs.readFileSync(require.resolve(modulePath), "utf8"); }
