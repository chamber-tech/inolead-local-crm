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

export type DashboardRecentActivity = {
  key: string;
  type: string;
  title: string;
  entity: string;
  detail: string;
  occurredAt: string;
  action: { label: string; page: string; entityType?: string; entityId?: number };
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
  const opportunityMap = opportunityIntelligence();
  return {
    generatedAt: new Date().toISOString(),
    mode: "deterministic_live",
    widgets,
    queues,
    nextBestActions: ranked,
    recentActivity: recentActivity(),
    businessPulse: businessPulse(queues, auditHigh),
    decisionContext: decisionContext(ranked[0]),
    opportunityMap,
    momentum: revenueMomentum(),
    workforce: aiWorkforce(),
    trust: trustSummary(ranked[0], auditHigh),
    auditSummary: { open: auditOpen, highRisk: auditHigh, action: { label: "Open Audit Action Center", page: "audit" } }
  };
}

function businessPulse(queues: DashboardActionQueue[], auditHigh: number) {
  const activeOpportunities = scalar(`SELECT COUNT(*) FROM opportunities WHERE status='open'`);
  const revenueOpportunity = Number((db.prepare(`SELECT COALESCE(SUM(estimated_value),0) FROM opportunities
    WHERE status='open' AND estimated_value IS NOT NULL`).pluck().get() as number) || 0);
  const activeLeads = scalar(`SELECT COUNT(*) FROM leads WHERE status!='archived'`);
  const automatedLeads = scalar(`SELECT COUNT(DISTINCT lead_id) FROM automation_runs
    WHERE status='completed' AND lead_id IS NOT NULL`);
  const automationImpact = activeLeads ? Math.round((automatedLeads / activeLeads) * 100) : 0;
  const responseCount = queues.find((queue) => queue.key === "needs_response")?.count || 0;
  const qualityCount = queues.find((queue) => queue.key === "quality_issues")?.count || 0;
  const healthScore = Math.max(0, Math.round(100 - Math.min(45, auditHigh / Math.max(1, activeLeads) * 8)
    - Math.min(20, responseCount * 1.5) - Math.min(15, qualityCount)));
  const currency = clean((db.prepare(`SELECT currency FROM opportunities WHERE status='open'
    AND trim(currency)!='' ORDER BY estimated_value DESC LIMIT 1`).pluck().get() as string) || "USD");
  return {
    revenueOpportunity,
    currency,
    activeOpportunities,
    automationImpact,
    criticalRisks: auditHigh,
    healthScore,
    basis: "Live opportunity values, completed automation coverage, response queues, content quality, and open high-risk audit findings."
  };
}

function decisionContext(item?: DashboardQueueItem & { queueLabel?: string }) {
  if (!item) return null;
  const entityId = Number(item.action.entityId || 0);
  const lead = item.action.entityType === "lead" && entityId
    ? db.prepare(`SELECT l.id, l.name, l.job_title AS jobTitle, COALESCE(c.name,l.company) AS company
      FROM leads l LEFT JOIN companies c ON c.id=l.primary_company_id WHERE l.id=?`).get(entityId) as any
    : null;
  const brief = lead ? db.prepare(`SELECT title, summary, payload_json AS payloadJson FROM decision_briefs
    WHERE lead_id=? AND status='active' ORDER BY importance='critical' DESC, updated_at DESC LIMIT 1`).get(entityId) as any : null;
  const payload = parseObject(brief?.payloadJson);
  const queueKey = clean(item.queueLabel).toLowerCase();
  const useBriefDecision = !/(quality|integration|missing intelligence|proposal review)/.test(queueKey);
  const evidence = lead ? db.prepare(`SELECT DISTINCT source_type AS sourceType, title
    FROM source_evidence WHERE lead_id=? OR company_id=(SELECT primary_company_id FROM leads WHERE id=?)
    ORDER BY created_at DESC LIMIT 4`).all(entityId, entityId) as any[] : [];
  return {
    situation: item.title,
    entity: lead?.name || item.entity,
    company: lead?.company || "",
    decision: useBriefDecision
      ? clean(payload.recommended_action || payload.next_action || item.action.label)
      : queueDecision(item),
    reasons: unique([
      useBriefDecision ? clean(payload.reason || payload.why_this_matters || brief?.summary || item.reason) : item.reason,
      item.queueLabel ? `Priority signal: ${item.queueLabel}` : "",
      lead?.jobTitle ? `Role context: ${lead.jobTitle}` : ""
    ]).slice(0, 3),
    risk: useBriefDecision
      ? clean(payload.risk || (item.severity === "critical" ? "Critical queue item requires human review before action." : "Validate context before proceeding."))
      : queueRisk(item),
    confidence: confidenceScore(payload.confidence, item.severity),
    evidence: evidence.map((row) => ({ type: humanize(row.sourceType), label: clean(row.title) || humanize(row.sourceType) })),
    nextAction: useBriefDecision ? clean(payload.primary_cta || payload.next_action || item.action.label) : item.action.label,
    action: item.action
  };
}

