import type Database from "better-sqlite3";
import { createBattlefieldsStore } from "../db/repositories/battlefields.store";
import { createBattlefieldsCommandSafetyStore } from "../db/repositories/battlefieldsCommandSafety.store";
import { deriveStageSuggestion } from "./battlefieldLifecycle.service";

const mappingStatuses = ["open", "resolved", "ignored", "deferred"] as const;
const capabilityOrder = ["reads", "stage_commands", "mapping_resolution", "compatibility_adapters", "external_executors"] as const;

type MappingStatus = typeof mappingStatuses[number];
type ExactIdentity = { leadId: number; companyId: number; opportunityId: number };

export function createBattlefieldsReviewService(database: Database.Database) {
  const store = createBattlefieldsStore(database);
  const safety = createBattlefieldsCommandSafetyStore(database);

  function getSummary() {
    const battlefieldCounts = database.prepare(`SELECT COUNT(*) AS total,
      SUM(CASE WHEN pinned=1 THEN 1 ELSE 0 END) AS pinned,
      SUM(CASE WHEN seed_review_required=1 THEN 1 ELSE 0 END) AS reviewRequired
      FROM battlefields`).get() as any;
    const mappingCounts = database.prepare(`SELECT
      SUM(CASE WHEN status='open' THEN 1 ELSE 0 END) AS open,
      SUM(CASE WHEN status='deferred' THEN 1 ELSE 0 END) AS deferred,
      SUM(CASE WHEN status='ignored' THEN 1 ELSE 0 END) AS ignored,
      SUM(CASE WHEN status='resolved' THEN 1 ELSE 0 END) AS resolved,
      SUM(CASE WHEN entity_type='battlefield_stage' AND status IN ('open','deferred') THEN 1 ELSE 0 END) AS stageReview
      FROM battlefield_mapping_issues`).get() as any;
    const actionCounts = database.prepare(`SELECT
      SUM(CASE WHEN status='proposed' THEN 1 ELSE 0 END) AS proposed,
      SUM(CASE WHEN status='edited' THEN 1 ELSE 0 END) AS edited,
      SUM(CASE WHEN status='confirmed' OR status='executing' THEN 1 ELSE 0 END) AS confirmed,
      SUM(CASE WHEN status='failed' THEN 1 ELSE 0 END) AS failed,
      SUM(CASE WHEN status IN ('proposed','edited','confirmed','executing','failed') THEN 1 ELSE 0 END) AS unresolved
      FROM action_requests`).get() as any;
    const activation = safety.getActivationState();
    return {
      battlefields: numericRecord(battlefieldCounts, ["total", "pinned", "reviewRequired"]),
      mappingIssues: numericRecord(mappingCounts, ["open", "deferred", "ignored", "resolved", "stageReview"]),
      actionRequests: numericRecord(actionCounts, ["proposed", "edited", "confirmed", "failed", "unresolved"]),
      disabledCapabilities: capabilityOrder.filter((capability) => !activation[capability]?.enabled)
    };
  }

  function listBattlefields(filters: {
    stage?: string; pinned?: boolean; reviewRequired?: boolean; companyId?: number;
    leadId?: number; opportunityId?: number; activitySince?: string; search?: string;
    limit?: number; offset?: number;
  } = {}) {
    const clauses: string[] = [];
    const params: Record<string, string | number> = {};
    if (filters.stage) { clauses.push("b.lifecycle_stage=@stage"); params.stage = filters.stage; }
    if (filters.pinned !== undefined) { clauses.push("b.pinned=@pinned"); params.pinned = filters.pinned ? 1 : 0; }
    if (filters.reviewRequired !== undefined) { clauses.push("b.seed_review_required=@reviewRequired"); params.reviewRequired = filters.reviewRequired ? 1 : 0; }
    if (filters.companyId) { clauses.push("b.company_id=@companyId"); params.companyId = filters.companyId; }
    if (filters.leadId) { clauses.push("b.lead_id=@leadId"); params.leadId = filters.leadId; }
    if (filters.opportunityId) { clauses.push("b.opportunity_id=@opportunityId"); params.opportunityId = filters.opportunityId; }
    if (filters.activitySince) { clauses.push("COALESCE((SELECT MAX(created_at) FROM communication_events WHERE battlefield_id=b.id),b.updated_at)>=@activitySince"); params.activitySince = filters.activitySince; }
    if (filters.search) {
      clauses.push("(LOWER(l.name) LIKE @search OR LOWER(c.name) LIKE @search OR LOWER(o.title) LIKE @search)");
      params.search = `%${filters.search.toLowerCase()}%`;
    }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const limit = clamp(filters.limit, 50, 1, 100);
    const offset = clamp(filters.offset, 0, 0, 100000);
    const total = Number((database.prepare(`SELECT COUNT(*) AS count FROM battlefields b
      JOIN leads l ON l.id=b.lead_id JOIN companies c ON c.id=b.company_id
      JOIN opportunities o ON o.id=b.opportunity_id ${where}`).get(params) as any).count || 0);
    const rows = database.prepare(`SELECT b.id, b.lead_id AS leadId, l.name AS leadLabel,
      b.company_id AS companyId, c.name AS companyLabel, b.opportunity_id AS opportunityId,
      o.title AS opportunityLabel, b.lifecycle_stage AS lifecycleStage, b.language,
      b.pinned, b.seed_review_required AS reviewRequired,
      COALESCE((SELECT MAX(ce.created_at) FROM communication_events ce WHERE ce.battlefield_id=b.id),b.updated_at) AS lastActivityAt,
      (SELECT COUNT(*) FROM action_requests ar WHERE ar.battlefield_id=b.id
        AND ar.status IN ('proposed','edited','confirmed','executing','failed')) AS unresolvedActionRequestCount,
      b.created_at AS createdAt, b.updated_at AS updatedAt
      FROM battlefields b JOIN leads l ON l.id=b.lead_id
      JOIN companies c ON c.id=b.company_id JOIN opportunities o ON o.id=b.opportunity_id
      ${where} ORDER BY lastActivityAt DESC, b.id DESC LIMIT ${limit} OFFSET ${offset}`).all(params) as any[];
    const activeIssues = store.listMappingIssues().filter((issue: any) => issue.status === "open" || issue.status === "deferred");
    return {
      items: rows.map((row) => ({ ...row, pinned: Boolean(row.pinned), reviewRequired: Boolean(row.reviewRequired),
        openMappingIssueCount: activeIssues.filter((issue: any) => issueMatchesIdentity(issue, row)).length })),
      page: { total, limit, offset, hasMore: offset + rows.length < total }
    };
  }

  function listMappingIssues(filters: { status?: MappingStatus; entityType?: string; limit?: number; offset?: number } = {}) {
    const source = store.listMappingIssues(filters.status);
    const filtered = filters.entityType ? source.filter((item: any) => item.entityType === filters.entityType) : source;
    const limit = clamp(filters.limit, 50, 1, 100);
    const offset = clamp(filters.offset, 0, 0, 100000);
    return {
      items: filtered.slice(offset, offset + limit).map(projectMappingIssue),
      page: { total: filtered.length, limit, offset, hasMore: offset + limit < filtered.length }
    };
  }

  function getMappingIssue(id: number) {
    const issue = store.getMappingIssue(id) as any;
    return issue ? projectMappingIssue(issue) : null;
  }

  function projectMappingIssue(issue: any) {
    const candidates = (issue.candidateIdentities || []).map((identity: any) => projectCandidate(identity));
    const entity = entityPresentation(issue.entityType, issue.entityId);
    const assignment = currentAssignment(issue.entityType, issue.entityId);
    const invalid = candidates.filter((candidate: any) => !candidate.valid);
    const assignmentConflict = assignment && candidates.length > 0 && !candidates.some((candidate: any) => candidate.battlefieldId === assignment.battlefieldId);
    const supported = ["communication_event", "meeting", "sales_artifact", "lead"].includes(issue.entityType);
    const conflictReason = !entity.exists ? "The affected record is no longer available."
      : assignmentConflict ? "The record is assigned to a BattleField outside the reviewed candidate set."
        : candidates.length === 0 ? "No exact candidate is currently available."
          : invalid.length === candidates.length ? "Current Lead, Company, and Opportunity relationships do not support these candidates."
            : !supported ? "This issue type requires a dedicated review workflow and cannot use Mapping resolution."
              : undefined;
    return {
      id: issue.id,
      entityType: issue.entityType,
      entityId: issue.entityId,
      entityLabel: entity.label,
      reasonCode: issue.ambiguityReason,
      reasonLabel: mappingReasonLabel(issue.ambiguityReason),
      sourceContext: entity.context,
      status: issue.status,
      candidateCount: candidates.length,
      candidates,
      currentAssignment: assignment || undefined,
      createdAt: issue.createdAt,
      updatedAt: issue.updatedAt,
      expectedStatus: issue.status,
      expectedUpdatedAt: issue.updatedAt,
      candidateSetHash: issue.candidateSetHash,
      canResolve: issue.status !== "resolved" && supported && entity.exists && candidates.some((candidate: any) => candidate.valid) && !assignmentConflict,
      stale: !entity.exists || invalid.length > 0 || Boolean(assignmentConflict),
      conflictReason,
      relatedLinks: entity.links
    };
  }

  function projectCandidate(identity: any) {
    const candidate: ExactIdentity = {
      leadId: Number(identity.leadId || 0),
      companyId: Number(identity.companyId || 0),
      opportunityId: Number(identity.opportunityId || 0)
    };
    const labels = database.prepare(`SELECT l.name AS leadLabel, c.name AS companyLabel,
      o.title AS opportunityLabel, o.company_id AS opportunityCompanyId,
      EXISTS(SELECT 1 FROM opportunity_leads ol WHERE ol.lead_id=l.id AND ol.opportunity_id=o.id) AS linked
      FROM leads l LEFT JOIN companies c ON c.id=? LEFT JOIN opportunities o ON o.id=? WHERE l.id=?`)
      .get(candidate.companyId, candidate.opportunityId, candidate.leadId) as any;
    const battlefield = store.getByIdentity(candidate.leadId, candidate.companyId, candidate.opportunityId) as any;
    const valid = Boolean(labels?.leadLabel && labels?.companyLabel && labels?.opportunityLabel &&
      Number(labels.opportunityCompanyId || 0) === candidate.companyId && labels.linked);
    const invalidReason = valid ? undefined : !labels?.leadLabel ? "Lead is unavailable."
      : !labels?.companyLabel ? "Company is unavailable."
        : !labels?.opportunityLabel ? "Opportunity is unavailable."
          : Number(labels.opportunityCompanyId || 0) !== candidate.companyId ? "Opportunity no longer belongs to this Company."
            : "Lead is no longer linked to this Opportunity.";
    return {
      battlefieldId: battlefield?.id || null,
      ...candidate,
      leadLabel: labels?.leadLabel || `Lead ${candidate.leadId}`,
      companyLabel: labels?.companyLabel || `Company ${candidate.companyId}`,
      opportunityLabel: labels?.opportunityLabel || `Opportunity ${candidate.opportunityId}`,
      valid,
      invalidReason
    };
  }

  function getBattlefieldDetail(id: number) {
    const battlefield = store.getById(id) as any;
    if (!battlefield) return null;
    const context = store.getContext(id) as any;
    const lifecycleLead = store.getLifecycleLead(id) || {};
    const suggestion = deriveStageSuggestion(battlefield.id, battlefield.lifecycleStage,
      lifecycleLead, store.listLifecycleEvents(id));
    const issues = store.listMappingIssues().filter((issue: any) => issueMatchesIdentity(issue, battlefield)).map(projectMappingIssue);
    const requests = listActionRequests({ battlefieldId: id, limit: 100 }).items;
    return {
      battlefield,
      lead: context?.lead || null,
      company: context?.company || null,
      opportunity: context?.opportunity || null,
      stageSuggestion: suggestion,
      timeline: store.getTimeline(id).slice(0, 30),
      mappingIssues: issues,
      actionRequests: requests,
      relatedBattlefields: context?.relatedBattlefields || []
    };
  }

  function getActivationPresentation() {
    const states = safety.getActivationState();
    return capabilityOrder.map((capability) => {
      const state = states[capability];
      const row = database.prepare(`SELECT actor_json AS actorJson, expected_state_json AS expectedStateJson,
        summary, created_at AS changedAt FROM battlefield_command_audit
        WHERE command_type='activation_change' AND target_entity_type=? ORDER BY id DESC LIMIT 1`).get(capability) as any;
      const expected = parseObject(row?.expectedStateJson);
      return {
        capability,
        label: capabilityLabel(capability),
        explanation: capabilityExplanation(capability),
        enabled: Boolean(state?.enabled),
        version: Number(state?.version || 0),
        editable: capability !== "reads" && capability !== "external_executors",
        availability: capability === "external_executors" ? "hard_disabled" : capability === "reads" ? "required" : "local_controlled",
        updatedAt: state?.updatedAt || "",
        actor: actorPresentation(parseObject(row?.actorJson), state?.updatedBy || ""),
        reason: safeText(expected.reason || row?.summary || "No operator change recorded.")
      };
    });
  }

  function listActionRequests(filters: { battlefieldId?: number; status?: string; limit?: number; offset?: number } = {}) {
    const clauses: string[] = [];
    const params: Record<string, string | number> = {};
    if (filters.battlefieldId) { clauses.push("ar.battlefield_id=@battlefieldId"); params.battlefieldId = filters.battlefieldId; }
    if (filters.status) { clauses.push("ar.status=@status"); params.status = filters.status; }
    const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
    const limit = clamp(filters.limit, 50, 1, 100);
    const offset = clamp(filters.offset, 0, 0, 100000);
    const total = Number((database.prepare(`SELECT COUNT(*) AS count FROM action_requests ar ${where}`).get(params) as any).count || 0);
    const rows = database.prepare(`SELECT ar.*, l.name AS leadLabel, c.name AS companyLabel, o.title AS opportunityLabel
      FROM action_requests ar JOIN battlefields b ON b.id=ar.battlefield_id
      JOIN leads l ON l.id=b.lead_id JOIN companies c ON c.id=b.company_id
      JOIN opportunities o ON o.id=b.opportunity_id ${where}
      ORDER BY ar.created_at DESC, ar.id DESC LIMIT ${limit} OFFSET ${offset}`).all(params) as any[];
    return { items: rows.map(projectActionRequest), page: { total, limit, offset, hasMore: offset + rows.length < total } };
  }

  function projectActionRequest(row: any) {
    const proposed = parseObject(row.proposed_payload_json);
    const actor = parseObject(row.confirmed_actor_json);
    const createdActor = parseObject(row.created_actor_json);
    const attempts = listAttempts(row.id);
    return {
      id: row.id,
      battlefieldId: row.battlefield_id,
      battlefieldLabel: `${row.leadLabel} • ${row.companyLabel} • ${row.opportunityLabel}`,
      requestType: row.request_type,
      category: row.action_category,
      target: `${humanize(row.target_entity_type)} ${row.target_entity_id}`,
      confirmationLevel: row.confirmation_level,
      status: row.status,
      payloadSummary: actionPayloadSummary(row.request_type, proposed),
      reason: safeText(row.suggestion_reason || "No reason recorded."),
      actor: actorPresentation(Object.keys(actor).length ? actor : createdActor, row.confirmed_by || row.created_by),
      createdAt: row.created_at,
      confirmedAt: row.confirmed_at || null,
      completedAt: row.resolved_at || row.executed_at || null,
      failureCode: safeText(row.failure_code || ""),
      failureMessage: safeText(row.failure_message || ""),
      expiresAt: row.expires_at || null,
      canRetry: row.status === "failed" && row.confirmation_level !== "external_mutation",
      attempts
    };
  }

  function listAttempts(actionRequestId: number) {
    const rows = database.prepare(`SELECT attempt_number AS attemptNumber, command_type AS commandType,
      actor_json AS actorJson, status, result_code AS resultCode, failure_code AS failureCode,
      failure_message AS failureMessage, started_at AS startedAt, completed_at AS completedAt
      FROM action_request_attempts WHERE action_request_id=? ORDER BY attempt_number`).all(actionRequestId) as any[];
    return rows.map((row) => ({
      attemptNumber: row.attemptNumber,
      commandType: row.commandType,
      status: row.status,
      actor: actorPresentation(parseObject(row.actorJson), "local_user"),
      startedAt: row.startedAt,
      completedAt: row.completedAt || null,
      resultCode: safeText(row.resultCode || ""),
      failureCode: safeText(row.failureCode || ""),
      failureMessage: safeText(row.failureMessage || ""),
      retryPossible: row.status === "failed"
    }));
  }

  function listRecentAudit(limit = 30) {
    return (database.prepare(`SELECT id, command_type AS commandType, target_entity_type AS targetEntityType,
      target_entity_id AS targetEntityId, actor_json AS actorJson, status, result_code AS resultCode,
      summary, created_at AS createdAt FROM battlefield_command_audit
      ORDER BY created_at DESC, id DESC LIMIT ?`).all(clamp(limit, 30, 1, 100)) as any[]).map((row) => ({
        id: row.id,
        commandType: row.commandType,
        target: `${humanize(row.targetEntityType)} ${row.targetEntityId || ""}`.trim(),
        status: row.status,
        resultCode: safeText(row.resultCode),
        summary: safeText(row.summary),
        actor: actorPresentation(parseObject(row.actorJson), "local_user"),
        createdAt: row.createdAt
      }));
  }

  function entityPresentation(entityType: string, entityId: number) {
    if (entityType === "lead") {
      const row = database.prepare("SELECT id, name FROM leads WHERE id=?").get(entityId) as any;
      return { exists: Boolean(row), label: row?.name || `Unavailable Lead ${entityId}`,
        context: "Lead identity requires an exact Opportunity review.", links: row ? [{ kind: "lead", id: row.id, label: "Open Lead", available: true }] : [] };
    }
    if (entityType === "communication_event") {
      const row = database.prepare("SELECT id, type, subject, summary, lead_id AS leadId FROM communication_events WHERE id=?").get(entityId) as any;
      return { exists: Boolean(row), label: row ? safeText(row.subject || row.summary || humanize(row.type)) : `Unavailable Event ${entityId}`,
        context: "Communication event awaiting exact BattleField attribution.", links: row ? [{ kind: "conversation", id: row.leadId, label: "Open Conversation", available: true }] : [] };
    }
    if (entityType === "meeting") {
      const row = database.prepare("SELECT id, title, lead_id AS leadId FROM meetings WHERE id=?").get(entityId) as any;
      return { exists: Boolean(row), label: row?.title || `Unavailable Meeting ${entityId}`,
        context: "Meeting scope is reviewed while meeting_source_events remains attribution authority.", links: row ? [{ kind: "meeting", id: row.id, label: "Open Meetings", available: true }] : [] };
    }
    if (entityType === "sales_artifact") {
      const row = database.prepare("SELECT id, title FROM sales_artifacts WHERE id=?").get(entityId) as any;
      return { exists: Boolean(row), label: row?.title || `Unavailable Artifact ${entityId}`,
        context: "Artifact scope is reviewed without changing Artifact or Version authority.", links: row ? [{ kind: "artifact", id: row.id, label: "Open Proposals", available: true }] : [] };
    }
    if (entityType === "battlefield_stage") {
      const row = store.getById(entityId) as any;
      return { exists: Boolean(row), label: row ? `${row.leadName} • ${row.opportunityTitle}` : `Unavailable BattleField ${entityId}`,
        context: "Initial lifecycle seed requires review. Stage suggestions remain read-only.", links: row ? [{ kind: "battlefield", id: row.id, label: "Open BattleField", available: true }] : [] };
    }
    return { exists: false, label: `Unsupported ${humanize(entityType)} ${entityId}`,
      context: "No approved presentation adapter exists for this issue type.", links: [] };
  }

  function currentAssignment(entityType: string, entityId: number) {
    let battlefieldId = 0;
    if (entityType === "battlefield_stage") battlefieldId = entityId;
    else if (["communication_event", "meeting", "sales_artifact"].includes(entityType)) {
      const table = entityType === "communication_event" ? "communication_events" : entityType === "meeting" ? "meetings" : "sales_artifacts";
      const row = database.prepare(`SELECT battlefield_id AS battlefieldId FROM ${table} WHERE id=?`).get(entityId) as any;
      battlefieldId = Number(row?.battlefieldId || 0);
    }
    const battlefield = battlefieldId ? store.getById(battlefieldId) as any : null;
    return battlefield ? { battlefieldId, label: `${battlefield.leadName} • ${battlefield.companyName} • ${battlefield.opportunityTitle}` } : null;
  }

  return { getSummary, listBattlefields, listMappingIssues, getMappingIssue, getBattlefieldDetail,
    getActivationPresentation, listActionRequests, listRecentAudit };
}

