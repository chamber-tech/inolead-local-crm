import type Database from "better-sqlite3";
import { createBattlefieldsStore } from "../db/repositories/battlefields.store";
import { createBattlefieldsReviewService } from "./battlefieldsReview.service";
import { deriveStageSuggestion } from "./battlefieldLifecycle.service";

export type WorkspaceTimelineCategory = "all" | "messages" | "outreach" | "reply" | "follow_up" | "meeting" | "artifact" | "stage" | "system" | "mapping_system";

export class BattleFieldWorkspaceError extends Error {
  constructor(public readonly status: 400 | 404 | 409, public readonly code: string, message: string) {
    super(message);
    this.name = "BattleFieldWorkspaceError";
  }
}

export function createBattleFieldWorkspaceService(database: Database.Database) {
  const store = createBattlefieldsStore(database);
  const review = createBattlefieldsReviewService(database);

  function requireIdentity(id: number) {
    const row = database.prepare(`SELECT b.id, b.lead_id AS leadId, b.company_id AS companyId,
      b.opportunity_id AS opportunityId, b.lifecycle_stage AS lifecycleStage, b.language, b.pinned,
      b.seed_review_required AS reviewRequired, b.created_at AS createdAt, b.updated_at AS updatedAt,
      l.id AS existingLeadId, l.name AS leadLabel, l.email AS leadEmail, l.phone AS leadPhone,
      l.linkedin_url AS leadLinkedinUrl, c.id AS existingCompanyId, c.name AS companyLabel,
      o.id AS existingOpportunityId, o.title AS opportunityLabel, o.company_id AS opportunityCompanyId,
      EXISTS(SELECT 1 FROM opportunity_leads ol WHERE ol.opportunity_id=b.opportunity_id
        AND ol.lead_id=b.lead_id) AS leadOpportunityLinked,
      (SELECT MAX(COALESCE(NULLIF(ce.sent_at,''),ce.created_at)) FROM communication_events ce
        WHERE ce.battlefield_id=b.id) AS lastActivityAt
      FROM battlefields b
      LEFT JOIN leads l ON l.id=b.lead_id LEFT JOIN companies c ON c.id=b.company_id
      LEFT JOIN opportunities o ON o.id=b.opportunity_id WHERE b.id=?`).get(id) as any;
    if (!row) throw new BattleFieldWorkspaceError(404, "BATTLEFIELD_NOT_FOUND", "BattleField not found.");
    if (!row.existingLeadId || !row.existingCompanyId || !row.existingOpportunityId ||
        Number(row.opportunityCompanyId || 0) !== Number(row.companyId) || !row.leadOpportunityLinked) {
      throw new BattleFieldWorkspaceError(409, "BATTLEFIELD_IDENTITY_INVALID",
        "BattleField identity is incomplete or no longer matches its stored Lead, Company, and Opportunity relationships.");
    }
    return { ...row, pinned: Boolean(row.pinned), reviewRequired: Boolean(row.reviewRequired) };
  }

  function getTimeline(id: number, input: { category?: WorkspaceTimelineCategory; limit?: number; offset?: number } = {}) {
    requireIdentity(id);
    const category = normalizeCategory(input.category);
    const limit = clamp(input.limit, 40, 1, 80);
    const offset = clamp(input.offset, 0, 0, 100000);
    const allRows = database.prepare(`SELECT ce.id, ce.action_request_id AS actionRequestId,
      ce.artifact_id AS artifactId, ce.type AS eventType, ce.channel, ce.direction, ce.status AS state,
      ce.subject, ce.body, ce.summary, ce.source, ce.sent_at AS sentAt, ce.created_at AS createdAt,
      COALESCE(NULLIF(ce.sent_at,''),ce.created_at) AS occurredAt
      FROM communication_events ce WHERE ce.battlefield_id=?
      ORDER BY COALESCE(NULLIF(ce.sent_at,''),ce.created_at) ASC, ce.id ASC`).all(id) as any[];
    const categorized = allRows.map((row) => ({ ...row, category: categoryFor(row.eventType, row.channel, row.direction) }));
    const filtered = category === "all" ? categorized : categorized.filter((row) =>
      category === "messages" ? ["outreach", "reply", "follow_up"].includes(row.category)
        : category === "system" || category === "mapping_system" ? ["stage", "mapping", "system"].includes(row.category)
          : row.category === category);
    const pageRows = filtered.slice(offset, offset + limit);
    const eventIds = pageRows.map((row) => Number(row.id));
    const meetingsByEvent = safeRead(() => relatedMeetings(eventIds), new Map<number, any>()).value;
    const artifactsByEvent = safeRead(() => relatedArtifacts(eventIds), new Map<number, any>()).value;
    const qualityByEvent = safeRead(() => latestQuality("communication_event", eventIds), new Map<number, string>()).value;
    const requests = new Map(safeRead(() => compactActionRequests(id), [] as any[]).value.map((item: any) => [item.id, item]));
    return {
      items: pageRows.map((row) => {
        const meeting = meetingsByEvent.get(Number(row.id));
        const artifact = artifactsByEvent.get(Number(row.id));
        const request: any = row.actionRequestId ? requests.get(Number(row.actionRequestId)) : null;
        return {
          id: Number(row.id), eventType: safeText(row.eventType), category: row.category,
          title: displayText(row.subject) || titleFor(row), summary: displayText(row.summary) || displayText(row.body) || titleFor(row),
          content: displayText(row.body), channel: safeText(row.channel), state: safeText(row.state),
          direction: safeText(row.direction), actorLabel: safeText(row.source) || "Recorded source",
          occurredAt: row.occurredAt, provenance: provenanceFor(row), qualityStatus: qualityByEvent.get(Number(row.id)) || "not_checked",
          relatedMeeting: meeting || undefined, relatedArtifact: artifact || undefined,
          actionRequest: request ? { id: request.id, status: request.status, type: request.requestType,
            target: request.target, latestAttemptStatus: request.latestAttemptStatus } : undefined,
          canInspect: true
        };
      }),
      page: { total: filtered.length, limit, offset, hasMore: offset + pageRows.length < filtered.length },
      category
    };
  }

  function getWorkspace(id: number, input: { limit?: number; offset?: number } = {}) {
    const identity = requireIdentity(id);
    const lifecycleLead = store.getLifecycleLead(id) || {};
    const suggestion = deriveStageSuggestion(id, identity.lifecycleStage, lifecycleLead, store.listLifecycleEvents(id));
    const mappingSection = safeRead(() => review.listMappingIssues({ limit: 100 }).items
      .filter((issue: any) => issue.status === "open" || issue.status === "deferred")
      .filter((issue: any) => issue.currentAssignment?.battlefieldId === id || issue.candidates.some((candidate: any) => candidate.battlefieldId === id)), [] as any[]);
    const actionsSection = safeRead(() => compactActionRequests(id), [] as any[]);
    const capabilitySection = safeRead(() => review.getActivationPresentation().map((item: any) => ({
      capability: item.capability, label: item.label, enabled: item.enabled, availability: item.availability
    })), [] as any[]);
    const meetingSection = safeRead(() => meetingContext(id), [] as any[]);
    const artifactSection = safeRead(() => artifactContext(id), [] as any[]);
    const mappingIssues = mappingSection.value;
    const actionRequests = actionsSection.value;
    const capabilities = capabilitySection.value;
    const meetings = meetingSection.value;
    const artifacts = artifactSection.value;
    const unresolved = actionRequests.filter((item: any) => ["proposed", "edited", "confirmed", "executing", "failed"].includes(item.status));
    const workItems = deterministicWorkItems(mappingIssues, unresolved, meetings, artifacts, suggestion, capabilities);
    return {
      battlefield: {
        id, lead: { id: identity.leadId, label: safeText(identity.leadLabel), available: true,
          email: safeText(identity.leadEmail), phone: safeText(identity.leadPhone), linkedinUrl: safeText(identity.leadLinkedinUrl) },
        company: { id: identity.companyId, label: safeText(identity.companyLabel), available: true },
        opportunity: { id: identity.opportunityId, label: safeText(identity.opportunityLabel), available: true },
        lifecycleStage: identity.lifecycleStage,
        stageSuggestion: suggestion ? { suggestedStage: suggestion.suggestedStage, reasonLabel: safeText(suggestion.reason),
          evidenceEventIds: suggestion.evidenceEventIds, reviewOnly: true as const } : undefined,
        language: safeText(identity.language) || "English", pinned: identity.pinned,
        reviewRequired: identity.reviewRequired, createdAt: identity.createdAt, updatedAt: identity.updatedAt,
        lastActivityAt: identity.lastActivityAt || null
      },
      health: {
        openMappingIssues: mappingIssues.filter((item: any) => item.status === "open").length,
        deferredMappingIssues: mappingIssues.filter((item: any) => item.status === "deferred").length,
        unresolvedActionRequests: unresolved.length,
        failedActionRequests: unresolved.filter((item: any) => item.status === "failed").length,
        controlledWritesAvailable: capabilities.some((item: any) => item.enabled && item.capability !== "reads")
      },
      timeline: getTimeline(id, input), meetings, artifacts,
      relatedBattlefields: store.listByCompany(identity.companyId).filter((item: any) => item.id !== id).slice(0, 12)
        .map((item: any) => ({ battlefieldId: item.id, leadLabel: safeText(item.leadName),
          opportunityLabel: safeText(item.opportunityTitle), lifecycleStage: safeText(item.lifecycleStage),
          lastActivityAt: item.lastActivityAt || null })),
      mappingIssues: mappingIssues.map((item: any) => ({ id: item.id, entityLabel: item.entityLabel,
        reasonLabel: item.reasonLabel, status: item.status, candidateCount: item.candidateCount })),
      actionRequests: unresolved.map((item: any) => ({ id: item.id, requestType: item.requestType, status: item.status,
        target: item.target, actorLabel: item.actorLabel, createdAt: item.createdAt, failureMessage: item.failureMessage,
        latestAttemptStatus: item.latestAttemptStatus })),
      capabilities, workItems,
      availability: { identity: "available", timeline: "available",
        meetings: meetingSection.available ? "available" : "unavailable",
        artifacts: artifactSection.available ? "available" : "unavailable",
        mapping: mappingSection.available ? "available" : "unavailable",
        actions: actionsSection.available ? "available" : "unavailable",
        capabilities: capabilitySection.available ? "available" : "unavailable" },
      loadedAt: new Date().toISOString()
    };
  }

  function getHistory(input: { search?: string; limit?: number; offset?: number } = {}) {
    const search = safeText(input.search).toLowerCase().slice(0, 120);
    const limit = clamp(input.limit, 50, 1, 80);
    const offset = clamp(input.offset, 0, 0, 100000);
    const where = search ? "WHERE LOWER(l.name) LIKE @search OR LOWER(c.name) LIKE @search OR LOWER(o.title) LIKE @search" : "";
    const params = search ? { search: `%${search}%` } : {};
    const total = Number((database.prepare(`SELECT COUNT(*) AS count FROM battlefields b
      JOIN leads l ON l.id=b.lead_id JOIN companies c ON c.id=b.company_id
      JOIN opportunities o ON o.id=b.opportunity_id ${where}`).get(params) as any).count || 0);
    const rows = database.prepare(`SELECT b.id AS battlefieldId, b.lead_id AS leadId, l.name AS leadLabel,
      b.company_id AS companyId, c.name AS companyLabel, b.opportunity_id AS opportunityId,
      o.title AS opportunityLabel, b.lifecycle_stage AS lifecycleStage, b.pinned,
      (SELECT MAX(COALESCE(NULLIF(ce.sent_at,''),ce.created_at)) FROM communication_events ce
        WHERE ce.battlefield_id=b.id) AS lastActivityAt,
      CASE
        WHEN EXISTS(SELECT 1 FROM action_requests ar WHERE ar.battlefield_id=b.id AND ar.status='failed') THEN 'failed_action'
        WHEN EXISTS(SELECT 1 FROM action_requests ar WHERE ar.battlefield_id=b.id
          AND ar.status IN ('proposed','edited','confirmed','executing')) THEN 'action_request'
        WHEN EXISTS(SELECT 1 FROM battlefield_mapping_issues bmi WHERE bmi.entity_type='battlefield_stage'
          AND bmi.entity_id=b.id AND bmi.status IN ('open','deferred')) THEN 'mapping_review'
        WHEN EXISTS(SELECT 1 FROM communication_events ce WHERE ce.battlefield_id=b.id
          AND ce.requires_response=1) THEN 'reply_required'
        WHEN b.seed_review_required=1 THEN 'stage_review'
        ELSE '' END AS needsActionReason
      FROM battlefields b JOIN leads l ON l.id=b.lead_id
      JOIN companies c ON c.id=b.company_id JOIN opportunities o ON o.id=b.opportunity_id
      ${where}
      ORDER BY b.pinned DESC,
        CASE WHEN lastActivityAt IS NULL THEN 1 ELSE 0 END ASC,
        lastActivityAt DESC, b.id DESC LIMIT ${limit} OFFSET ${offset}`).all(params) as any[];
    const reviewQueueCount = Number((database.prepare(`SELECT COUNT(*) AS count FROM battlefield_mapping_issues
      WHERE status IN ('open','deferred')`).get() as any).count || 0);
    return {
      items: rows.map((row) => ({ ...row, battlefieldId: Number(row.battlefieldId), leadId: Number(row.leadId),
        companyId: Number(row.companyId), opportunityId: Number(row.opportunityId), pinned: Boolean(row.pinned),
        needsAction: Boolean(row.needsActionReason), needsActionReason: safeText(row.needsActionReason) || undefined })),
      page: { total, limit, offset, hasMore: offset + rows.length < total }, reviewQueueCount
    };
  }

  function relatedMeetings(eventIds: number[]) {
    const result = new Map<number, any>();
    if (!eventIds.length || !tableExists(database, "meeting_source_events")) return result;
    const marks = eventIds.map(() => "?").join(",");
    const rows = database.prepare(`SELECT mse.communication_event_id AS eventId, m.id, m.title, m.status
      FROM meeting_source_events mse JOIN meetings m ON m.id=mse.meeting_id
      WHERE mse.communication_event_id IN (${marks}) ORDER BY mse.id ASC`).all(...eventIds) as any[];
    for (const row of rows) if (!result.has(Number(row.eventId))) result.set(Number(row.eventId),
      { id: Number(row.id), title: safeText(row.title), status: safeText(row.status) });
    return result;
  }

  function relatedArtifacts(eventIds: number[]) {
    const result = new Map<number, any>();
    if (!eventIds.length) return result;
    const marks = eventIds.map(() => "?").join(",");
    const rows = database.prepare(`SELECT COALESCE(a.source_event_id,ce.id) AS eventId, a.id, a.title,
      a.artifact_type AS artifactType, COALESCE(q.status,a.quality_status_cache,'not_checked') AS qualityStatus
      FROM sales_artifacts a LEFT JOIN communication_events ce ON ce.artifact_id=a.id
      LEFT JOIN content_quality_checks q ON q.id=a.latest_quality_check_id
      WHERE a.source_event_id IN (${marks}) OR ce.id IN (${marks}) ORDER BY a.updated_at DESC,a.id DESC`)
      .all(...eventIds, ...eventIds) as any[];
    for (const row of rows) if (!result.has(Number(row.eventId))) result.set(Number(row.eventId), artifactProjection(row));
    return result;
  }

  function latestQuality(entityType: string, ids: number[]) {
    const result = new Map<number, string>();
    if (!ids.length) return result;
    const marks = ids.map(() => "?").join(",");
    const rows = database.prepare(`SELECT entity_id AS entityId,status FROM content_quality_checks
      WHERE entity_type=? AND entity_id IN (${marks}) ORDER BY checked_at DESC,id DESC`).all(entityType, ...ids) as any[];
    for (const row of rows) if (!result.has(Number(row.entityId))) result.set(Number(row.entityId), safeQuality(row.status));
    return result;
  }

  function meetingContext(id: number) {
    const hasHeld = columnExists(database, "meetings", "held_at");
    const brief = tableExists(database, "meeting_brief_reviews")
      ? "CASE WHEN EXISTS(SELECT 1 FROM meeting_brief_reviews br WHERE br.meeting_id=m.id) THEN 'reviewed' ELSE 'not_recorded' END"
      : "'not_recorded'";
    const summary = tableExists(database, "meeting_summaries")
      ? "COALESCE((SELECT ms.status FROM meeting_summaries ms WHERE ms.meeting_id=m.id ORDER BY ms.created_at DESC,ms.id DESC LIMIT 1),'not_recorded')"
      : "'not_recorded'";
    const rows = database.prepare(`SELECT m.id,m.title,m.status,m.starts_at AS startsAt,
      ${hasHeld ? "m.held_at" : "''"} AS heldAt,
      ${brief} AS briefStatus, ${summary} AS summaryStatus,
      (SELECT mse.communication_event_id FROM meeting_source_events mse WHERE mse.meeting_id=m.id ORDER BY mse.id LIMIT 1) AS sourceEventId
      FROM meetings m WHERE m.battlefield_id=? ORDER BY m.starts_at DESC,m.id DESC LIMIT 20`).all(id) as any[];
    return rows.map((row) => ({ id: Number(row.id), title: safeText(row.title), status: safeText(row.status),
      startsAt: row.startsAt, heldAt: row.heldAt || null, sourceEventId: row.sourceEventId || null,
      briefStatus: safeText(row.briefStatus), summaryStatus: safeText(row.summaryStatus) }));
  }

  function compactActionRequests(id: number) {
    return (database.prepare(`SELECT ar.id,ar.request_type AS requestType,ar.status,
      ar.target_entity_type AS targetEntityType,ar.target_entity_id AS targetEntityId,
      COALESCE(NULLIF(ar.confirmed_by,''),NULLIF(ar.created_by,''),'local_user') AS actorLabel,
      ar.created_at AS createdAt,ar.failure_message AS failureMessage,
      COALESCE((SELECT attempt.status FROM action_request_attempts attempt WHERE attempt.action_request_id=ar.id
        ORDER BY attempt.attempt_number DESC,attempt.id DESC LIMIT 1),'not_started') AS latestAttemptStatus
      FROM action_requests ar WHERE ar.battlefield_id=? ORDER BY ar.created_at DESC,ar.id DESC LIMIT 100`).all(id) as any[])
      .map((row) => ({ id: Number(row.id), requestType: safeText(row.requestType), status: safeText(row.status),
        target: `${humanize(row.targetEntityType)} ${Number(row.targetEntityId)}`, actorLabel: safeText(row.actorLabel),
        createdAt: row.createdAt, failureMessage: safeText(row.failureMessage), latestAttemptStatus: safeText(row.latestAttemptStatus) }));
  }

  function artifactContext(id: number) {
    const rows = database.prepare(`SELECT a.id,a.title,a.artifact_type AS artifactType,a.status,
      a.updated_at AS updatedAt,a.source_event_id AS sourceEventId,v.version_number AS currentVersion,
      COALESCE(q.status,a.quality_status_cache,'not_checked') AS qualityStatus
      FROM sales_artifacts a LEFT JOIN artifact_versions v ON v.id=a.current_version_id
      LEFT JOIN content_quality_checks q ON q.id=a.latest_quality_check_id
      WHERE a.battlefield_id=? ORDER BY a.updated_at DESC,a.id DESC LIMIT 20`).all(id) as any[];
    return rows.map((row) => ({ id: Number(row.id), title: safeText(row.title), artifactType: safeText(row.artifactType),
      status: safeText(row.status), currentVersion: row.currentVersion ? Number(row.currentVersion) : null,
      qualityStatus: safeQuality(row.qualityStatus), updatedAt: row.updatedAt, sourceEventId: row.sourceEventId || null }));
  }

  return { getWorkspace, getTimeline, getHistory };
}