function queueDecision(item: DashboardQueueItem & { queueLabel?: string }) {
  const label = clean(item.queueLabel).toLowerCase();
  if (label.includes("quality")) return "Review and clear the blocked content before it is used.";
  if (label.includes("integration")) return "Restore the affected integration before continuing the workflow.";
  if (label.includes("missing intelligence")) return "Complete the missing intelligence through the review workflow.";
  if (label.includes("proposal")) return "Review the sales artifact before external use.";
  return item.action.label;
}

function queueRisk(item: DashboardQueueItem & { queueLabel?: string }) {
  const label = clean(item.queueLabel).toLowerCase();
  if (label.includes("quality")) return "Blocked content cannot move to send or export.";
  if (label.includes("integration")) return "The current workflow may fail until access is restored.";
  if (label.includes("missing intelligence")) return "Targeting decisions are incomplete without this context.";
  if (label.includes("proposal")) return "Unreviewed artifacts must not be shared externally.";
  return item.severity === "critical" ? "Critical queue item requires human review before action." : "Validate context before proceeding.";
}

function opportunityIntelligence() {
  const rows = db.prepare(`SELECT o.id, o.company_id AS companyId, o.title, o.stage, o.estimated_value AS estimatedValue,
    o.currency, o.confidence, c.name AS company,
    COALESCE(primaryLead.id, anyLead.id) AS leadId,
    COALESCE(primaryLead.name, anyLead.name, '') AS lead,
    COALESCE(primaryLead.priority_score, anyLead.priority_score, 0) AS priorityScore,
    (SELECT COUNT(*) FROM source_evidence se WHERE se.opportunity_id=o.id OR se.company_id=o.company_id) AS evidenceCount,
    (SELECT COUNT(*) FROM intelligence_audit_items ai WHERE ai.status='open'
      AND ((ai.entity_type='opportunity' AND ai.entity_id=o.id) OR (ai.entity_type='company' AND ai.entity_id=o.company_id))) AS riskCount
    FROM opportunities o
    LEFT JOIN companies c ON c.id=o.company_id
    LEFT JOIN opportunity_leads primaryLink ON primaryLink.opportunity_id=o.id AND primaryLink.is_primary=1
    LEFT JOIN leads primaryLead ON primaryLead.id=primaryLink.lead_id
    LEFT JOIN opportunity_leads anyLink ON anyLink.opportunity_id=o.id
    LEFT JOIN leads anyLead ON anyLead.id=anyLink.lead_id
    WHERE o.status='open' GROUP BY o.id ORDER BY COALESCE(o.estimated_value,0) DESC, priorityScore DESC LIMIT 12`).all() as any[];
  const maxValue = Math.max(1, ...rows.map((row) => Number(row.estimatedValue || 0)));
  return rows.map((row, index) => {
    const value = Number(row.estimatedValue || 0);
    const potential = value > 0 ? Math.max(18, Math.round(Math.log10(value + 1) / Math.log10(maxValue + 1) * 100)) : Math.max(12, Number(row.priorityScore || 0));
    const riskScore = Math.min(96, 18 + Number(row.riskCount || 0) * 12);
    return {
      id: Number(row.id),
      companyId: Number(row.companyId || 0) || null,
      leadId: Number(row.leadId || 0) || null,
      company: clean(row.company) || "Unlinked company",
      lead: clean(row.lead),
      title: clean(row.title),
      stage: humanize(row.stage),
      estimatedValue: value || null,
      currency: clean(row.currency) || "",
      potential,
      riskScore,
      riskLabel: riskScore >= 65 ? "High" : riskScore >= 38 ? "Medium" : "Low",
      confidence: confidenceScore(row.confidence, "info"),
      evidenceCount: Number(row.evidenceCount || 0),
      recommendation: riskScore >= 65 ? "Resolve the open risk before advancing." : row.stage === "discovery" ? "Validate the buying path and next meeting." : "Open the opportunity and confirm the next decision.",
      positionOffset: (index % 3) * 2
    };
  });
}