function issueMatchesIdentity(issue: any, battlefield: any) {
  if (issue.entityType === "battlefield_stage" && issue.entityId === battlefield.id) return true;
  if (Number(issue.selectedResolution?.battlefieldId || 0) === battlefield.id) return true;
  return (issue.candidateIdentities || []).some((candidate: any) =>
    Number(candidate.leadId) === battlefield.leadId && Number(candidate.companyId) === battlefield.companyId &&
    Number(candidate.opportunityId) === battlefield.opportunityId);
}

function mappingReasonLabel(value: string) {
  const labels: Record<string, string> = {
    no_unambiguous_opportunity: "No unambiguous Opportunity",
    multiple_valid_opportunities: "Multiple valid Opportunities",
    no_valid_battlefield_candidate: "No valid BattleField candidate",
    multiple_battlefield_candidates: "Multiple BattleField candidates",
    initial_stage_requires_review: "Initial lifecycle Stage needs review"
  };
  return labels[value] || humanize(value);
}

function actionPayloadSummary(type: string, payload: Record<string, any>) {
  if (type === "stage_change") return `Stage: ${safeText(payload.currentStage || "Current")} → ${safeText(payload.stage || "Proposed")}`;
  if (type === "mapping_resolution") return "Assign the reviewed record to one exact BattleField.";
  return `${humanize(type)} request`;
}