function deterministicWorkItems(mapping: any[], requests: any[], meetings: any[], artifacts: any[], suggestion: any, capabilities: any[]) {
  const items: any[] = [];
  for (const item of requests.filter((value) => value.status === "failed")) items.push({ kind: "failed_action", severity: 0, label: `Failed ${humanize(item.requestType)}`, detail: item.failureMessage || "Inspect the recorded attempt.", sourceId: item.id });
  for (const item of artifacts.filter((value) => value.qualityStatus === "blocked")) items.push({ kind: "blocked_quality", severity: 0, label: `Blocked quality: ${item.title}`, detail: "The authoritative Content Quality check is blocked.", sourceId: item.id });
  for (const item of mapping) items.push({ kind: "mapping", severity: item.status === "open" ? 1 : 2, label: item.reasonLabel, detail: item.entityLabel, sourceId: item.id });
  for (const item of requests.filter((value) => value.status !== "failed")) items.push({ kind: "action_request", severity: 2, label: humanize(item.requestType), detail: item.status, sourceId: item.id });
  if (suggestion) items.push({ kind: "stage_suggestion", severity: 3, label: `Review suggested Stage: ${suggestion.suggestedStage}`, detail: "Read-only; not applied.", sourceId: suggestion.evidenceEventIds[0] || 0 });
  for (const item of artifacts.filter((value) => value.qualityStatus === "warning")) items.push({ kind: "quality_warning", severity: 3, label: `Quality warning: ${item.title}`, detail: "Review the authoritative Content Quality result.", sourceId: item.id });
  if (!meetings.length && !artifacts.length && !mapping.length && !requests.length && !suggestion) items.push({ kind: "clear", severity: 9, label: "No stored unresolved work", detail: "No deterministic work item is currently available.", sourceId: 0 });
  if (capabilities.every((item) => item.capability === "reads" || !item.enabled)) items.push({ kind: "capability", severity: 8, label: "Controlled writes are disabled", detail: "Read access remains available.", sourceId: 0 });
  return items.sort((a, b) => a.severity - b.severity || a.kind.localeCompare(b.kind) || a.sourceId - b.sourceId);
}