function revenueMomentum() {
  const stages = [
    { key: "discovery", label: "Discovery", count: scalar(`SELECT COUNT(*) FROM leads WHERE status!='archived'`), page: "leads" },
    { key: "qualified", label: "Intelligence ready", count: scalar(`SELECT COUNT(DISTINCT l.id) FROM leads l
      JOIN p3_analysis p ON p.lead_id=l.id WHERE l.status!='archived' AND (trim(p.snapshot)!='' OR trim(p.card)!='')`), page: "automation" },
    { key: "conversation", label: "Active conversations", count: scalar(`SELECT COUNT(DISTINCT lead_id) FROM communication_events
      WHERE status NOT IN ('removed','replaced') AND type IN ('outreach_sent','lead_reply','response_draft','follow_up_sent')`), page: "conversations" },
    { key: "decision", label: "Decision ready", count: scalar(`SELECT COUNT(DISTINCT lead_id) FROM communication_events
      WHERE type='lead_reply' AND requires_response=1 AND status NOT IN ('removed','replaced')`), page: "conversations" },
    { key: "meeting", label: "Meetings", count: scalar(`SELECT COUNT(*) FROM meetings WHERE substr(starts_at,1,10)>=date('now','localtime')`), page: "meetings" },
    { key: "proposal", label: "Proposals", count: scalar(`SELECT COUNT(*) FROM sales_artifacts WHERE status NOT IN ('archived','rejected')`), page: "proposals" }
  ];
  const drops = stages.slice(1).map((stage, index) => ({ index: index + 1, drop: Math.max(0, stages[index].count - stage.count) }));
  const bottleneckIndex = drops.sort((a, b) => b.drop - a.drop)[0]?.index || 1;
  return stages.map((stage, index) => ({
    ...stage,
    state: index === bottleneckIndex ? "bottleneck" : index < bottleneckIndex ? "moving" : "waiting",
    intervention: index === bottleneckIndex ? `Largest attention gap: ${stages[index - 1]?.count || 0} → ${stage.count}. Review this stage before adding more volume.` : ""
  }));
}

function aiWorkforce() {
  const completedToday = scalar(`SELECT COUNT(*) FROM automation_runs WHERE status='completed'
    AND substr(COALESCE(completed_at,started_at),1,10)=date('now','localtime')`);
  return [
    { key: "research", label: "Research agent", working: scalar(`SELECT COUNT(*) FROM automation_runs WHERE status IN ('pending','running')`), completed: completedToday, waiting: scalar(`SELECT COUNT(*) FROM automation_runs WHERE status='draft'`), page: "automation" },
    { key: "outreach", label: "Outreach agent", working: scalar(`SELECT COUNT(*) FROM communication_events WHERE is_current_draft=1 AND status='draft'`), completed: scalar(`SELECT COUNT(*) FROM communication_events WHERE direction='outbound' AND substr(COALESCE(sent_at,created_at),1,10)=date('now','localtime')`), waiting: scalar(`SELECT COUNT(*) FROM communication_events WHERE is_current_draft=1 AND status='draft'`), page: "conversations" },
    { key: "meeting", label: "Meeting agent", working: scalar(`SELECT COUNT(*) FROM meetings WHERE substr(starts_at,1,10)>=date('now','localtime')`), completed: scalar(`SELECT COUNT(*) FROM decision_briefs WHERE brief_type='meeting_prep' AND status='active'`), waiting: scalar(`SELECT COUNT(*) FROM meetings m WHERE substr(m.starts_at,1,10)>=date('now','localtime') AND NOT EXISTS (SELECT 1 FROM decision_briefs d WHERE d.meeting_id=m.id AND d.brief_type='meeting_prep' AND d.status='active')`), page: "meetings" },
    { key: "proposal", label: "Proposal agent", working: scalar(`SELECT COUNT(*) FROM sales_artifacts WHERE status IN ('requested','draft')`), completed: scalar(`SELECT COUNT(*) FROM sales_artifacts WHERE status='reviewed'`), waiting: scalar(`SELECT COUNT(*) FROM sales_artifacts WHERE status NOT IN ('reviewed','archived','rejected')`), page: "proposals" }
  ].map((agent) => ({ ...agent, status: agent.waiting > 0 ? "review" : agent.working > 0 ? "working" : "ready" }));
}

