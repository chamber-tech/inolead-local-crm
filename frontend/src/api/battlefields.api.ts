import { api } from "./client";
import type {
  ActionRequestPresentation, ActivationPresentation, BattleFieldDetail, BattleFieldListItem,
  BattleFieldCapability, CommandAuditPresentation, LocalBattleFieldActor, MappingIssuePresentation,
  MappingStatus, OperatorSummary, Paged
} from "../types/battlefields";
import { buildActivationPayload, buildMappingDispositionPayload, buildResolveMappingPayload } from "./battlefields.contracts";
export { createLocalBattleFieldActor, newCommandIdentity } from "./battlefields.contracts";

function query(values: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) if (value !== undefined && value !== "") params.set(key, String(value));
  const result = params.toString();
  return result ? `?${result}` : "";
}

export const battlefieldsApi = {
  summary: () => api<OperatorSummary>("/battlefields-review/summary"),
  list: (filters: Record<string, string | number | boolean | undefined>) =>
    api<Paged<BattleFieldListItem>>(`/battlefields-review/battlefields${query(filters)}`),
  detail: (id: number) => api<BattleFieldDetail>(`/battlefields-review/battlefields/${id}`),
  mappingIssues: (filters: { status?: MappingStatus; entityType?: string; limit?: number; offset?: number }) =>
    api<Paged<MappingIssuePresentation>>(`/battlefields-review/mapping-issues${query(filters)}`),
  mappingIssue: (id: number) => api<MappingIssuePresentation>(`/battlefields-review/mapping-issues/${id}`),
  activation: () => api<{ items: ActivationPresentation[] }>("/battlefields-review/activation"),
  actionRequests: (filters: { battlefieldId?: number; status?: string; limit?: number; offset?: number }) =>
    api<Paged<ActionRequestPresentation>>(`/battlefields-review/action-requests${query(filters)}`),
  commandAudit: () => api<{ items: CommandAuditPresentation[] }>("/battlefields-review/command-audit?limit=40"),

  resolveMapping: (id: number, input: {
    candidate: { battlefieldId: number | null; leadId: number; companyId: number; opportunityId: number };
    expectedStatus: MappingStatus; expectedUpdatedAt: string; candidateSetHash: string;
    idempotencyKey: string; actor: LocalBattleFieldActor; reason: string;
  }) => api(`/battlefield-mapping-issues/${id}/resolve`, { method: "POST", body: buildResolveMappingPayload({
    ...input, candidateSetHash: input.candidateSetHash
  }) }),

  mappingDisposition: (id: number, action: "ignore" | "defer" | "reopen", input: {
    expectedStatus: MappingStatus; expectedUpdatedAt: string; idempotencyKey: string;
    actor: LocalBattleFieldActor; reason: string;
  }) => api(`/battlefield-mapping-issues/${id}/${action}`, { method: "POST", body: buildMappingDispositionPayload(input) }),

  changeActivation: (capability: BattleFieldCapability, input: {
    enabled: boolean; expectedEnabled: boolean; expectedVersion: number; idempotencyKey: string;
    actor: LocalBattleFieldActor; reason: string;
  }) => api(`/battlefield-command-activation/${capability}/confirm`, { method: "POST", body: buildActivationPayload(capability, input) })
};
