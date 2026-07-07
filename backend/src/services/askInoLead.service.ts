import { db } from "../db";
import { todayIso } from "../utils";
import { globalSearch } from "./globalSearch.service";
import { listNotifications } from "./notificationCenter.service";

export type AskMode = "deterministic" | "ai_synthesis";

export function answerAskInoLead(input: { query: string; mode: AskMode; includeSources?: boolean }) {
  const query = normalize(input.query);
  if (input.mode === "ai_synthesis") {
    return {
      answer: "AI synthesis is available only after a bounded, explicit generation workflow is wired. For now, I returned the safest local answer instead.",
      mode_used: "deterministic",
      ai_used: false,
      entities: [],
      counts: localCounts(),
      recommendations: ["Open the relevant workspace from the actions below, then use the page-level reviewed generation flow if needed."],
      source_summary: "No AI call was made. No data was mutated.",
      limitations: ["Phase 18 keeps Ask InoLead read-only and local-data-first."],
      actions: [{ type: "open_page", label: "Open Dashboard", page: "dashboard" }]
    };
  }

  if (/follow|پیگیری|پاسخ نداده|due/.test(query)) return followupAnswer();
  if (/reply|response|پاسخ|جواب/.test(query)) return replyAnswer();
  if (/meeting|جلسه|prep|summary/.test(query)) return meetingAnswer();
  if (/proposal|presentation|artifact|deck|پروپوزال|ارائه/.test(query)) return proposalAnswer();
  if (/missing.*b3|b3|company.*missing|شرکت/.test(query)) return companyGapAnswer();
  if (/missing.*p3|p3|lead.*missing/.test(query)) return p3GapAnswer();
  if (/failed|automation|run|اتومیشن|خطا/.test(query)) return automationAnswer();
  if (/google|gmail|calendar|sheet|drive|vertex|gemini|integration|sync|اتصال/.test(query)) return integrationAnswer();
  if (/audit|risk|ریسک|کیفیت/.test(query)) return auditAnswer();
  if (/today|now|اولویت|کار|امروز|do/.test(query)) return todayAnswer();

  const search = globalSearch(input.query);
  const entities = search.groups.flatMap((group) => group.results.slice(0, 3).map((result) => ({
    type: result.type,
    id: result.id,
    title: result.title,
    subtitle: result.subtitle,
    page: result.actions[0]?.page || "dashboard"
  }))).slice(0, 8);
  return baseAnswer({
    answer: entities.length ? `I found ${entities.length} relevant local result(s).` : "I could not find a matching local record.",
    entities,
    recommendations: entities.length ? ["Open the best-matching record and review the next action there."] : ["Try a lead name, company name, meeting title, proposal title, or integration name."],
    source_summary: "Global local search across CRM entities.",
    actions: entities.length ? [{ type: "open_page", label: "Open All Leads", page: "leads" }] : [{ type: "open_page", label: "Open Dashboard", page: "dashboard" }]
  });
}

function todayAnswer() {
  const notifications = listNotifications();
  const active = notifications.groups.flatMap((group) => group.items).slice(0, 6);
  return baseAnswer({
    answer: active.length ? `You have ${notifications.total} active operational alert(s). Start with the highest priority items.` : "No urgent operational alerts are currently active.",
    entities: active.map(entityFromNotification),
    counts: { ...localCounts(), notifications: notifications.total },
    recommendations: active.slice(0, 3).map((item) => item.recommendedAction),
    source_summary: "Derived from notifications, follow-ups, meetings, proposal state, audit, automation, and integration health.",
    actions: [{ type: "open_page", label: "Open Dashboard", page: "dashboard" }]
  });
}

function followupAnswer() {
  const rows = db.prepare(`SELECT l.id, l.name, COALESCE(c.name, l.company) AS companyName, l.date_to_followup AS dueDate
    FROM leads l LEFT JOIN companies c ON c.id=l.primary_company_id
    WHERE l.status!='archived' AND trim(l.date_msg_sent)!='' AND trim(l.answer)='' AND trim(l.date_to_followup)!='' AND l.date_to_followup<=?
    ORDER BY l.date_to_followup ASC, l.priority_score DESC LIMIT 10`).all(todayIso()) as any[];
  return baseAnswer({
    answer: rows.length ? `${rows.length} lead(s) need follow-up now.` : "No due follow-ups found.",
    entities: rows.map((row) => entity("lead", row.id, row.name, `${row.companyName || "No company"} · due ${row.dueDate}`, "conversations")),
    counts: { followupsDue: rows.length },
    recommendations: rows.length ? ["Review the current draft before copying or sending from the proper channel."] : ["Keep monitoring the waiting-reply queue."],
    source_summary: "Local lead follow-up dates and communication status.",
    actions: [{ type: "open_page", label: "Open conversations", page: "conversations" }]
  });
}

