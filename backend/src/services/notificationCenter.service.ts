import { db } from "../db";
import { notificationStatesRepo, type NotificationStateStatus } from "../db/repositories/notificationStates.repo";
import { getSystemHealthSummary } from "./systemHealth.service";
import { todayIso } from "../utils";

export type NotificationSeverity = "critical" | "high" | "medium" | "low" | "info";

export type CommandNotification = {
  key: string;
  category: string;
  title: string;
  entity: string;
  reason: string;
  severity: NotificationSeverity;
  freshness: string;
  recommendedAction: string;
  primaryAction: { label: string; page: string; entityType?: string; entityId?: number };
  source: string;
  status: NotificationStateStatus;
};

export function listNotifications() {
  const states = new Map(notificationStatesRepo.list().map((state) => [state.notificationKey, state]));
  const now = new Date().toISOString();
  const derived = [
    ...followupNotifications(),
    ...replyNotifications(),
    ...meetingNotifications(),
    ...proposalNotifications(),
    ...intelligenceGapNotifications(),
    ...auditNotifications(),
    ...automationNotifications(),
    ...integrationHealthNotifications()
  ].map((item) => {
    const state = states.get(item.key);
    const status = state?.status === "snoozed" && state.snoozedUntil && state.snoozedUntil <= now ? "active" : state?.status || "active";
    return { ...item, status };
  }).filter((item) => item.status !== "dismissed" && item.status !== "resolved" && !(item.status === "snoozed"));

  const groups = groupByCategory(derived);
  return {
    generatedAt: new Date().toISOString(),
    total: derived.length,
    unread: derived.filter((item) => item.status === "active").length,
    groups
  };
}

export function markNotification(key: string, status: NotificationStateStatus, snoozedUntil = "") {
  const existing = findNotification(key);
  return notificationStatesRepo.setStatus(key, {
    status,
    entityType: existing?.primaryAction.entityType || "",
    entityId: existing?.primaryAction.entityId || null,
    snoozedUntil,
    metadata: { source: existing?.source || "notification_center" }
  });
}

function findNotification(key: string) {
  return [
    ...followupNotifications(),
    ...replyNotifications(),
    ...meetingNotifications(),
    ...proposalNotifications(),
    ...intelligenceGapNotifications(),
    ...auditNotifications(),
    ...automationNotifications(),
    ...integrationHealthNotifications()
  ].find((item) => item.key === key);
}

function followupNotifications(): CommandNotification[] {
  const today = todayIso();
  const rows = db.prepare(`SELECT l.id, l.name, COALESCE(c.name, l.company) AS companyName,
    l.date_to_followup AS dueDate, l.priority_level AS priorityLevel
    FROM leads l LEFT JOIN companies c ON c.id=l.primary_company_id
    WHERE l.status!='archived' AND trim(l.date_msg_sent)!='' AND trim(l.answer)=''
      AND trim(l.date_to_followup)!='' AND l.date_to_followup<=?
    ORDER BY l.date_to_followup ASC, l.priority_score DESC LIMIT 12`).all(today) as any[];
  return rows.map((row) => notification({
    key: `followup:${row.id}:${row.dueDate}`,
    category: "Follow-ups",
    title: "Follow-up due",
    entity: clean(row.name),
    reason: compact([row.companyName, `Due ${row.dueDate}`]),
    severity: /p0|p1/i.test(row.priorityLevel) ? "high" : "medium",
    freshness: clean(row.dueDate),
    recommendedAction: "Open the conversation workspace and review the follow-up draft.",
    primaryAction: { label: "Open conversation", page: "conversations", entityType: "lead", entityId: row.id },
    source: "followups"
  }));
}

function replyNotifications(): CommandNotification[] {
  const rows = tableExists("communication_events")
    ? db.prepare(`SELECT ce.id, ce.lead_id AS leadId, ce.summary, ce.next_action AS nextAction,
      ce.created_at AS createdAt, l.name, COALESCE(c.name, l.company) AS companyName
      FROM communication_events ce
      JOIN leads l ON l.id=ce.lead_id
      LEFT JOIN companies c ON c.id=ce.company_id
      WHERE ce.requires_response=1 AND ce.direction='inbound' AND ce.status!='resolved'
      ORDER BY ce.created_at DESC LIMIT 10`).all() as any[]
    : [];
  return rows.map((row) => notification({
    key: `reply:${row.id}`,
    category: "Replies",
    title: "Reply needs response",
    entity: clean(row.name),
    reason: truncate(clean(row.summary || row.nextAction || row.companyName), 150),
    severity: "high",
    freshness: clean(row.createdAt),
    recommendedAction: "Open the conversation and prepare a reviewed response.",
    primaryAction: { label: "Open conversation", page: "conversations", entityType: "lead", entityId: row.leadId },
    source: "communication_events"
  }));
}

