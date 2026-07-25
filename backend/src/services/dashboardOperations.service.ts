import { db } from "../db";
import { listNotifications, type CommandNotification } from "./notificationCenter.service";

export type DashboardQueueItem = {
  key: string;
  title: string;
  entity: string;
  reason: string;
  severity: string;
  status: string;
  action: { label: string; page: string; entityType?: string; entityId?: number };
};

export type DashboardActionQueue = {
  key: string;
  label: string;
  meaning: string;
  whyItMatters: string;
  count: number;
  action: { label: string; page: string };
  items: DashboardQueueItem[];
};

export function getDashboardOperations() {
  const notificationGroups = listNotifications().groups;
  const notifications = notificationGroups.flatMap((group) => group.items);
  const queues = [
    queueFromNotifications("needs_response", "Needs response", "Inbound replies waiting for a reviewed answer.", "Fast, relevant replies protect active opportunities.", notifications, ["Replies"], "conversations"),
    draftsQueue(),
    queueFromNotifications("followups_due", "Follow-ups due", "Outreach follow-ups due today or overdue.", "A due follow-up is the clearest recoverable pipeline action.", notifications, ["Follow-ups"], "conversations"),
    queueFromNotifications("missing_intelligence", "Missing intelligence", "Lead or company P3, B3, and InoFit gaps.", "Incomplete intelligence weakens targeting and review decisions.", notifications, ["Intelligence Gaps"], "automation"),
    qualityQueue(),
    meetingPrepQueue(),
    queueFromNotifications("proposal_review", "Proposal review needed", "Sales artifacts that are not yet reviewed.", "Artifacts must be reviewed before copy, export, or external use.", notifications, ["Proposals"], "proposals"),
    queueFromNotifications("integration_warnings", "Integration warnings", "Google, AI, sync, or local health warnings.", "Integration failures can silently block otherwise ready actions.", notifications, ["Integration Health", "Automation"], "settings")
  ];
  const auditOpen = scalar(`SELECT COUNT(*) FROM intelligence_audit_items WHERE status='open'`);
  const auditHigh = scalar(`SELECT COUNT(*) FROM intelligence_audit_items WHERE status='open' AND severity IN ('critical','high')`);
  const needsOutreach = scalar(`SELECT COUNT(*) FROM leads l WHERE l.status!='archived' AND trim(l.date_msg_sent)='' AND NOT EXISTS (
    SELECT 1 FROM communication_events ce WHERE ce.lead_id=l.id AND ce.direction='outbound' AND ce.status IN ('sent','copied','completed')
  )`);
  const widgets = [
    widget("needs_outreach", "Leads needing outreach", needsOutreach, "Active leads with no recorded sent outreach.", "Starting a reviewed conversation creates pipeline movement.", "leads"),
    ...queues.map((queue) => widget(queue.key, queue.label, queue.count, queue.meaning, queue.whyItMatters, queue.action.page)),
    widget("audit_findings", "Open audit findings", auditOpen, `${auditHigh} critical or high finding(s).`, "Audit findings make data and content risk actionable.", "audit")
  ];
  const ranked = queues.flatMap((queue) => queue.items.map((item) => ({ ...item, queueKey: queue.key, queueLabel: queue.label })))
    .sort((a, b) => severityRank(b.severity) - severityRank(a.severity))
    .slice(0, 6);
  return {
    generatedAt: new Date().toISOString(),
    mode: "deterministic_live",
    widgets,
    queues,
    nextBestActions: ranked,
    auditSummary: { open: auditOpen, highRisk: auditHigh, action: { label: "Open Audit Action Center", page: "audit" } }
  };
}

function queueFromNotifications(key: string, label: string, meaning: string, whyItMatters: string, notifications: CommandNotification[], categories: string[], page: string): DashboardActionQueue {
  const items = notifications.filter((item) => categories.includes(item.category)).map(notificationItem);
  return { key, label, meaning, whyItMatters, count: items.length, action: { label: `Open ${label}`, page }, items: items.slice(0, 8) };
}

function draftsQueue(): DashboardActionQueue {
  const rows = db.prepare(`SELECT ce.id, ce.lead_id AS leadId, ce.type, ce.channel, ce.updated_at AS updatedAt,
    l.name, COALESCE(c.name,l.company) AS companyName
    FROM communication_events ce JOIN leads l ON l.id=ce.lead_id LEFT JOIN companies c ON c.id=ce.company_id
    WHERE ce.is_current_draft=1 AND ce.status='draft' ORDER BY ce.updated_at DESC LIMIT 8`).all() as any[];
  const items = rows.map((row) => ({ key: `draft:${row.id}`, title: "Draft waiting for review", entity: clean(row.name),
    reason: compact([row.type, row.channel, row.companyName]), severity: "medium", status: "review",
    action: { label: "Open conversation", page: "conversations", entityType: "lead", entityId: row.leadId } }));
  return { key: "drafts_review", label: "Drafts to review", meaning: "Current conversation drafts that are not sent.", whyItMatters: "Every draft remains editable and review-first before delivery.", count: items.length, action: { label: "Open Conversations", page: "conversations" }, items };
}

