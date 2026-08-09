import type Database from "better-sqlite3";

export type TodayCategory =
  | "reply"
  | "follow_up"
  | "meeting_prep"
  | "artifact_review"
  | "content_blocked"
  | "failed_action"
  | "mapping_review"
  | "data_quality"
  | "upcoming_commitment";

export type TodayDestination =
  | { kind: "battlefield"; battlefieldId: number; focus?: { kind: "event" | "meeting" | "artifact" | "action_request"; id: number } }
  | { kind: "review_center"; reviewKind: "mapping" | "audit"; reviewId: number };

export type TodayItem = {
  id: string;
  category: TodayCategory;
  title: string;
  subject: string;
  reason: string;
  nextAction: string;
  urgency: "critical" | "overdue" | "today" | "review" | "upcoming";
  dueAt: string | null;
  occurredAt: string | null;
  source: { kind: string; id: number; label: string };
  battlefield: { id: number; lead: string; company: string; opportunity: string; lifecycleStage: string } | null;
  destination: TodayDestination;
};

export type TodayPresentation = {
  generatedAt: string;
  mode: "deterministic_read_only";
  sections: { needsAttention: TodayItem[]; upcoming: TodayItem[]; review: TodayItem[] };
  counts: { needsAttention: number; upcoming: number; review: number; total: number };
  availability: Record<string, "available" | "unavailable">;
  warnings: string[];
  policy: { followUpAfterDays: 3; upcomingWindowDays: 14; stalledBattlefields: "deferred" };
};

type Row = Record<string, unknown>;
type SectionKey = "needsAttention" | "upcoming" | "review";

const MAX_PER_SOURCE = 40;
const MAX_PER_SECTION = 60;