function replyAnswer() {
  const rows = tableExists("communication_events") ? db.prepare(`SELECT ce.id, ce.lead_id AS leadId, ce.summary, ce.created_at AS createdAt,
    l.name, COALESCE(c.name, l.company) AS companyName
    FROM communication_events ce JOIN leads l ON l.id=ce.lead_id LEFT JOIN companies c ON c.id=ce.company_id
    WHERE ce.requires_response=1 AND ce.direction='inbound' AND ce.status!='resolved'
    ORDER BY ce.created_at DESC LIMIT 10`).all() as any[] : [];
  return baseAnswer({
    answer: rows.length ? `${rows.length} reply/replies need a reviewed response.` : "No replies currently require response.",
    entities: rows.map((row) => entity("lead", row.leadId, row.name, row.companyName || row.summary, "conversations")),
    counts: { repliesNeedingResponse: rows.length },
    recommendations: rows.length ? ["Open each conversation, review context, then draft a response from the conversation workspace."] : ["No response queue item is blocking today."],
    source_summary: "Communication events marked as inbound and requiring response.",
    actions: [{ type: "open_page", label: "Open conversations", page: "conversations" }]
  });
}

function meetingAnswer() {
  const rows = db.prepare(`SELECT m.id, m.title, m.starts_at AS startsAt, l.name FROM meetings m
    LEFT JOIN leads l ON l.id=m.lead_id WHERE substr(m.starts_at, 1, 10)>=?
    ORDER BY m.starts_at ASC LIMIT 10`).all(todayIso()) as any[];
  return baseAnswer({
    answer: rows.length ? `${rows.length} upcoming meeting(s) are on the workspace radar.` : "No upcoming meetings are recorded.",
    entities: rows.map((row) => entity("meeting", row.id, row.title, `${row.name || "No lead"} · ${row.startsAt}`, "meetings")),
    counts: { upcomingMeetings: rows.length },
    recommendations: rows.length ? ["Open Meetings to review prep or post-meeting lifecycle state."] : ["Create meetings only from the Meetings workspace after confirmation."],
    source_summary: "Local meetings table and lifecycle workspace.",
    actions: [{ type: "open_page", label: "Open meetings", page: "meetings" }]
  });
}

function proposalAnswer() {
  const rows = tableExists("sales_artifacts") ? db.prepare(`SELECT id, title, status, updated_at AS updatedAt FROM sales_artifacts
    WHERE status IN ('requested','draft','needs_review','review') ORDER BY updated_at DESC LIMIT 10`).all() as any[] : [];
  return baseAnswer({
    answer: rows.length ? `${rows.length} proposal/artifact item(s) are waiting for review.` : "No proposal or presentation drafts are waiting for review.",
    entities: rows.map((row) => entity("artifact", row.id, row.title, row.status, "proposals")),
    counts: { artifactsWaitingReview: rows.length },
    recommendations: rows.length ? ["Open Proposal Studio; exports and external files still require review and confirmation."] : ["No artifact review is blocking the pipeline."],
    source_summary: "Sales artifact status only; no Google file was created.",
    actions: [{ type: "open_page", label: "Open Proposal Studio", page: "proposals" }]
  });
}

function companyGapAnswer() {
  const rows = tableExists("companies") ? db.prepare(`SELECT c.id, c.name, c.industry FROM companies c
    WHERE c.status!='archived' AND NOT EXISTS (SELECT 1 FROM b3_profiles b WHERE b.company_id=c.id AND b.status='active' AND (trim(b.snapshot)!='' OR trim(b.card)!=''))
    ORDER BY c.updated_at DESC LIMIT 10`).all() as any[] : [];
  return baseAnswer({
    answer: rows.length ? `${rows.length} company account(s) are missing active B3.` : "No missing company B3 was found in the sampled account list.",
    entities: rows.map((row) => entity("company", row.id, row.name, row.industry || "Missing B3", "companyProfile")),
    counts: { companiesMissingB3: rows.length },
    recommendations: rows.length ? ["Open the company profile or Lead Automation and generate B3 with review."] : ["Keep account intelligence current as new leads are imported."],
    source_summary: "Companies and active company-level B3 profiles.",
    actions: [{ type: "open_page", label: "Open Companies", page: "companies" }]
  });
}

function p3GapAnswer() {
  const rows = db.prepare(`SELECT l.id, l.name, COALESCE(c.name, l.company) AS companyName FROM leads l
    LEFT JOIN companies c ON c.id=l.primary_company_id
    WHERE l.status!='archived' AND NOT EXISTS (SELECT 1 FROM p3_analysis p WHERE p.lead_id=l.id AND (trim(p.snapshot)!='' OR trim(p.card)!=''))
    ORDER BY l.priority_score DESC, l.updated_at DESC LIMIT 10`).all() as any[];
  return baseAnswer({
    answer: rows.length ? `${rows.length} lead(s) are missing P3.` : "No missing P3 item was found in the active sample.",
    entities: rows.map((row) => entity("lead", row.id, row.name, row.companyName || "Missing P3", "automation")),
    counts: { leadsMissingP3: rows.length },
    recommendations: rows.length ? ["Run Lead Automation for these leads and review the generated P3 before saving."] : ["No P3 completion action is currently prominent."],
    source_summary: "Active leads and p3_analysis.",
    actions: [{ type: "open_page", label: "Open Lead Automation", page: "automation" }]
  });
}

