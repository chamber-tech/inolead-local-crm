import { randomUUID } from "node:crypto";
import type Database from "better-sqlite3";
import { battlefieldCommandCapabilities, type BattleFieldCommandCapability } from "../battlefieldsCommandSafetyMigration";
import { normalizeBattleFieldActor, type BattleFieldActorInput } from "../../services/battlefieldActor";

export class BattleFieldCommandSafetyError extends Error {
  constructor(public readonly status: 400 | 404 | 409 | 422, public readonly code: string, message: string) {
    super(message);
    this.name = "BattleFieldCommandSafetyError";
  }
}

export function createBattlefieldsCommandSafetyStore(database: Database.Database) {
  function getActivationState() {
    if (!tableExists(database, "battlefield_command_activation")) {
      return legacyActivationState();
    }
    const rows = database.prepare(`SELECT capability, enabled, version, updated_by AS updatedBy,
      updated_at AS updatedAt FROM battlefield_command_activation ORDER BY capability`).all() as any[];
    return Object.fromEntries(rows.map((row) => [row.capability, {
      capability: row.capability,
      enabled: Boolean(row.enabled),
      version: Number(row.version),
      updatedBy: row.updatedBy,
      updatedAt: row.updatedAt
    }])) as Record<BattleFieldCommandCapability, ActivationRecord>;
  }

  function requireEnabled(capability: BattleFieldCommandCapability) {
    if (capability === "external_executors") {
      throw new BattleFieldCommandSafetyError(422, "EXTERNAL_EXECUTORS_DISABLED", "External BattleField executors are hard-disabled.");
    }
    const state = getActivationState()[capability];
    if (!state?.enabled) {
      throw new BattleFieldCommandSafetyError(422, "BATTLEFIELD_COMMAND_DISABLED", `${capability} is not activated.`);
    }
    return state;
  }

  function changeActivation(input: {
    capability: BattleFieldCommandCapability;
    enabled: boolean;
    expectedEnabled: boolean;
    expectedVersion: number;
    idempotencyKey: string;
    confirmed: true;
    actor: BattleFieldActorInput;
    reason: string;
  }) {
    if (!battlefieldCommandCapabilities.includes(input.capability)) {
      throw new BattleFieldCommandSafetyError(400, "INVALID_CAPABILITY", "Unsupported BattleField command capability.");
    }
    if (input.capability === "reads" && !input.enabled) {
      throw new BattleFieldCommandSafetyError(422, "READS_REQUIRED", "BattleField reads must remain enabled.");
    }
    if (input.capability === "external_executors" && input.enabled) {
      throw new BattleFieldCommandSafetyError(422, "EXTERNAL_EXECUTORS_DISABLED", "External BattleField executors cannot be enabled in Phase 51D.");
    }
    if (input.confirmed !== true) {
      throw new BattleFieldCommandSafetyError(422, "CONFIRMATION_REQUIRED", "Explicit local confirmation is required.");
    }
    const actor = normalizeBattleFieldActor(input.actor);
    const payload = stableJson({ capability: input.capability, enabled: input.enabled,
      expectedEnabled: input.expectedEnabled, expectedVersion: input.expectedVersion, reason: input.reason });
    const replay = getAuditByKey(input.idempotencyKey);
    if (replay) {
      replayAudit(replay, "activation_change", input.capability, 0, payload);
      return { activation: getActivationState()[input.capability], replayed: true };
    }

    const transaction = database.transaction(() => {
      const current = getActivationState()[input.capability];
      if (!current) throw new BattleFieldCommandSafetyError(404, "ACTIVATION_STATE_NOT_FOUND", "Activation state not found.");
      if (current.enabled !== input.expectedEnabled || current.version !== input.expectedVersion) {
        throw new BattleFieldCommandSafetyError(409, "STALE_ACTIVATION_STATE", "Activation state changed before confirmation.");
      }
      const changed = database.prepare(`UPDATE battlefield_command_activation SET enabled=?, version=version+1,
        updated_by=?, actor_json=?, updated_at=CURRENT_TIMESTAMP
        WHERE capability=? AND enabled=? AND version=?`)
        .run(input.enabled ? 1 : 0, actor.id, JSON.stringify(actor), input.capability,
          input.expectedEnabled ? 1 : 0, input.expectedVersion);
      if (changed.changes !== 1) {
        throw new BattleFieldCommandSafetyError(409, "STALE_ACTIVATION_STATE", "Activation state changed before confirmation.");
      }
      insertAudit({ idempotencyKey: input.idempotencyKey, commandType: "activation_change",
        targetEntityType: input.capability, targetEntityId: 0, actor,
        expectedState: payload, resultCode: input.enabled ? "ACTIVATED" : "DEACTIVATED",
        summary: `${input.capability} ${input.enabled ? "activated" : "deactivated"}.` });
      return getActivationState()[input.capability];
    });
    return { activation: transaction(), replayed: false };
  }

  function beginAttempt(actionRequestId: number, commandType: string, actorInput: BattleFieldActorInput,
    expectedState: Record<string, unknown>) {
    if (!tableExists(database, "action_request_attempts")) return null;
    const actor = normalizeBattleFieldActor(actorInput);
    const next = Number((database.prepare(`SELECT COALESCE(MAX(attempt_number),0)+1 AS value
      FROM action_request_attempts WHERE action_request_id=?`).get(actionRequestId) as any).value || 1);
    const executionToken = `${actionRequestId}:${next}:${randomUUID()}`;
    const result = database.prepare(`INSERT INTO action_request_attempts (
      action_request_id, attempt_number, command_type, actor_json, status,
      expected_state_json, execution_token, started_at
    ) VALUES (?, ?, ?, ?, 'executing', ?, ?, ?)`)
      .run(actionRequestId, next, commandType, JSON.stringify(actor), JSON.stringify(expectedState),
        executionToken, new Date().toISOString());
    return { id: Number(result.lastInsertRowid), attemptNumber: next, executionToken };
  }

  function completeAttempt(id: number | null | undefined, resultCode: string, metadata: Record<string, unknown> = {}) {
    if (!id) return;
    database.prepare(`UPDATE action_request_attempts SET status='completed', result_code=?, metadata_json=?,
      completed_at=? WHERE id=? AND status='executing'`)
      .run(resultCode, JSON.stringify(metadata), new Date().toISOString(), id);
  }

  function failAttempt(id: number | null | undefined, code: string, message: string) {
    if (!id) return;
    database.prepare(`UPDATE action_request_attempts SET status='failed', failure_code=?, failure_message=?,
      completed_at=? WHERE id=? AND status='executing'`)
      .run(code, safeMessage(message), new Date().toISOString(), id);
  }

  function listAttempts(actionRequestId: number): ActionRequestAttemptRecord[] {
    if (!tableExists(database, "action_request_attempts")) return [];
    return database.prepare(`SELECT id, action_request_id AS actionRequestId, attempt_number AS attemptNumber,
      command_type AS commandType, status, result_code AS resultCode, failure_code AS failureCode,
      failure_message AS failureMessage, started_at AS startedAt, completed_at AS completedAt
      FROM action_request_attempts WHERE action_request_id=? ORDER BY attempt_number`).all(actionRequestId) as ActionRequestAttemptRecord[];
  }

  function getAuditByKey(idempotencyKey: string) {
    if (!tableExists(database, "battlefield_command_audit")) return null;
    return database.prepare(`SELECT id, idempotency_key AS idempotencyKey, command_type AS commandType,
      target_entity_type AS targetEntityType, target_entity_id AS targetEntityId,
      expected_state_json AS expectedStateJson, result_code AS resultCode, summary, created_at AS createdAt
      FROM battlefield_command_audit WHERE idempotency_key=?`).get(idempotencyKey) as any || null;
  }

  function insertAudit(input: { idempotencyKey: string; commandType: string; targetEntityType: string;
    targetEntityId: number; actor: ReturnType<typeof normalizeBattleFieldActor>; expectedState: string;
    resultCode: string; summary: string }) {
    database.prepare(`INSERT INTO battlefield_command_audit (
      idempotency_key, command_type, target_entity_type, target_entity_id, actor_json,
      status, expected_state_json, result_code, summary
    ) VALUES (?, ?, ?, ?, ?, 'completed', ?, ?, ?)`)
      .run(input.idempotencyKey, input.commandType, input.targetEntityType, input.targetEntityId,
        JSON.stringify(input.actor), input.expectedState, input.resultCode, input.summary);
  }

  return { database, getActivationState, requireEnabled, changeActivation, beginAttempt,
    completeAttempt, failAttempt, listAttempts, getAuditByKey, insertAudit };
}