function meetingNotifications(): CommandNotification[] {
  const today = todayIso();
  const rows = db.prepare(`SELECT m.id, m.lead_id AS leadId, m.title, m.starts_at AS startsAt,
    l.name, COALESCE(c.name, l.company) AS companyName
    FROM meetings m
    LEFT JOIN leads l ON l.id=m.lead_id
    LEFT JOIN companies c ON c.id=l.primary_company_id
    WHERE substr(m.starts_at, 1, 10)>=?
    ORDER BY m.starts_at ASC LIMIT 10`).all(today) as any[];
  return rows.map((row) => notification({
    key: `meeting:${row.id}:prep`,
    category: "Meetings",
    title: row.startsAt?.startsWith(today) ? "Meeting today" : "Upcoming meeting",
    entity: clean(row.title),
    reason: compact([row.name, row.companyName, row.startsAt]),
    severity: row.startsAt?.startsWith(today) ? "high" : "medium",
    freshness: clean(row.startsAt),
    recommendedAction: "Open Meetings to review prep, agenda, and next steps.",
    primaryAction: { label: "Open meetings", page: "meetings", entityType: "meeting", entityId: row.id },
    source: "meetings"
  }));
}

function proposalNotifications(): CommandNotification[] {
  if (!tableExists("sales_artifacts")) return [];
  const rows = db.prepare(`SELECT a.id, a.title, a.status, a.updated_at AS updatedAt,
    l.name AS leadName, COALESCE(c.name, l.company) AS companyName
    FROM sales_artifacts a
    LEFT JOIN leads l ON l.id=a.lead_id
    LEFT JOIN companies c ON c.id=a.company_id
    WHERE a.status IN ('requested','draft','needs_review','review')
    ORDER BY a.updated_at DESC LIMIT 10`).all() as any[];
  return rows.map((row) => notification({
    key: `artifact:${row.id}:${row.status}`,
    category: "Proposals",
    title: "Artifact waiting for review",
    entity: clean(row.title),
    reason: compact([row.status, row.leadName || row.companyName]),
    severity: "medium",
    freshness: clean(row.updatedAt),
    recommendedAction: "Open Proposal Studio and review the artifact before export or send.",
    primaryAction: { label: "Open Proposal Studio", page: "proposals", entityType: "artifact", entityId: row.id },
    source: "sales_artifacts"
  }));
}

function intelligenceGapNotifications(): CommandNotification[] {
  const notifications: CommandNotification[] = [];
  const missingP3 = db.prepare(`SELECT id, name, company, updated_at AS updatedAt FROM leads l
    WHERE l.status!='archived' AND NOT EXISTS (SELECT 1 FROM p3_analysis p WHERE p.lead_id=l.id AND (trim(p.snapshot)!='' OR trim(p.card)!=''))
    ORDER BY l.priority_score DESC, l.updated_at DESC LIMIT 5`).all() as any[];
  notifications.push(...missingP3.map((row) => notification({
    key: `gap:p3:${row.id}`,
    category: "Intelligence Gaps",
    title: "Missing P3",
    entity: clean(row.name),
    reason: compact([row.company, "Lead profile has no person intelligence"]),
    severity: "medium",
    freshness: clean(row.updatedAt),
    recommendedAction: "Open Lead Automation to generate reviewed P3 intelligence.",
    primaryAction: { label: "Open automation", page: "automation", entityType: "lead", entityId: row.id },
    source: "p3_analysis"
  })));

  if (tableExists("companies")) {
    const missingB3 = db.prepare(`SELECT c.id, c.name, c.updated_at AS updatedAt FROM companies c
      WHERE c.status!='archived' AND NOT EXISTS (SELECT 1 FROM b3_profiles b WHERE b.company_id=c.id AND b.status='active' AND (trim(b.snapshot)!='' OR trim(b.card)!=''))
      ORDER BY c.updated_at DESC LIMIT 5`).all() as any[];
    notifications.push(...missingB3.map((row) => notification({
      key: `gap:b3:${row.id}`,
      category: "Intelligence Gaps",
      title: "Missing company B3",
      entity: clean(row.name),
      reason: "Company account has no active business intelligence profile.",
      severity: "medium",
      freshness: clean(row.updatedAt),
      recommendedAction: "Open company profile or automation to complete account intelligence.",
      primaryAction: { label: "Open company", page: "companyProfile", entityType: "company", entityId: row.id },
      source: "b3_profiles"
    })));
  }
  return notifications;
}