export function createTodayService(database: Database.Database) {
  function getToday(at = new Date()): TodayPresentation {
    const now = validDate(at);
    const nowIso = now.toISOString();
    const today = nowIso.slice(0, 10);
    const tomorrow = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10);
    const prepEnd = `${tomorrow}T23:59:59.999Z`;
    const followUpCutoff = new Date(now.getTime() - 3 * 86_400_000).toISOString();
    const upcomingEnd = new Date(now.getTime() + 14 * 86_400_000).toISOString();
    const sections: Record<SectionKey, TodayItem[]> = { needsAttention: [], upcoming: [], review: [] };
    const availability: Record<string, "available" | "unavailable"> = {};
    const warnings: string[] = [];

    collect("replies", "needsAttention", () => replyRows(), replyItem);
    collect("followUps", "needsAttention", () => followUpRows(followUpCutoff), (row) => followUpItem(row, nowIso));
    collect("meetingPreparation", "needsAttention", () => meetingPrepRows(today, prepEnd), (row) => meetingPrepItem(row, nowIso));
    collect("blockedContent", "needsAttention", blockedContentRows, blockedContentItem);
    collect("failedActions", "needsAttention", failedActionRows, failedActionItem);
    collect("artifactReview", "needsAttention", artifactReviewRows, artifactReviewItem);
    collect("mappingReview", "review", mappingRows, mappingItem);
    collect("dataQuality", "review", auditRows, auditItem);
    collect("upcomingCommitments", "upcoming", () => upcomingRows(tomorrow, upcomingEnd), upcomingItem);

    for (const section of Object.values(sections)) section.sort(compareItems);
    const bounded = {
      needsAttention: sections.needsAttention.slice(0, MAX_PER_SECTION),
      upcoming: sections.upcoming.slice(0, MAX_PER_SECTION),
      review: sections.review.slice(0, MAX_PER_SECTION)
    };
    return {
      generatedAt: nowIso,
      mode: "deterministic_read_only",
      sections: bounded,
      counts: {
        needsAttention: bounded.needsAttention.length,
        upcoming: bounded.upcoming.length,
        review: bounded.review.length,
        total: bounded.needsAttention.length + bounded.upcoming.length + bounded.review.length
      },
      availability,
      warnings,
      policy: { followUpAfterDays: 3, upcomingWindowDays: 14, stalledBattlefields: "deferred" }
    };

    function collect(key: string, section: SectionKey, read: () => Row[], project: (row: Row) => TodayItem) {
      try {
        sections[section].push(...read().map(project));
        availability[key] = "available";
      } catch {
        availability[key] = "unavailable";
        warnings.push(`${key} is temporarily unavailable. No item was inferred or substituted.`);
      }
    }

    function replyRows() {
      return rows(`SELECT ${identity("b")}, ce.id AS sourceId, ce.summary, ce.next_action AS nextAction,
        ce.created_at AS occurredAt
        FROM communication_events ce JOIN battlefields b ON b.id=ce.battlefield_id
        ${identityJoins("b")}
        WHERE ce.direction='inbound' AND ce.requires_response=1
          AND ce.status NOT IN ('resolved','removed','replaced')
        ORDER BY ce.created_at ASC, ce.id ASC LIMIT ?`, MAX_PER_SOURCE);
    }

    function followUpRows(cutoff: string) {
      return rows(`SELECT ${identity("b")}, ce.id AS sourceId, ce.channel, ce.sent_at AS sentAt,
        ce.created_at AS occurredAt, datetime(COALESCE(NULLIF(ce.sent_at,''),ce.created_at), '+3 days') AS dueAt
        FROM communication_events ce JOIN battlefields b ON b.id=ce.battlefield_id
        ${identityJoins("b")}
        WHERE ce.direction='outbound' AND ce.status IN ('sent','copied','completed')
          AND COALESCE(NULLIF(ce.sent_at,''),ce.created_at)<=?
          AND ce.id=(SELECT latest.id FROM communication_events latest
            WHERE latest.battlefield_id=ce.battlefield_id AND latest.direction='outbound'
              AND latest.status IN ('sent','copied','completed')
            ORDER BY COALESCE(NULLIF(latest.sent_at,''),latest.created_at) DESC,latest.id DESC LIMIT 1)
          AND NOT EXISTS (SELECT 1 FROM communication_events reply
            WHERE reply.battlefield_id=ce.battlefield_id AND reply.direction='inbound'
              AND reply.status NOT IN ('removed','replaced')
              AND COALESCE(NULLIF(reply.sent_at,''),reply.created_at)>
                  COALESCE(NULLIF(ce.sent_at,''),ce.created_at))
        ORDER BY dueAt ASC, ce.id ASC LIMIT ?`, cutoff, MAX_PER_SOURCE);
    }

    function meetingPrepRows(start: string, end: string) {
      return rows(`SELECT ${identity("b")}, m.id AS sourceId, m.title, m.starts_at AS dueAt,
        m.created_at AS occurredAt, b.meeting_readiness AS readiness
        FROM meetings m JOIN battlefields b ON b.id=m.battlefield_id ${identityJoins("b")}
        WHERE m.status='scheduled' AND substr(m.starts_at,1,10)>=? AND m.starts_at<=?
          AND b.meeting_readiness!='ready'
        ORDER BY m.starts_at ASC,m.id ASC LIMIT ?`, start, end, MAX_PER_SOURCE);
    }

    function blockedContentRows() {
      return rows(`SELECT ${identity("b")}, a.id AS sourceId, a.title, a.updated_at AS occurredAt,
        COALESCE(q.status,a.quality_status_cache,'not_checked') AS qualityStatus
        FROM sales_artifacts a JOIN battlefields b ON b.id=a.battlefield_id ${identityJoins("b")}
        LEFT JOIN content_quality_checks q ON q.id=a.latest_quality_check_id
        WHERE COALESCE(q.status,a.quality_status_cache,'not_checked')='blocked'
        ORDER BY a.updated_at ASC,a.id ASC LIMIT ?`, MAX_PER_SOURCE);
    }

    function failedActionRows() {
      return rows(`SELECT ${identity("b")}, ar.id AS sourceId, ar.request_type AS requestType,
        ar.failure_message AS failureMessage, ar.created_at AS occurredAt
        FROM action_requests ar JOIN battlefields b ON b.id=ar.battlefield_id ${identityJoins("b")}
        WHERE ar.status='failed' ORDER BY ar.created_at ASC,ar.id ASC LIMIT ?`, MAX_PER_SOURCE);
    }

    function artifactReviewRows() {
      return rows(`SELECT ${identity("b")}, a.id AS sourceId, a.title, a.artifact_type AS artifactType,
        a.status, a.updated_at AS occurredAt
        FROM sales_artifacts a JOIN battlefields b ON b.id=a.battlefield_id ${identityJoins("b")}
        LEFT JOIN content_quality_checks q ON q.id=a.latest_quality_check_id
        WHERE a.status NOT IN ('reviewed','archived','rejected')
          AND COALESCE(q.status,a.quality_status_cache,'not_checked')!='blocked'
        ORDER BY a.updated_at ASC,a.id ASC LIMIT ?`, MAX_PER_SOURCE);
    }

    function mappingRows() {
      return rows(`SELECT id AS sourceId,entity_type AS entityType,entity_id AS entityId,
        ambiguity_reason AS reason,created_at AS occurredAt
        FROM battlefield_mapping_issues WHERE status IN ('open','deferred')
        ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END,created_at ASC,id ASC LIMIT ?`, MAX_PER_SOURCE);
    }

    function auditRows() {
      return rows(`SELECT id AS sourceId,entity_type AS entityType,entity_id AS entityId,
        entity_name AS entityName,issue_type AS issueType,severity,reason,updated_at AS occurredAt
        FROM intelligence_audit_items WHERE status='open'
        ORDER BY CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
          updated_at ASC,id ASC LIMIT ?`, MAX_PER_SOURCE);
    }

    function upcomingRows(start: string, end: string) {
      return rows(`SELECT ${identity("b")}, m.id AS sourceId,m.title,m.starts_at AS dueAt,m.created_at AS occurredAt
        FROM meetings m JOIN battlefields b ON b.id=m.battlefield_id ${identityJoins("b")}
        WHERE m.status='scheduled' AND substr(m.starts_at,1,10)>? AND m.starts_at<=?
        ORDER BY m.starts_at ASC,m.id ASC LIMIT ?`, start, end, MAX_PER_SOURCE);
    }
  }

  function rows(sql: string, ...params: unknown[]) {
    return database.prepare(sql).all(...params) as Row[];
  }

  return { getToday };
}

