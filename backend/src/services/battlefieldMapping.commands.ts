import type Database from "better-sqlite3";
import { createHash } from "node:crypto";
import { createBattlefieldsStore } from "../db/repositories/battlefields.store";
import { createBattlefieldsCommandSafetyStore, stableJson,
  BattleFieldCommandSafetyError } from "../db/repositories/battlefieldsCommandSafety.store";
import { normalizeBattleFieldActor, type BattleFieldActorInput } from "./battlefieldActor";

type MappingIssueStatus = "open" | "resolved" | "ignored" | "deferred";
type ExactIdentity = { leadId: number; companyId: number; opportunityId: number };

export type ResolveMappingIssueInput = {
  battlefieldId?: number;
  identity?: ExactIdentity;
  expectedStatus: MappingIssueStatus;
  expectedUpdatedAt: string;
  expectedCandidateSetHash: string;
  idempotencyKey: string;
  actor: BattleFieldActorInput;
  confirmation: { confirmed: true; method: "strong_local_confirmation" };
  reason?: string;
  reevaluateCandidates?: boolean;
};

export type MappingIssueDispositionInput = {
  expectedStatus: MappingIssueStatus;
  expectedUpdatedAt: string;
  idempotencyKey: string;
  actor: BattleFieldActorInput;
  reason: string;
};