function auditNotifications(): CommandNotification[] {
  if (!tableExists("intelligence_audit_items")) return [];
  const rows = db.prepare(`SELECT id, entity_type AS entityType, entity_id AS entityId,
    severity, issue_type AS issueType, recommended_action AS recommendedAction, created_at AS createdAt
    FROM intelligence_audit_items
    WHERE status='open' AND severity IN ('critical','high')
    ORDER BY CASE severity WHEN 'critical' THEN 1 ELSE 2 END, created_at DESC LIMIT 10`).all() as any[];
  return rows.map((row) => notification({
    key: `audit:${row.id}`,
    category: "Audit",
    title: clean(row.issueType) || "High-risk audit finding",
    entity: clean(row.entityType),
    reason: truncate(clean(row.recommendedAction), 150),
    severity: row.severity === "critical" ? "critical" : "high",
    freshness: clean(row.createdAt),
    recommendedAction: "Open Audit & Reprocessing workspace to review the finding.",
    primaryAction: { label: "Open Audit", page: "audit", entityType: row.entityType, entityId: row.entityId },
    source: "intelligence_audit_items"
  }));
}

function automationNotifications(): CommandNotification[] {
  if (!tableExists("automation_runs")) return [];
  const rows = db.prepare(`SELECT ar.id, ar.status, ar.error_message AS errorMessage, ar.started_at AS startedAt,
    l.name AS leadName, c.name AS companyName
    FROM automation_runs ar
    LEFT JOIN leads l ON l.id=ar.lead_id
    LEFT JOIN companies c ON c.id=ar.company_id
    WHERE ar.status IN ('failed','needs_review','blocked')
    ORDER BY ar.started_at DESC LIMIT 10`).all() as any[];
  return rows.map((row) => notification({
    key: `automation:${row.id}:${row.status}`,
    category: "Automation",
    title: `Automation ${clean(row.status)}`,
    entity: clean(row.leadName || row.companyName || `Run ${row.id}`),
    reason: truncate(safePreview(row.errorMessage || "Review the automation run summary."), 150),
    severity: row.status === "failed" ? "high" : "medium",
    freshness: clean(row.startedAt),
    recommendedAction: "Open Lead Automation and review the run before continuing.",
    primaryAction: { label: "Open automation", page: "automation", entityType: "automation", entityId: row.id },
    source: "automation_runs"
  }));
}

function integrationHealthNotifications(): CommandNotification[] {
  const health = getSystemHealthSummary();
  return health.categories
    .filter((category) => !["healthy", "unknown"].includes(category.status) || category.issues > 0)
    .slice(0, 12)
    .map((category) => notification({
      key: `health:${category.key}:${category.status}:${category.issues}`,
      category: "Integration Health",
      title: category.status === "healthy" ? `${category.label} has recent issues` : `${category.label} needs attention`,
      entity: category.label,
      reason: `${category.status}${category.issues ? ` · ${category.issues} issue(s)` : ""}`,
      severity: category.status === "error" || category.status === "disconnected" ? "high" : "medium",
      freshness: category.lastCheckedAt,
      recommendedAction: "Open Settings Health Center for safe diagnostics and re-auth guidance.",
      primaryAction: { label: "Open settings", page: "settings", entityType: "settings", entityId: 0 },
      source: "system_health"
    }));
}

function notification(input: Omit<CommandNotification, "status">): CommandNotification {
  return { ...input, status: "active" };
}

function groupByCategory(items: CommandNotification[]) {
  const order = ["Today", "Follow-ups", "Replies", "Meetings", "Proposals", "Intelligence Gaps", "Audit", "Automation", "Integration Health"];
  return order.map((category) => ({
    category,
    items: items.filter((item) => item.category === category).sort(sortBySeverity),
    count: items.filter((item) => item.category === category).length
  })).filter((group) => group.count);
}

function sortBySeverity(a: CommandNotification, b: CommandNotification) {
  const rank: Record<NotificationSeverity, number> = { critical: 5, high: 4, medium: 3, low: 2, info: 1 };
  return rank[b.severity] - rank[a.severity] || String(b.freshness).localeCompare(String(a.freshness));
}

function tableExists(table: string) { return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table)); }
function clean(value: unknown) { return String(value || "").replace(/\s+/g, " ").trim(); }
function compact(values: unknown[]) { return values.map(clean).filter(Boolean).join(" · "); }
function truncate(value: string, max: number) { return value.length > max ? `${value.slice(0, max - 1)}…` : value; }
function safePreview(value: unknown) {
  const text = clean(value).replace(/(access_token|refresh_token|client_secret|api[_-]?key)["':=\s]+[^,\s}]+/gi, "$1 hidden");
  if (!text) return "";
  try {
    const parsed = JSON.parse(text);
    if (parsed?.error_description) return clean(parsed.error_description);
    if (parsed?.message) return clean(parsed.message);
    if (parsed?.error) return typeof parsed.error === "string" ? clean(parsed.error) : clean(parsed.error?.message);
  } catch {
    // Plain text.
  }
  return text.replace(/[{}"]/g, "").replace(/_/g, " ");
}