function qualityQueue(): DashboardActionQueue {
  const rows = tableExists("content_quality_checks") ? db.prepare(`SELECT q.id, q.content_type AS contentType, q.entity_type AS entityType, q.entity_id AS entityId,
    CASE WHEN q.entity_type='communication_event' THEN ce.lead_id ELSE q.entity_id END AS actionEntityId,
    q.status, q.checked_at AS checkedAt, q.issues_json AS issuesJson, q.warnings_json AS warningsJson
    FROM content_quality_checks q JOIN (SELECT entity_type, entity_id, content_type, MAX(id) AS id FROM content_quality_checks GROUP BY entity_type, entity_id, content_type) latest ON latest.id=q.id
    LEFT JOIN communication_events ce ON q.entity_type='communication_event' AND ce.id=q.entity_id
    WHERE q.status IN ('blocked','warning','not_checked') ORDER BY CASE q.status WHEN 'blocked' THEN 1 WHEN 'warning' THEN 2 ELSE 3 END, q.checked_at DESC LIMIT 8`).all() as any[] : [];
  const items = rows.map((row) => ({ key: `quality:${row.id}`, title: row.status === "blocked" ? "Blocked content" : "Content needs review", entity: `${humanize(row.contentType)} · ${row.entityType} #${row.entityId}`,
    reason: firstIssue(row.issuesJson, row.warningsJson), severity: row.status === "blocked" ? "critical" : "medium", status: row.status,
    action: qualityAction(row.entityType, row.actionEntityId || row.entityId) }));
  return { key: "quality_issues", label: "Quality issues", meaning: "Latest blocked, warning, or unreviewed content checks.", whyItMatters: "Blocked content must not reach send or export paths.", count: items.length, action: { label: "Open Audit", page: "audit" }, items };
}

function meetingPrepQueue(): DashboardActionQueue {
  const rows = db.prepare(`SELECT m.id, m.lead_id AS leadId, m.title, m.starts_at AS startsAt, l.name
    FROM meetings m LEFT JOIN leads l ON l.id=m.lead_id
    WHERE substr(m.starts_at,1,10)>=date('now','localtime') AND NOT EXISTS (
      SELECT 1 FROM decision_briefs d WHERE d.meeting_id=m.id AND d.brief_type='meeting_prep' AND d.status='active'
    ) ORDER BY m.starts_at ASC LIMIT 8`).all() as any[];
  const items = rows.map((row) => ({ key: `meeting-prep:${row.id}`, title: "Meeting brief needed", entity: clean(row.title), reason: compact([row.name, row.startsAt]), severity: "high", status: "prep-needed",
    action: { label: "Open meeting", page: "meetings", entityType: "meeting", entityId: row.id } }));
  return { key: "meeting_prep", label: "Meeting prep needed", meaning: "Upcoming meetings without an active prep brief.", whyItMatters: "A reviewed brief turns CRM context into a focused meeting.", count: items.length, action: { label: "Open Meetings", page: "meetings" }, items };
}

function notificationItem(item: CommandNotification): DashboardQueueItem {
  return { key: item.key, title: item.title, entity: item.entity, reason: item.reason || item.recommendedAction,
    severity: item.severity, status: item.status, action: item.primaryAction };
}

function widget(key: string, label: string, count: number, meaning: string, whyItMatters: string, page: string) {
  return { key, label, count, meaning, whyItMatters, action: { label: `Open ${label}`, page } };
}
function scalar(sql: string) { return Number((db.prepare(sql).pluck().get() as number) || 0); }
function tableExists(table: string) { return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table)); }
function clean(value: unknown) { return String(value || "").replace(/\s+/g, " ").trim(); }
function compact(values: unknown[]) { return values.map(clean).filter(Boolean).join(" · "); }
function humanize(value: string) { return clean(value).replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase()); }
function parseArray(value: string) { try { const parsed = JSON.parse(value || "[]"); return Array.isArray(parsed) ? parsed.map(clean).filter(Boolean) : []; } catch { return []; } }
function firstIssue(issues: string, warnings: string) { return [...parseArray(issues), ...parseArray(warnings)][0] || "Open the related editor and review this content."; }
function severityRank(value: string) { return ({ critical: 5, high: 4, medium: 3, low: 2, info: 1 } as Record<string, number>)[value] || 0; }
function qualityAction(entityType: string, entityId: number) {
  if (entityType === "lead" || entityType === "communication_event") return { label: "Open conversation", page: "conversations", entityType: "lead", entityId };
  if (entityType === "meeting") return { label: "Open meeting", page: "meetings", entityType, entityId };
  if (entityType === "artifact") return { label: "Open proposal", page: "proposals", entityType, entityId };
  if (entityType === "company") return { label: "Open company", page: "companyProfile", entityType, entityId };
  return { label: "Open Audit", page: "audit", entityType, entityId };
}
