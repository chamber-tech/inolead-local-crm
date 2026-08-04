import type { BattleFieldCapability, LocalBattleFieldActor, MappingStatus } from "../types/battlefields";

export function buildResolveMappingPayload(input: {
  candidate: { battlefieldId: number | null; leadId: number; companyId: number; opportunityId: number };
  expectedStatus: MappingStatus;
  expectedUpdatedAt: string;
  candidateSetHash: string;
  idempotencyKey: string;
  actor: LocalBattleFieldActor;
  reason: string;
}) {
  return {
    ...(input.candidate.battlefieldId ? { battlefieldId: input.candidate.battlefieldId } : {
      identity: { leadId: input.candidate.leadId, companyId: input.candidate.companyId,
        opportunityId: input.candidate.opportunityId }
    }),
    expectedStatus: input.expectedStatus,
    expectedUpdatedAt: input.expectedUpdatedAt,
    expectedCandidateSetHash: input.candidateSetHash,
    idempotencyKey: input.idempotencyKey,
    actor: input.actor,
    confirmation: { confirmed: true as const, method: "strong_local_confirmation" as const },
    reason: input.reason,
    reevaluateCandidates: false
  };
}

export function buildMappingDispositionPayload(input: {
  expectedStatus: MappingStatus;
  expectedUpdatedAt: string;
  idempotencyKey: string;
  actor: LocalBattleFieldActor;
  reason: string;
}) {
  return { ...input };
}

export function buildActivationPayload(_capability: BattleFieldCapability, input: {
  enabled: boolean;
  expectedEnabled: boolean;
  expectedVersion: number;
  idempotencyKey: string;
  actor: LocalBattleFieldActor;
  reason: string;
}) {
  return { ...input, confirmed: true as const };
}

export function createLocalBattleFieldActor(correlationId: string): LocalBattleFieldActor {
  return {
    type: "local_user",
    id: "inolead_local_operator",
    label: "Local operator",
    sourceSurface: "battlefields_operator",
    commandSource: "mapping_review",
    correlationId
  };
}

export function newCommandIdentity(prefix: string) {
  const value = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const safe = value.replace(/[^A-Za-z0-9._:@-]/g, "-");
  return { correlationId: `${prefix}-${safe}`.slice(0, 120), idempotencyKey: `${prefix}:${safe}`.slice(0, 200) };
}