function identity(alias: string) {
  return `${alias}.id AS battlefieldId,${alias}.lifecycle_stage AS lifecycleStage,
    l.name AS leadLabel,c.name AS companyLabel,o.title AS opportunityLabel`;
}

function identityJoins(alias: string) {
  return `JOIN leads l ON l.id=${alias}.lead_id JOIN companies c ON c.id=${alias}.company_id
    JOIN opportunities o ON o.id=${alias}.opportunity_id`;
}

function battlefield(row: Row) {
  return { id: num(row.battlefieldId), lead: text(row.leadLabel), company: text(row.companyLabel),
    opportunity: text(row.opportunityLabel), lifecycleStage: text(row.lifecycleStage) };
}

function base(row: Row, input: Omit<TodayItem, "source" | "battlefield" | "destination"> & {
  sourceKind: string; sourceLabel: string; focus: Extract<TodayDestination, { kind: "battlefield" }>["focus"];
}): TodayItem {
  const { sourceKind, sourceLabel, focus, ...item } = input;
  const sourceId = num(row.sourceId);
  const bf = battlefield(row);
  return { ...item, source: { kind: sourceKind, id: sourceId, label: sourceLabel }, battlefield: bf,
    destination: { kind: "battlefield", battlefieldId: bf.id, focus } };
}

function replyItem(row: Row): TodayItem {
  return base(row, { id: `reply:${num(row.sourceId)}`, category: "reply", title: "Reply needs attention",
    subject: battlefield(row).lead, reason: text(row.summary) || "An inbound reply is still marked as requiring a response.",
    nextAction: text(row.nextAction) || "Review the reply and prepare a response.", urgency: "critical", dueAt: null,
    occurredAt: nullable(row.occurredAt), sourceKind: "communication_event", sourceLabel: "Inbound reply",
    focus: { kind: "event", id: num(row.sourceId) } });
}

function followUpItem(row: Row, nowIso: string): TodayItem {
  const dueAt = nullable(row.dueAt);
  return base(row, { id: `follow-up:${num(row.sourceId)}`, category: "follow_up", title: "Follow-up due",
    subject: battlefield(row).lead, reason: `No reply is recorded after the latest ${text(row.channel) || "outbound"} activity.`,
    nextAction: "Review history and explicitly request or prepare the follow-up.",
    urgency: dueAt && dueAt < nowIso.slice(0, 10) ? "overdue" : "today", dueAt,
    occurredAt: nullable(row.occurredAt), sourceKind: "communication_event", sourceLabel: "Latest outbound activity",
    focus: { kind: "event", id: num(row.sourceId) } });
}

function meetingPrepItem(row: Row, nowIso: string): TodayItem {
  const dueAt = nullable(row.dueAt);
  return base(row, { id: `meeting-prep:${num(row.sourceId)}`, category: "meeting_prep", title: "Meeting needs preparation",
    subject: text(row.title) || battlefield(row).opportunity, reason: `Readiness is ${humanize(text(row.readiness))}.`,
    nextAction: "Open the BattleField and review meeting context.", urgency: dueAt && dueAt < nowIso ? "overdue" : "today",
    dueAt, occurredAt: nullable(row.occurredAt), sourceKind: "meeting", sourceLabel: "Scheduled meeting",
    focus: { kind: "meeting", id: num(row.sourceId) } });
}