export function createBattlefieldMappingCommands(database: Database.Database) {
  const store = createBattlefieldsStore(database);
  const safety = createBattlefieldsCommandSafetyStore(database);

  function resolve(issueId: number, input: ResolveMappingIssueInput) {
    safety.requireEnabled("mapping_resolution");
    const actor = normalizeBattleFieldActor(input.actor);
    if (input.confirmation?.confirmed !== true || input.confirmation.method !== "strong_local_confirmation") {
      throw new BattleFieldCommandSafetyError(422, "STRONG_CONFIRMATION_REQUIRED", "Strong local confirmation is required.");
    }
    if (Boolean(input.battlefieldId) === Boolean(input.identity)) {
      throw new BattleFieldCommandSafetyError(400, "MAPPING_TARGET_REQUIRED",
        "Provide either one BattleField identifier or one exact full identity.");
    }
    const issue = requireIssue(issueId);
    const targetDescriptor = input.battlefieldId ? { battlefieldId: input.battlefieldId } : { identity: input.identity };
    const payload = stableJson({ issueId, target: targetDescriptor, expectedStatus: input.expectedStatus,
      expectedUpdatedAt: input.expectedUpdatedAt, expectedCandidateSetHash: input.expectedCandidateSetHash,
      reason: input.reason || "", reevaluateCandidates: Boolean(input.reevaluateCandidates) });
    const replay = findActionRequestByKey(input.idempotencyKey);
    if (replay) return replayMappingResolution(replay, issueId, payload);

    validateIssueExpectation(issue, input);
    if (!["communication_event", "meeting", "sales_artifact", "lead"].includes(issue.entityType)) {
      throw new BattleFieldCommandSafetyError(422, "UNSUPPORTED_MAPPING_ENTITY",
        "This Mapping Issue entity type does not have approved resolution semantics.");
    }
    if (issue.entityType !== "lead") safety.requireEnabled("compatibility_adapters");

    const transaction = database.transaction(() => {
      const freshIssue = requireIssue(issueId);
      validateIssueExpectation(freshIssue, input);
      const battlefield = resolveTargetBattlefield(input);
      validateBattlefieldForEntity(freshIssue, battlefield, Boolean(input.reevaluateCandidates));
      validateStoredCandidates(freshIssue, battlefield, Boolean(input.reevaluateCandidates));

      const now = new Date().toISOString();
      const actionResult = database.prepare(`INSERT INTO action_requests (
        battlefield_id, action_category, request_type, target_entity_type, target_entity_id,
        confirmation_level, proposed_payload_json, approved_payload_json, suggestion_reason,
        status, created_by, confirmed_by, created_actor_json, confirmed_actor_json,
        command_source, expected_state_json, created_at, confirmed_at, executed_at, resolved_at,
        idempotency_key, metadata_json
      ) VALUES (?, 'mapping', 'mapping_resolution', 'battlefield_mapping_issue', ?,
        'strong', ?, ?, ?, 'executing', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(battlefield.id, issueId, payload, payload, input.reason || "Explicit Mapping Issue resolution",
          actor.id, actor.id, JSON.stringify(actor), JSON.stringify(actor), actor.commandSource,
          JSON.stringify({ status: input.expectedStatus, updatedAt: input.expectedUpdatedAt,
            candidateSetHash: input.expectedCandidateSetHash }), now, now, now, now,
          input.idempotencyKey, JSON.stringify({ resolutionPayload: payload }));
      const actionRequestId = Number(actionResult.lastInsertRowid);
      const attempt = safety.beginAttempt(actionRequestId, "mapping_resolution", actor,
        { issueStatus: input.expectedStatus, issueUpdatedAt: input.expectedUpdatedAt });

      insertTimelineEvent(freshIssue, battlefield, actionRequestId, "mapping_resolution_proposed",
        "Mapping resolution explicitly confirmed for execution.", actor, now);
      attachEntity(freshIssue, battlefield);
      const selectedResolution = { battlefieldId: battlefield.id, leadId: battlefield.leadId,
        companyId: battlefield.companyId, opportunityId: battlefield.opportunityId,
        reason: input.reason || "", resolvedBy: actor.id };
      const issueUpdate = database.prepare(`UPDATE battlefield_mapping_issues SET status='resolved',
        selected_resolution_json=?, resolved_by=?, resolved_at=?, audit_metadata_json=?,
        updated_at=? WHERE id=? AND status=? AND updated_at=?`)
        .run(JSON.stringify(selectedResolution), actor.id, now,
          JSON.stringify({ ...(freshIssue.auditMetadata || {}), resolutionCommandSource: actor.commandSource,
            resolutionCorrelationId: actor.correlationId || "" }), now, issueId,
          input.expectedStatus, input.expectedUpdatedAt);
      if (issueUpdate.changes !== 1) {
        throw new BattleFieldCommandSafetyError(409, "STALE_MAPPING_ISSUE", "Mapping Issue changed before resolution completed.");
      }
      const completionEventId = insertTimelineEvent(freshIssue, battlefield, actionRequestId,
        "mapping_resolution_completed", "Mapping Issue resolved to the selected BattleField.", actor, now);
      safety.completeAttempt(attempt?.id, "MAPPING_RESOLVED", { completionEventId });
      database.prepare(`UPDATE action_requests SET status='completed', metadata_json=? WHERE id=? AND status='executing'`)
        .run(JSON.stringify({ resolutionPayload: payload, completionEventId }), actionRequestId);
      return { actionRequestId, completionEventId, battlefield, issue: store.getMappingIssue(issueId) };
    });

    try {
      return { ...transaction(), replayed: false };
    } catch (error) {
      if (error instanceof BattleFieldCommandSafetyError) throw error;
      throw new BattleFieldCommandSafetyError(422, "MAPPING_RESOLUTION_FAILED", "Mapping resolution failed safely without partial mutation.");
    }
  }

  function ignore(issueId: number, input: MappingIssueDispositionInput) {
    return changeIssueStatus(issueId, "ignored", "mapping_issue_ignored", input);
  }

  function defer(issueId: number, input: MappingIssueDispositionInput) {
    return changeIssueStatus(issueId, "deferred", "mapping_issue_deferred", input);
  }

  function reopen(issueId: number, input: MappingIssueDispositionInput) {
    const issue = requireIssue(issueId);
    if (issue.status === "resolved") {
      throw new BattleFieldCommandSafetyError(409, "RESOLVED_MAPPING_REOPEN_CONFLICT",
        "A resolved Mapping Issue cannot be reopened without a separately confirmed remapping command.");
    }
    return changeIssueStatus(issueId, "open", "mapping_issue_reopened", input);
  }

  function changeIssueStatus(issueId: number, targetStatus: "ignored" | "deferred" | "open",
    eventType: string, input: MappingIssueDispositionInput) {
    safety.requireEnabled("mapping_resolution");
    const actor = normalizeBattleFieldActor(input.actor);
    const payload = stableJson({ issueId, expectedStatus: input.expectedStatus,
      expectedUpdatedAt: input.expectedUpdatedAt, targetStatus, reason: input.reason });
    const replay = safety.getAuditByKey(input.idempotencyKey);
    if (replay) {
      if (replay.commandType !== eventType || replay.targetEntityType !== "battlefield_mapping_issue" ||
          Number(replay.targetEntityId) !== issueId || replay.expectedStateJson !== payload) {
        throw new BattleFieldCommandSafetyError(409, "IDEMPOTENCY_KEY_CONFLICT",
          "Idempotency key is already associated with a different command.");
      }
      return { issue: store.getMappingIssue(issueId), auditId: replay.id, replayed: true };
    }
    const issue = requireIssue(issueId);
    validateIssueExpectation(issue, input);
    const allowed = targetStatus === "open" ? ["ignored", "deferred"] : targetStatus === "ignored" ? ["open", "deferred"] : ["open"];
    if (!allowed.includes(issue.status)) {
      throw new BattleFieldCommandSafetyError(409, "MAPPING_ISSUE_STATE_CONFLICT",
        `Mapping Issue cannot become ${targetStatus} from ${issue.status}.`);
    }
    const transaction = database.transaction(() => {
      const now = new Date().toISOString();
      const changed = database.prepare(`UPDATE battlefield_mapping_issues SET status=?, updated_at=?
        WHERE id=? AND status=? AND updated_at=?`).run(targetStatus, now, issueId,
          input.expectedStatus, input.expectedUpdatedAt);
      if (changed.changes !== 1) {
        throw new BattleFieldCommandSafetyError(409, "STALE_MAPPING_ISSUE", "Mapping Issue changed before the command completed.");
      }
      safety.insertAudit({ idempotencyKey: input.idempotencyKey, commandType: eventType,
        targetEntityType: "battlefield_mapping_issue", targetEntityId: issueId, actor,
        expectedState: payload, resultCode: targetStatus.toUpperCase(),
        summary: `Mapping Issue ${targetStatus}.` });
      const leadId = issueLeadId(issue);
      if (leadId) {
        database.prepare(`INSERT INTO communication_events (
          lead_id, company_id, battlefield_id, type, channel, direction, status,
          summary, source, metadata_json, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'internal', 'internal', 'recorded', ?, 'battlefield_mapping_command', ?, ?, ?)`)
          .run(leadId, issueCompanyId(issue), selectedBattlefieldId(issue), eventType,
            `Mapping Issue ${targetStatus}.`, JSON.stringify({ actorId: actor.id,
              commandSource: actor.commandSource, reason: input.reason }), now, now);
      }
      return store.getMappingIssue(issueId);
    });
    return { issue: transaction(), replayed: false };
  }

  function requireIssue(id: number): any {
    const issue = store.getMappingIssue(id) as any;
    if (!issue) throw new BattleFieldCommandSafetyError(404, "MAPPING_ISSUE_NOT_FOUND", "Mapping Issue not found.");
    return issue;
  }

  function validateIssueExpectation(issue: any, input: { expectedStatus: MappingIssueStatus;
    expectedUpdatedAt: string; expectedCandidateSetHash?: string }) {
    if (issue.status !== input.expectedStatus || issue.updatedAt !== input.expectedUpdatedAt) {
      throw new BattleFieldCommandSafetyError(409, "STALE_MAPPING_ISSUE", "Mapping Issue changed after it was reviewed.");
    }
    if (input.expectedCandidateSetHash && issue.candidateSetHash !== input.expectedCandidateSetHash) {
      throw new BattleFieldCommandSafetyError(409, "MAPPING_CANDIDATES_CHANGED", "Mapping candidates changed after review.");
    }
  }

  function resolveTargetBattlefield(input: ResolveMappingIssueInput): any {
    if (input.battlefieldId) {
      const battlefield = store.getById(input.battlefieldId);
      if (!battlefield) throw new BattleFieldCommandSafetyError(404, "BATTLEFIELD_NOT_FOUND", "Selected BattleField not found.");
      return battlefield;
    }
    safety.requireEnabled("compatibility_adapters");
    try {
      return store.createFromIdentity(input.identity!).battlefield;
    } catch (error: any) {
      const code = error?.code === "NOT_FOUND" ? "MAPPING_TARGET_NOT_FOUND" : "MAPPING_TARGET_RELATIONSHIP_INVALID";
      const status = error?.code === "NOT_FOUND" ? 404 : 422;
      throw new BattleFieldCommandSafetyError(status, code, error?.message || "Exact BattleField identity is invalid.");
    }
  }

  function validateStoredCandidates(issue: any, battlefield: any, reevaluate: boolean) {
    const matches = (issue.candidateIdentities || []).some((candidate: any) =>
      Number(candidate.leadId) === battlefield.leadId && Number(candidate.companyId) === battlefield.companyId &&
      Number(candidate.opportunityId) === battlefield.opportunityId);
    if (!matches && !reevaluate) {
      throw new BattleFieldCommandSafetyError(422, "MAPPING_TARGET_NOT_REVIEWED_CANDIDATE",
        "Selected BattleField is not one of the reviewed candidates; explicit re-evaluation is required.");
    }
  }

  function validateBattlefieldForEntity(issue: any, battlefield: any, reevaluate: boolean) {
    const row = entityScope(issue);
    if (!row) throw new BattleFieldCommandSafetyError(404, "MAPPING_ENTITY_NOT_FOUND", "Mapping target entity no longer exists.");
    if (row.currentBattlefieldId && Number(row.currentBattlefieldId) !== battlefield.id) {
      throw new BattleFieldCommandSafetyError(409, "ENTITY_ALREADY_MAPPED", "Entity is already mapped to a different BattleField.");
    }
    if (Number(row.leadId || 0) !== battlefield.leadId ||
        (row.companyId && Number(row.companyId) !== battlefield.companyId)) {
      throw new BattleFieldCommandSafetyError(422, "MAPPING_TARGET_SCOPE_MISMATCH",
        "Selected BattleField does not match the entity Lead and Company scope.");
    }
    if (reevaluate && !identityStillValid(battlefield)) {
      throw new BattleFieldCommandSafetyError(422, "MAPPING_TARGET_RELATIONSHIP_INVALID",
        "Selected BattleField identity is no longer supported by current relationships.");
    }
    const directCandidates = directBattlefieldCandidates(issue);
    if (directCandidates.length && !directCandidates.includes(battlefield.id)) {
      throw new BattleFieldCommandSafetyError(422, "MAPPING_TARGET_EVIDENCE_CONFLICT",
        "Selected BattleField conflicts with the entity's current direct attribution.");
    }
  }

  function entityScope(issue: any): any {
    if (issue.entityType === "lead") {
      return database.prepare("SELECT id AS leadId, primary_company_id AS companyId, NULL AS currentBattlefieldId FROM leads WHERE id=?")
        .get(issue.entityId);
    }
    const table = issue.entityType === "communication_event" ? "communication_events"
      : issue.entityType === "meeting" ? "meetings" : "sales_artifacts";
    return database.prepare(`SELECT lead_id AS leadId, company_id AS companyId,
      battlefield_id AS currentBattlefieldId FROM ${table} WHERE id=?`).get(issue.entityId);
  }

  function directBattlefieldCandidates(issue: any): number[] {
    if (issue.entityType === "meeting") {
      return (database.prepare(`SELECT DISTINCT ce.battlefield_id AS id FROM meeting_source_events mse
        JOIN communication_events ce ON ce.id=mse.communication_event_id
        WHERE mse.meeting_id=? AND ce.battlefield_id IS NOT NULL`).all(issue.entityId) as any[]).map((row) => Number(row.id));
    }
    if (issue.entityType === "sales_artifact") {
      const row = database.prepare(`SELECT ce.battlefield_id AS eventId, m.battlefield_id AS meetingId
        FROM sales_artifacts a LEFT JOIN communication_events ce ON ce.id=a.source_event_id
        LEFT JOIN meetings m ON m.id=a.meeting_id WHERE a.id=?`).get(issue.entityId) as any;
      return [...new Set([Number(row?.eventId || 0), Number(row?.meetingId || 0)].filter(Boolean))];
    }
    return [];
  }

  function identityStillValid(battlefield: any) {
    return Boolean(database.prepare(`SELECT 1 FROM battlefields b
      JOIN leads l ON l.id=b.lead_id JOIN companies c ON c.id=b.company_id
      JOIN opportunities o ON o.id=b.opportunity_id AND o.company_id=b.company_id
      JOIN opportunity_leads ol ON ol.opportunity_id=b.opportunity_id AND ol.lead_id=b.lead_id
      WHERE b.id=?`).get(battlefield.id));
  }

  function attachEntity(issue: any, battlefield: any) {
    if (issue.entityType === "lead") return;
    const table = issue.entityType === "communication_event" ? "communication_events"
      : issue.entityType === "meeting" ? "meetings" : "sales_artifacts";
    const current = entityScope(issue);
    if (Number(current?.currentBattlefieldId || 0) === battlefield.id) return;
    const changed = database.prepare(`UPDATE ${table} SET battlefield_id=? WHERE id=? AND battlefield_id IS NULL`)
      .run(battlefield.id, issue.entityId);
    if (changed.changes !== 1) {
      throw new BattleFieldCommandSafetyError(409, "ENTITY_MAPPING_CONFLICT", "Entity mapping changed before resolution completed.");
    }
  }

  function insertTimelineEvent(issue: any, battlefield: any, actionRequestId: number, type: string,
    summary: string, actor: ReturnType<typeof normalizeBattleFieldActor>, now: string) {
    const result = database.prepare(`INSERT INTO communication_events (
      lead_id, company_id, battlefield_id, action_request_id, type, channel, direction,
      status, summary, source, metadata_json, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, 'internal', 'internal', 'recorded', ?, 'battlefield_mapping_command', ?, ?, ?)`)
      .run(battlefield.leadId, battlefield.companyId, battlefield.id, actionRequestId, type, summary,
        JSON.stringify({ mappingIssueId: issue.id, entityType: issue.entityType,
          actorId: actor.id, commandSource: actor.commandSource, correlationId: actor.correlationId || "" }), now, now);
    return Number(result.lastInsertRowid);
  }

  function findActionRequestByKey(key: string) {
    return database.prepare("SELECT * FROM action_requests WHERE idempotency_key=?").get(key) as any;
  }

  function replayMappingResolution(row: any, issueId: number, payload: string) {
    if (row.request_type !== "mapping_resolution" || Number(row.target_entity_id) !== issueId ||
        String(row.proposed_payload_json) !== payload) {
      throw new BattleFieldCommandSafetyError(409, "IDEMPOTENCY_KEY_CONFLICT",
        "Idempotency key is already associated with a different Action Request.");
    }
    if (row.status !== "completed") {
      throw new BattleFieldCommandSafetyError(409, "ACTION_REQUEST_STATE_CONFLICT",
        "The replayed Mapping Resolution request is not complete.");
    }
    return { actionRequestId: row.id, battlefield: store.getById(row.battlefield_id),
      issue: store.getMappingIssue(issueId), replayed: true };
  }

  function issueLeadId(issue: any) {
    if (issue.entityType === "lead") return issue.entityId;
    if (issue.entityType === "battlefield_stage") return store.getById(issue.entityId)?.leadId || null;
    return Number(entityScope(issue)?.leadId || 0) || null;
  }

  function issueCompanyId(issue: any) {
    if (issue.entityType === "battlefield_stage") return store.getById(issue.entityId)?.companyId || null;
    return Number(entityScope(issue)?.companyId || 0) || null;
  }

  function selectedBattlefieldId(issue: any) {
    const value = Number(issue.selectedResolution?.battlefieldId || 0);
    return value || null;
  }

  return { resolve, ignore, defer, reopen, safety };
}

export function candidateSetHash(candidates: unknown[]) {
  return createHash("sha256").update(JSON.stringify(candidates)).digest("hex");
}