type ActivationRecord = { capability: BattleFieldCommandCapability; enabled: boolean; version: number;
  updatedBy: string; updatedAt: string };

type ActionRequestAttemptRecord = {
  id: number;
  actionRequestId: number;
  attemptNumber: number;
  commandType: string;
  status: "executing" | "completed" | "failed";
  resultCode: string | null;
  failureCode: string | null;
  failureMessage: string | null;
  startedAt: string;
  completedAt: string | null;
};

function replayAudit(row: any, commandType: string, targetEntityType: string, targetEntityId: number, payload: string) {
  if (row.commandType !== commandType || row.targetEntityType !== targetEntityType ||
      Number(row.targetEntityId) !== targetEntityId || row.expectedStateJson !== payload) {
    throw new BattleFieldCommandSafetyError(409, "IDEMPOTENCY_KEY_CONFLICT",
      "Idempotency key is already associated with a different command.");
  }
  return { audit: { id: row.id, resultCode: row.resultCode, summary: row.summary, createdAt: row.createdAt }, replayed: true };
}

function legacyActivationState(): Record<BattleFieldCommandCapability, ActivationRecord> {
  const row = (capability: BattleFieldCommandCapability, enabled: boolean): ActivationRecord =>
    ({ capability, enabled, version: 0, updatedBy: "legacy_phase51c", updatedAt: "" });
  return {
    reads: row("reads", true),
    stage_commands: row("stage_commands", true),
    mapping_resolution: row("mapping_resolution", false),
    compatibility_adapters: row("compatibility_adapters", false),
    external_executors: row("external_executors", false)
  };
}

function tableExists(database: Database.Database, table: string) {
  return Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table));
}

export function stableJson(value: unknown) {
  return JSON.stringify(sortValue(value));
}

function sortValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortValue);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value as Record<string, unknown>)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([key, item]) => [key, sortValue(item)]));
}

function safeMessage(value: unknown) {
  return String(value || "Command failed safely.").replace(/\[object Object\]/gi, "").slice(0, 500);
}

export type BattlefieldsCommandSafetyStore = ReturnType<typeof createBattlefieldsCommandSafetyStore>;