function blockedContentItem(row: Row): TodayItem {
  return base(row, { id: `content-blocked:${num(row.sourceId)}`, category: "content_blocked", title: "Content is blocked",
    subject: text(row.title) || "Sales artifact", reason: "The authoritative Content Quality state is blocked.",
    nextAction: "Open the BattleField and resolve the recorded quality issues.", urgency: "critical", dueAt: null,
    occurredAt: nullable(row.occurredAt), sourceKind: "artifact", sourceLabel: "Blocked artifact",
    focus: { kind: "artifact", id: num(row.sourceId) } });
}

function failedActionItem(row: Row): TodayItem {
  return base(row, { id: `failed-action:${num(row.sourceId)}`, category: "failed_action", title: "Local action failed",
    subject: humanize(text(row.requestType)), reason: text(row.failureMessage) || "The recorded local action did not complete.",
    nextAction: "Inspect the failed request before deciding whether to retry.", urgency: "critical", dueAt: null,
    occurredAt: nullable(row.occurredAt), sourceKind: "action_request", sourceLabel: "Failed action request",
    focus: { kind: "action_request", id: num(row.sourceId) } });
}

function artifactReviewItem(row: Row): TodayItem {
  return base(row, { id: `artifact-review:${num(row.sourceId)}`, category: "artifact_review", title: "Artifact awaits review",
    subject: text(row.title) || humanize(text(row.artifactType)), reason: `Stored artifact status is ${humanize(text(row.status))}.`,
    nextAction: "Review the current artifact version in its BattleField.", urgency: "review", dueAt: null,
    occurredAt: nullable(row.occurredAt), sourceKind: "artifact", sourceLabel: "Artifact awaiting review",
    focus: { kind: "artifact", id: num(row.sourceId) } });
}

function mappingItem(row: Row): TodayItem {
  const id = num(row.sourceId);
  return { id: `mapping-review:${id}`, category: "mapping_review", title: "Identity mapping needs review",
    subject: `${humanize(text(row.entityType))} #${num(row.entityId)}`, reason: humanize(text(row.reason)),
    nextAction: "Open the exact Mapping Issue in Review Center.", urgency: "review", dueAt: null,
    occurredAt: nullable(row.occurredAt), source: { kind: "mapping_issue", id, label: "Mapping Issue" }, battlefield: null,
    destination: { kind: "review_center", reviewKind: "mapping", reviewId: id } };
}

function auditItem(row: Row): TodayItem {
  const id = num(row.sourceId);
  return { id: `data-quality:${id}`, category: "data_quality", title: "Data quality finding",
    subject: text(row.entityName) || `${humanize(text(row.entityType))} #${num(row.entityId)}`,
    reason: text(row.reason) || humanize(text(row.issueType)), nextAction: "Open Review Center and inspect the finding.",
    urgency: ["critical", "high"].includes(text(row.severity).toLowerCase()) ? "critical" : "review", dueAt: null,
    occurredAt: nullable(row.occurredAt), source: { kind: "audit_item", id, label: "Audit finding" }, battlefield: null,
    destination: { kind: "review_center", reviewKind: "audit", reviewId: id } };
}

function upcomingItem(row: Row): TodayItem {
  return base(row, { id: `upcoming:${num(row.sourceId)}`, category: "upcoming_commitment", title: "Upcoming commitment",
    subject: text(row.title) || battlefield(row).opportunity, reason: "A scheduled meeting is approaching.",
    nextAction: "Open the exact BattleField and inspect meeting context.", urgency: "upcoming", dueAt: nullable(row.dueAt),
    occurredAt: nullable(row.occurredAt), sourceKind: "meeting", sourceLabel: "Scheduled meeting",
    focus: { kind: "meeting", id: num(row.sourceId) } });
}

function compareItems(a: TodayItem, b: TodayItem) {
  const rank: Record<TodayItem["urgency"], number> = { critical: 0, overdue: 1, today: 2, review: 3, upcoming: 4 };
  return rank[a.urgency] - rank[b.urgency]
    || time(a.dueAt || a.occurredAt) - time(b.dueAt || b.occurredAt)
    || a.id.localeCompare(b.id);
}

function validDate(value: Date) { return Number.isNaN(value.getTime()) ? new Date(0) : value; }
function time(value: string | null) { const result = value ? new Date(value).getTime() : Number.MAX_SAFE_INTEGER; return Number.isNaN(result) ? Number.MAX_SAFE_INTEGER : result; }
function text(value: unknown) { return typeof value === "string" ? value.trim() : ""; }
function nullable(value: unknown) { const result = text(value); return result || null; }
function num(value: unknown) { const result = Number(value); return Number.isInteger(result) && result > 0 ? result : 0; }
function humanize(value: string) { return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
