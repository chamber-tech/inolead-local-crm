import type Database from "better-sqlite3";
import { createBattlefieldsStore, BattleFieldStoreError } from "../db/repositories/battlefields.store";
import { createBattlefieldsCommandSafetyStore } from "../db/repositories/battlefieldsCommandSafety.store";
import { createBattlefieldMappingCommands } from "./battlefieldMapping.commands";
import { normalizeBattleFieldActor, type BattleFieldActorInput } from "./battlefieldActor";
import { battlefieldLifecycleStages, deriveStageSuggestion, isBattleFieldLifecycleStage,
  type BattleFieldLifecycleStage } from "./battlefieldLifecycle.service";

export class BattleFieldCommandError extends Error {
  constructor(public readonly status: 400 | 404 | 409 | 422, public readonly code: string, message: string) {
    super(message);
    this.name = "BattleFieldCommandError";
  }
}

export type CreateStageActionRequestInput = {
  proposedStage: BattleFieldLifecycleStage;
  reason: string;
  idempotencyKey: string;
  actor: BattleFieldActorInput;
  confirmationLevel?: "one_click" | "strong";
  sourceEventId?: number | null;
  expiresAt?: string;
};

export function createBattlefieldsCommands(database: Database.Database) {
  const store = createBattlefieldsStore(database);
  const safety = createBattlefieldsCommandSafetyStore(database);
  const mapping = createBattlefieldMappingCommands(database);

  function createBattlefield(input: { leadId: number; companyId: number; opportunityId: number; language?: string }) {
    safety.requireEnabled("compatibility_adapters");
    try {
      return store.createFromIdentity(input);
    } catch (error) {
      if (error instanceof BattleFieldStoreError) {
        throw new BattleFieldCommandError(error.code === "NOT_FOUND" ? 404 : 422, error.code, error.message);
      }
      throw error;
    }
  }

  function createStageActionRequest(battlefieldId: number, input: CreateStageActionRequestInput) {
    safety.requireEnabled("stage_commands");
    const actor = normalizeBattleFieldActor(input.actor);
    const battlefield = requireBattlefield(store, battlefieldId);
    if (!isBattleFieldLifecycleStage(input.proposedStage)) {
      throw new BattleFieldCommandError(422, "INVALID_STAGE", "The proposed BattleField stage is not supported.");
    }
    const existing = database.prepare("SELECT id FROM action_requests WHERE idempotency_key=?").get(input.idempotencyKey) as { id: number } | undefined;
    if (existing) return replayedCreation(existing.id, battlefieldId, input.proposedStage);
    if (input.sourceEventId) validateSourceEvent(database, input.sourceEventId, battlefield);
    try {
      const result = database.prepare(`INSERT INTO action_requests (
        battlefield_id, action_category, request_type, target_entity_type, target_entity_id,
        confirmation_level, proposed_payload_json, suggestion_reason, source_event_id,
        status, created_by, created_actor_json, command_source, expected_state_json,
        idempotency_key, expires_at, metadata_json
      ) VALUES (?, 'lifecycle', 'stage_change', 'battlefield', ?, ?, ?, ?, ?,
        'proposed', ?, ?, ?, ?, ?, ?, ?)`)
        .run(battlefieldId, battlefieldId, input.confirmationLevel || "one_click",
          JSON.stringify({ currentStage: battlefield.lifecycleStage, stage: input.proposedStage }),
          input.reason, input.sourceEventId || null, actor.id, JSON.stringify(actor), actor.commandSource,
          JSON.stringify({ lifecycleStage: battlefield.lifecycleStage }), input.idempotencyKey,
          input.expiresAt || "", JSON.stringify({ source: "battlefield_command" }));
      return { actionRequest: store.getActionRequest(Number(result.lastInsertRowid)), replayed: false };
    } catch (error) {
      const replay = database.prepare("SELECT id FROM action_requests WHERE idempotency_key=?").get(input.idempotencyKey) as { id: number } | undefined;
      if (replay) return replayedCreation(replay.id, battlefieldId, input.proposedStage);
      throw error;
    }
  }

  function confirmActionRequest(id: number, input: { actor: BattleFieldActorInput; approvedStage?: BattleFieldLifecycleStage }) {
    safety.requireEnabled("stage_commands");
    const request = requireActionRequest(store, id);
    if (request.status === "completed") return { actionRequest: request, battlefield: store.getById(request.battlefieldId), replayed: true };
    if (!['proposed', 'edited'].includes(request.status)) {
      throw new BattleFieldCommandError(409, "ACTION_REQUEST_STATE_CONFLICT", `Action Request cannot be confirmed from ${request.status}.`);
    }
    return executeStageRequest(id, request.status, input);
  }

  function retryActionRequest(id: number, input: { actor: BattleFieldActorInput; approvedStage?: BattleFieldLifecycleStage }) {
    safety.requireEnabled("stage_commands");
    const request = requireActionRequest(store, id);
    if (request.status !== "failed") {
      throw new BattleFieldCommandError(409, "ACTION_REQUEST_STATE_CONFLICT", "Only a failed Action Request can be retried.");
    }
    return executeStageRequest(id, "failed", input);
  }

  function executeStageRequest(id: number, expectedStatus: string, input: { actor: BattleFieldActorInput; approvedStage?: BattleFieldLifecycleStage }) {
    const actor = normalizeBattleFieldActor(input.actor);
    const request = requireActionRequest(store, id);
    if (request.requestType !== "stage_change" || request.targetEntityType !== "battlefield") {
      throw new BattleFieldCommandError(422, "UNSUPPORTED_ACTION_REQUEST", "This Action Request executor is not activated in Phase 51C.");
    }
    if (request.confirmationLevel === "none" || request.confirmationLevel === "external_mutation") {
      throw new BattleFieldCommandError(422, "CONFIRMATION_LEVEL_NOT_EXECUTABLE", "This confirmation level cannot execute a local Stage mutation.");
    }
    if (request.expiresAt && Date.parse(request.expiresAt) <= Date.now()) {
      throw new BattleFieldCommandError(409, "ACTION_REQUEST_EXPIRED", "Action Request has expired.");
    }
    const battlefield = requireBattlefield(store, request.battlefieldId);
    const proposed = request.proposedPayload;
    const targetStage = input.approvedStage || proposed.stage;
    if (!isBattleFieldLifecycleStage(targetStage)) {
      throw new BattleFieldCommandError(422, "INVALID_STAGE", "Approved Stage is not supported.");
    }
    if (String(proposed.currentStage || "") !== battlefield.lifecycleStage) {
      throw new BattleFieldCommandError(409, "STALE_BATTLEFIELD_STAGE", "BattleField Stage changed after this Action Request was proposed.");
    }
    const approvedPayload = { currentStage: battlefield.lifecycleStage, stage: targetStage };
    const now = new Date().toISOString();
    const attempt = safety.beginAttempt(id, "stage_change", actor,
      { actionRequestStatus: expectedStatus, lifecycleStage: battlefield.lifecycleStage });
    const transaction = database.transaction(() => {
      const confirmed = database.prepare(`UPDATE action_requests SET status='confirmed', confirmed_by=?,
        confirmed_actor_json=?, approved_payload_json=?, confirmed_at=?, failure_code='', failure_message=''
        WHERE id=? AND status=?`).run(actor.id, JSON.stringify(actor), JSON.stringify(approvedPayload), now, id, expectedStatus);
      if (confirmed.changes !== 1) {
        throw new BattleFieldCommandError(409, "ACTION_REQUEST_STATE_CONFLICT", "Action Request changed before confirmation completed.");
      }
      database.prepare("UPDATE action_requests SET status='executing' WHERE id=? AND status='confirmed'").run(id);
      database.prepare("UPDATE battlefields SET lifecycle_stage=?, updated_at=CURRENT_TIMESTAMP WHERE id=?")
        .run(targetStage, battlefield.id);
      const eventResult = database.prepare(`INSERT INTO communication_events (
        lead_id, company_id, battlefield_id, action_request_id, type, channel, direction,
        status, summary, source, metadata_json, next_action, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 'battlefield_stage_changed', 'internal', 'internal', 'recorded', ?,
        'confirmed_action_request', ?, 'Review the updated BattleField lifecycle', ?, ?)`)
        .run(battlefield.leadId, battlefield.companyId, battlefield.id, id,
          `BattleField Stage changed from ${battlefield.lifecycleStage} to ${targetStage}`,
          JSON.stringify({ previousStage: battlefield.lifecycleStage, newStage: targetStage,
            actor: actor.id, commandSource: actor.commandSource, correlationId: actor.correlationId || "",
            actionRequestId: id, reason: request.suggestionReason,
            source: request.sourceEventId ? "stage_suggestion" : "explicit_local_action" }), now, now);
      const eventId = Number(eventResult.lastInsertRowid);
      database.prepare(`UPDATE action_requests SET status='completed', executed_at=?, resolved_at=?,
        metadata_json=? WHERE id=? AND status='executing'`).run(now, now,
          JSON.stringify({ ...(request.metadata || {}), completionEventId: eventId }), id);
      safety.completeAttempt(attempt?.id, "STAGE_CHANGED", { completionEventId: eventId });
      return eventId;
    });
    let completionEventId: number;
    try {
      completionEventId = transaction();
    } catch (error) {
      const failureMessage = "Local Stage execution failed safely.";
      safety.failAttempt(attempt?.id, "LOCAL_EXECUTION_FAILED", failureMessage);
      database.prepare(`UPDATE action_requests SET status='failed', failure_code='LOCAL_EXECUTION_FAILED',
        failure_message=?, resolved_at=? WHERE id=? AND status=?`)
        .run(failureMessage, new Date().toISOString(), id, expectedStatus);
      if (!(error instanceof BattleFieldCommandError)) {
        const failedAt = new Date().toISOString();
        database.prepare(`INSERT INTO communication_events (
          lead_id, company_id, battlefield_id, action_request_id, type, channel, direction,
          status, summary, source, metadata_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'local_command_failed', 'internal', 'internal', 'failed',
          'Local BattleField command failed safely.', 'action_request', ?, ?, ?)`)
          .run(battlefield.leadId, battlefield.companyId, battlefield.id, id,
            JSON.stringify({ actor: actor.id, commandSource: actor.commandSource,
              actionRequestId: id, failureCode: "LOCAL_EXECUTION_FAILED" }), failedAt, failedAt);
      }
      if (error instanceof BattleFieldCommandError) throw error;
      throw new BattleFieldCommandError(422, "LOCAL_EXECUTION_FAILED", "Local Stage execution failed safely and can be retried.");
    }
    return { actionRequest: store.getActionRequest(id), battlefield: store.getById(battlefield.id), completionEventId, replayed: false };
  }

  function replayedCreation(id: number, battlefieldId: number, proposedStage: BattleFieldLifecycleStage) {
    const request = store.getActionRequest(id) as any;
    if (!request || request.battlefieldId !== battlefieldId || request.requestType !== "stage_change"
      || request.proposedPayload?.stage !== proposedStage) {
      throw new BattleFieldCommandError(409, "IDEMPOTENCY_KEY_CONFLICT",
        "Idempotency key is already associated with a different Action Request.");
    }
    return { actionRequest: request, replayed: true };
  }

  function resolveWithoutMutation(id: number, status: "ignored" | "cancelled", actorInput: BattleFieldActorInput) {
    safety.requireEnabled("stage_commands");
    const actor = normalizeBattleFieldActor(actorInput);
    const request = requireActionRequest(store, id);
    if (request.status === status) return { actionRequest: request, replayed: true };
    if (!['proposed', 'edited'].includes(request.status)) {
      throw new BattleFieldCommandError(409, "ACTION_REQUEST_STATE_CONFLICT", `Action Request cannot become ${status} from ${request.status}.`);
    }
    const battlefield = requireBattlefield(store, request.battlefieldId);
    const now = new Date().toISOString();
    database.transaction(() => {
      const result = database.prepare(`UPDATE action_requests SET status=?, resolved_at=?, metadata_json=?
        WHERE id=? AND status=?`).run(status, now,
          JSON.stringify({ ...(request.metadata || {}), resolvedBy: actor.id,
            commandSource: actor.commandSource }), id, request.status);
      if (result.changes !== 1) throw new BattleFieldCommandError(409, "ACTION_REQUEST_STATE_CONFLICT", "Action Request changed before resolution completed.");
      database.prepare(`INSERT INTO communication_events (
        lead_id, company_id, battlefield_id, action_request_id, type, channel, direction,
        status, summary, source, metadata_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'internal', 'internal', 'recorded', ?, 'action_request', ?, ?, ?)`)
        .run(battlefield.leadId, battlefield.companyId, battlefield.id, id,
          status === "ignored" ? "action_request_ignored" : "action_request_cancelled",
          `Action Request ${status}`, JSON.stringify({ actor: actor.id,
            commandSource: actor.commandSource, actionRequestId: id }), now, now);
    })();
    return { actionRequest: store.getActionRequest(id), replayed: false };
  }

  return {
    store,
    createBattlefield,
    createStageActionRequest,
    confirmActionRequest,
    retryActionRequest,
    ignoreActionRequest(id: number, actor: BattleFieldActorInput) { return resolveWithoutMutation(id, "ignored", actor); },
    cancelActionRequest(id: number, actor: BattleFieldActorInput) { return resolveWithoutMutation(id, "cancelled", actor); },
    resolveMappingIssue: mapping.resolve,
    ignoreMappingIssue: mapping.ignore,
    deferMappingIssue: mapping.defer,
    reopenMappingIssue: mapping.reopen,
    getActivationState: safety.getActivationState,
    changeActivation: safety.changeActivation,
    listActionRequestAttempts: safety.listAttempts,
    getStageSuggestion(id: number) {
      const battlefield = requireBattlefield(store, id);
      const lead = store.getLifecycleLead(id) as any;
      const events = store.listLifecycleEvents(id) as any[];
      return deriveStageSuggestion(id, battlefield.lifecycleStage as BattleFieldLifecycleStage, lead || {}, events);
    },
    lifecycleStages: battlefieldLifecycleStages
  };
}