function automationAnswer() {
  const rows = tableExists("automation_runs") ? db.prepare(`SELECT id, run_type AS runType, status, error_message AS errorMessage, started_at AS startedAt
    FROM automation_runs WHERE status IN ('failed','needs_review','blocked') ORDER BY started_at DESC LIMIT 10`).all() as any[] : [];
  return baseAnswer({
    answer: rows.length ? `${rows.length} automation run(s) need review.` : "No failed or blocked automation run is currently active.",
    entities: rows.map((row) => entity("automation", row.id, row.runType, row.status || row.errorMessage, "automation")),
    counts: { automationNeedingReview: rows.length },
    recommendations: rows.length ? ["Open Lead Automation and continue from the reviewed run state."] : ["No automation blocker is visible."],
    source_summary: "automation_runs status, without re-running automation.",
    actions: [{ type: "open_page", label: "Open Lead Automation", page: "automation" }]
  });
}

function integrationAnswer() {
  const health = listNotifications().groups.find((group) => group.category === "Integration Health");
  const items = health?.items || [];
  return baseAnswer({
    answer: items.length ? `${items.length} integration/system health alert(s) need attention.` : "No active integration health alert is visible.",
    entities: items.map(entityFromNotification),
    counts: { integrationAlerts: items.length },
    recommendations: items.length ? ["Open Settings Health Center for safe diagnostics and re-auth guidance."] : ["No Google or AI health blocker is currently reported."],
    source_summary: "Phase 17 system health summary. No external Google action was triggered.",
    actions: [{ type: "open_page", label: "Open Settings", page: "settings" }]
  });
}

function auditAnswer() {
  const rows = tableExists("intelligence_audit_items") ? db.prepare(`SELECT id, issue_type AS issueType, severity, recommended_action AS recommendedAction FROM intelligence_audit_items
    WHERE status='open' AND severity IN ('critical','high') ORDER BY CASE severity WHEN 'critical' THEN 1 ELSE 2 END LIMIT 10`).all() as any[] : [];
  return baseAnswer({
    answer: rows.length ? `${rows.length} high-risk audit finding(s) are open.` : "No high or critical audit finding is currently open.",
    entities: rows.map((row) => entity("audit", row.id, row.issueType, `${row.severity} · ${row.recommendedAction || ""}`, "dashboard")),
    counts: { highRiskAuditFindings: rows.length },
    recommendations: rows.length ? ["Review the audit findings before running any reprocessing workflow."] : ["No immediate audit action is needed."],
    source_summary: "Open intelligence audit items only.",
    actions: [{ type: "open_page", label: "Open Dashboard", page: "dashboard" }]
  });
}

function baseAnswer(input: any) {
  return {
    mode_used: "deterministic",
    ai_used: false,
    limitations: input.limitations || [],
    counts: input.counts || localCounts(),
    entities: input.entities || [],
    recommendations: input.recommendations || [],
    source_summary: input.source_summary || "Local CRM data.",
    actions: input.actions || [],
    answer: input.answer
  };
}

function localCounts() {
  return {
    activeLeads: count("leads", "status!='archived'"),
    companies: tableExists("companies") ? count("companies") : 0,
    conversations: tableExists("communication_events") ? count("communication_events") : 0,
    meetings: count("meetings"),
    proposals: tableExists("sales_artifacts") ? count("sales_artifacts") : 0
  };
}

function count(table: string, where = "1=1") {
  return Number((db.prepare(`SELECT COUNT(*) AS count FROM ${table} WHERE ${where}`).get() as any)?.count || 0);
}

function entity(type: string, id: number, title: string, subtitle: string, page: string) {
  return { type, id, title: clean(title), subtitle: truncate(clean(subtitle), 140), page };
}

function entityFromNotification(item: any) {
  return entity(item.primaryAction?.entityType || "notification", item.primaryAction?.entityId || 0, item.entity || item.title, item.reason || item.recommendedAction, item.primaryAction?.page || "dashboard");
}

function tableExists(table: string) { return Boolean(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name=?").get(table)); }
function normalize(value: string) { return value.toLowerCase().replace(/\s+/g, " ").trim(); }
function clean(value: unknown) { return String(value || "").replace(/\s+/g, " ").trim(); }
function truncate(value: string, max: number) { return value.length > max ? `${value.slice(0, max - 1)}…` : value; }