function trustSummary(item: (DashboardQueueItem & { queueLabel?: string }) | undefined, auditHigh: number) {
  const entityId = Number(item?.action.entityId || 0);
  const evidence = entityId && item?.action.entityType === "lead"
    ? db.prepare(`SELECT DISTINCT source_type AS sourceType FROM source_evidence WHERE lead_id=? ORDER BY created_at DESC LIMIT 5`).all(entityId) as any[]
    : [];
  const reviewed = scalar(`SELECT COUNT(*) FROM content_quality_checks WHERE status='passed'`);
  const blocked = scalar(`SELECT COUNT(*) FROM content_quality_checks WHERE status='blocked'`);
  return {
    confidence: item ? confidenceScore("", item.severity) : 50,
    evidence: evidence.map((row) => humanize(row.sourceType)),
    reasoningQuality: reviewed > blocked ? "Reviewed" : blocked > 0 ? "Needs review" : "Not checked",
    riskCount: auditHigh,
    reviewedContent: reviewed,
    blockedContent: blocked
  };
}

function recentActivity(): DashboardRecentActivity[] {
  const communication = db.prepare(`SELECT ce.id, ce.lead_id AS leadId, ce.type, ce.channel, ce.status,
    ce.summary, ce.updated_at AS occurredAt, l.name, COALESCE(c.name,l.company) AS companyName
    FROM communication_events ce JOIN leads l ON l.id=ce.lead_id LEFT JOIN companies c ON c.id=ce.company_id
    WHERE ce.status NOT IN ('removed','replaced') ORDER BY ce.updated_at DESC, ce.id DESC LIMIT 8`).all() as any[];
  const artifacts = tableExists("sales_artifacts") ? db.prepare(`SELECT a.id, a.artifact_type AS artifactType,
    a.title, a.status, a.updated_at AS occurredAt, COALESCE(l.name,c.name,'Sales artifact') AS entity
    FROM sales_artifacts a LEFT JOIN leads l ON l.id=a.lead_id LEFT JOIN companies c ON c.id=a.company_id
    ORDER BY a.updated_at DESC, a.id DESC LIMIT 4`).all() as any[] : [];
  const audits = db.prepare(`SELECT id, entity_type AS entityType, entity_id AS entityId, entity_name AS entity,
    issue_type AS issueType, severity, reason, updated_at AS occurredAt
    FROM intelligence_audit_items WHERE status='open' ORDER BY updated_at DESC, id DESC LIMIT 4`).all() as any[];

  return [
    ...communication.map((row) => ({
      key: `communication:${row.id}`,
      type: row.type,
      title: activityTitle(row.type),
      entity: clean(row.name),
      detail: compact([row.companyName, row.channel, row.summary || row.status]),
      occurredAt: row.occurredAt,
      action: { label: "Open conversation", page: "conversations", entityType: "lead", entityId: row.leadId }
    })),
    ...artifacts.map((row) => ({
      key: `artifact:${row.id}`,
      type: "artifact",
      title: row.status === "requested" ? "Proposal requested" : "Sales artifact updated",
      entity: clean(row.entity),
      detail: compact([humanize(row.artifactType), row.title, row.status]),
      occurredAt: row.occurredAt,
      action: { label: "Open proposal", page: "proposals", entityType: "artifact", entityId: row.id }
    })),
    ...audits.map((row) => ({
      key: `audit:${row.id}`,
      type: "audit",
      title: "Audit issue detected",
      entity: clean(row.entity) || `${humanize(row.entityType)} #${row.entityId}`,
      detail: compact([humanize(row.issueType), row.severity, row.reason]),
      occurredAt: row.occurredAt,
      action: { label: "Open audit", page: "audit", entityType: row.entityType, entityId: row.entityId }
    }))
  ].sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime()).slice(0, 8);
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
    CASE q.entity_type
      WHEN 'communication_event' THEN COALESCE(eventLead.name,'Conversation')
      WHEN 'lead' THEN COALESCE(directLead.name,'Lead')
      WHEN 'company' THEN COALESCE(directCompany.name,'Company')
      WHEN 'artifact' THEN COALESCE(artifactLead.name,artifactCompany.name,artifact.title,'Sales artifact')
      WHEN 'meeting' THEN COALESCE(meeting.title,'Meeting')
      ELSE q.entity_type
    END AS entityName,
    q.status, q.checked_at AS checkedAt, q.issues_json AS issuesJson, q.warnings_json AS warningsJson
    FROM content_quality_checks q JOIN (SELECT entity_type, entity_id, content_type, MAX(id) AS id FROM content_quality_checks GROUP BY entity_type, entity_id, content_type) latest ON latest.id=q.id
    LEFT JOIN communication_events ce ON q.entity_type='communication_event' AND ce.id=q.entity_id
    LEFT JOIN leads eventLead ON eventLead.id=ce.lead_id
    LEFT JOIN leads directLead ON q.entity_type='lead' AND directLead.id=q.entity_id
    LEFT JOIN companies directCompany ON q.entity_type='company' AND directCompany.id=q.entity_id
    LEFT JOIN sales_artifacts artifact ON q.entity_type='artifact' AND artifact.id=q.entity_id
    LEFT JOIN leads artifactLead ON artifactLead.id=artifact.lead_id
    LEFT JOIN companies artifactCompany ON artifactCompany.id=artifact.company_id
    LEFT JOIN meetings meeting ON q.entity_type='meeting' AND meeting.id=q.entity_id
    WHERE q.status IN ('blocked','warning','not_checked') ORDER BY CASE q.status WHEN 'blocked' THEN 1 WHEN 'warning' THEN 2 ELSE 3 END, q.checked_at DESC LIMIT 8`).all() as any[] : [];
  const items = rows.map((row) => ({ key: `quality:${row.id}`, title: row.status === "blocked" ? "Blocked content" : "Content needs review", entity: clean(row.entityName),
    reason: `${humanize(row.contentType)} · ${firstIssue(row.issuesJson, row.warningsJson)}`, severity: row.status === "blocked" ? "critical" : "medium", status: row.status,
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
function parseObject(value: string) { try { const parsed = JSON.parse(value || "{}"); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}; } catch { return {}; } }
function unique(values: string[]) { return [...new Set(values.filter(Boolean))]; }
function confidenceScore(value: unknown, severity: string) {
  const text = clean(value).toLowerCase();
  if (/very high|high/.test(text)) return 90;
  if (/medium/.test(text)) return 72;
  if (/low/.test(text)) return 48;
  return severity === "critical" ? 84 : severity === "high" ? 80 : severity === "medium" ? 70 : 76;
}
function firstIssue(issues: string, warnings: string) { return [...parseArray(issues), ...parseArray(warnings)][0] || "Open the related editor and review this content."; }
function severityRank(value: string) { return ({ critical: 5, high: 4, medium: 3, low: 2, info: 1 } as Record<string, number>)[value] || 0; }
function activityTitle(type: string) {
  const titles: Record<string, string> = {
    lead_reply: "Reply received",
    outreach_sent: "Message sent",
    follow_up_sent: "Follow-up sent",
    meeting_scheduled: "Meeting created",
    meeting_proposed: "Meeting proposed",
    proposal_requested: "Proposal requested",
    presentation_requested: "Presentation requested",
    outreach_draft: "Message draft updated",
    follow_up_draft: "Follow-up draft updated"
  };
  return titles[type] || humanize(type);
}
function qualityAction(entityType: string, entityId: number) {
  if (entityType === "lead" || entityType === "communication_event") return { label: "Open conversation", page: "conversations", entityType: "lead", entityId };
  if (entityType === "meeting") return { label: "Open meeting", page: "meetings", entityType, entityId };
  if (entityType === "artifact") return { label: "Open proposal", page: "proposals", entityType, entityId };
  if (entityType === "company") return { label: "Open company", page: "companyProfile", entityType, entityId };
  return { label: "Open Audit", page: "audit", entityType, entityId };
}
