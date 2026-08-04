import assert from "node:assert/strict";
import test from "node:test";
import { buildActivationPayload, buildMappingDispositionPayload, buildResolveMappingPayload,
  createLocalBattleFieldActor, newCommandIdentity } from "../api/battlefields.contracts";

test("Mapping resolution payload preserves exact reviewed state and typed actor", () => {
  const identity = newCommandIdentity("review-test");
  const actor = createLocalBattleFieldActor(identity.correlationId);
  const payload = buildResolveMappingPayload({
    candidate: { battlefieldId: null, leadId: 4, companyId: 5, opportunityId: 6 },
    expectedStatus: "open",
    expectedUpdatedAt: "2026-08-04T10:00:00.000Z",
    candidateSetHash: "a".repeat(64),
    idempotencyKey: identity.idempotencyKey,
    actor,
    reason: "Reviewed exact identity."
  });
  assert.equal("identity" in payload, true);
  assert.deepEqual("identity" in payload ? payload.identity : null, { leadId: 4, companyId: 5, opportunityId: 6 });
  assert.equal(payload.expectedCandidateSetHash, "a".repeat(64));
  assert.equal(payload.actor.sourceSurface, "battlefields_operator");
  assert.equal(payload.actor.commandSource, "mapping_review");
  assert.deepEqual(payload.confirmation, { confirmed: true, method: "strong_local_confirmation" });
  assert.equal(payload.reevaluateCandidates, false);
});

test("disposition and activation payloads retain CAS and one-attempt identity", () => {
  const identity = newCommandIdentity("activation-test");
  const actor = createLocalBattleFieldActor(identity.correlationId);
  const disposition = buildMappingDispositionPayload({ expectedStatus: "deferred",
    expectedUpdatedAt: "2026-08-04T11:00:00.000Z", idempotencyKey: identity.idempotencyKey,
    actor, reason: "Review again later." });
  const activation = buildActivationPayload("mapping_resolution", { enabled: true,
    expectedEnabled: false, expectedVersion: 3, idempotencyKey: identity.idempotencyKey,
    actor, reason: "Enable reviewed local mapping." });
  assert.equal(disposition.idempotencyKey, identity.idempotencyKey);
  assert.equal(activation.idempotencyKey, identity.idempotencyKey);
  assert.equal(activation.expectedVersion, 3);
  assert.equal(activation.confirmed, true);
  assert.match(identity.correlationId, /^[A-Za-z0-9._:@-]+$/);
  assert.match(identity.idempotencyKey, /^[A-Za-z0-9._:@-]+$/);
});