function requireBattlefield(store: ReturnType<typeof createBattlefieldsStore>, id: number) {
  const battlefield = store.getById(id) as any;
  if (!battlefield) throw new BattleFieldCommandError(404, "BATTLEFIELD_NOT_FOUND", "BattleField not found.");
  return battlefield;
}

function requireActionRequest(store: ReturnType<typeof createBattlefieldsStore>, id: number) {
  const request = store.getActionRequest(id) as any;
  if (!request) throw new BattleFieldCommandError(404, "ACTION_REQUEST_NOT_FOUND", "Action Request not found.");
  return request;
}

function validateSourceEvent(database: Database.Database, sourceEventId: number, battlefield: any) {
  const event = database.prepare(`SELECT lead_id AS leadId, battlefield_id AS battlefieldId
    FROM communication_events WHERE id=?`).get(sourceEventId) as { leadId: number; battlefieldId: number | null } | undefined;
  if (!event) throw new BattleFieldCommandError(404, "SOURCE_EVENT_NOT_FOUND", "Source communication event not found.");
  if (event.leadId !== battlefield.leadId || (event.battlefieldId && event.battlefieldId !== battlefield.id)) {
    throw new BattleFieldCommandError(422, "SOURCE_EVENT_SCOPE_MISMATCH", "Source event does not belong to this BattleField identity.");
  }
}

export type BattlefieldsCommands = ReturnType<typeof createBattlefieldsCommands>;