function capabilityLabel(value: string) {
  return humanize(value).replace("Ai", "AI");
}

function capabilityExplanation(value: string) {
  const values: Record<string, string> = {
    reads: "Read-only BattleField and review projections. Always available.",
    stage_commands: "Confirmed local BattleField lifecycle commands.",
    mapping_resolution: "Explicit Mapping Issue resolve, ignore, defer, and reopen commands.",
    compatibility_adapters: "Allowlisted local assignment adapters for existing records.",
    external_executors: "External service mutations are unavailable in this phase."
  };
  return values[value] || "Controlled local capability.";
}

function actorPresentation(actor: Record<string, any>, fallback: string) {
  return {
    id: safeText(actor.id || fallback || "local_user"),
    label: safeText(actor.label || actor.id || fallback || "Local user"),
    source: safeText(actor.commandSource || actor.sourceSurface || "local")
  };
}

function parseObject(value: unknown): Record<string, any> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, any>;
  try {
    const parsed = JSON.parse(String(value || "{}"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}

function numericRecord(row: Record<string, unknown>, keys: string[]) {
  return Object.fromEntries(keys.map((key) => [key, Number(row?.[key] || 0)]));
}

function safeText(value: unknown) {
  return String(value || "").replace(/\[object Object\]/gi, "").replace(/[\u0000-\u001F\u007F]/g, " ").trim();
}

function humanize(value: string) {
  return String(value || "").replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function clamp(value: number | undefined, fallback: number, min: number, max: number) {
  const parsed = Number(value ?? fallback);
  return Number.isFinite(parsed) ? Math.min(Math.max(Math.trunc(parsed), min), max) : fallback;
}

export type BattlefieldsReviewService = ReturnType<typeof createBattlefieldsReviewService>;