function categoryFor(type: string, channel: string, direction: string) {
  const text = `${type} ${channel} ${direction}`.toLowerCase();
  if (/mapping/.test(text)) return "mapping";
  if (/stage|lifecycle/.test(text)) return "stage";
  if (/meeting|calendar/.test(text)) return "meeting";
  if (/artifact|proposal|presentation|handoff/.test(text)) return "artifact";
  if (/follow.?up|resend/.test(text)) return "follow_up";
  if (/reply|inbound|response/.test(text)) return "reply";
  if (/outreach|sent|draft|email|linkedin|whatsapp/.test(text)) return "outreach";
  return "system";
}

function normalizeCategory(value: unknown): WorkspaceTimelineCategory {
  const allowed = ["all", "messages", "outreach", "reply", "follow_up", "meeting", "artifact", "stage", "system", "mapping_system"];
  const category = String(value || "all");
  if (!allowed.includes(category)) throw new BattleFieldWorkspaceError(400, "INVALID_TIMELINE_CATEGORY", "Unsupported Timeline category.");
  return category as WorkspaceTimelineCategory;
}

function titleFor(row: any) { return `${humanize(row.eventType || "recorded_event")}${row.channel ? ` · ${humanize(row.channel)}` : ""}`; }
function provenanceFor(row: any) { return `${humanize(row.source || "recorded")} · Communication Event ${row.id}`; }
function artifactProjection(row: any) { return { id: Number(row.id), title: safeText(row.title), artifactType: safeText(row.artifactType), qualityStatus: safeQuality(row.qualityStatus) }; }
function safeQuality(value: unknown) { return ["passed", "warning", "blocked", "not_checked"].includes(String(value)) ? String(value) : "not_checked"; }
function safeText(value: unknown) { return String(value || "").replace(/\[object Object\]/gi, "").replace(/[\u0000-\u001F\u007F]/g, " ").trim(); }
function displayText(value: unknown) { const text = safeText(value); if (!text) return ""; if ((text.startsWith("{") && text.endsWith("}")) || (text.startsWith("[") && text.endsWith("]"))) { try { JSON.parse(text); return "Structured content is available in its source surface."; } catch { return text; } } return text; }
function humanize(value: unknown) { return safeText(value).replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function clamp(value: number | undefined, fallback: number, min: number, max: number) { const parsed = Number(value ?? fallback); return Number.isFinite(parsed) ? Math.min(Math.max(Math.trunc(parsed), min), max) : fallback; }
function tableExists(database: Database.Database, table: string) { return Boolean(database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)); }
function columnExists(database: Database.Database, table: string, column: string) { return (database.prepare(`PRAGMA table_info(${table})`).all() as any[]).some((item) => item.name === column); }
function safeRead<T>(reader: () => T, fallback: T): { value: T; available: boolean } { try { return { value: reader(), available: true }; } catch { return { value: fallback, available: false }; } }

export type BattleFieldWorkspaceService = ReturnType<typeof createBattleFieldWorkspaceService>;
