import { db } from "../db";
import { todayIso } from "../utils";
import { globalSearch } from "./globalSearch.service";
import { listNotifications } from "./notificationCenter.service";
import { getLead } from "./leads.service";
import { communicationEventsRepo } from "../db/repositories/communicationEvents.repo";

export type AskMode = "deterministic" | "ai_synthesis";

export function answerAskInoLead(input: { query: string; mode: AskMode; includeSources?: boolean; entityContext?: { type?: string; id?: number } }) {
  const query = normalize(input.query);
  if (input.entityContext?.type === "lead" && input.entityContext.id) return leadContextAnswer(input.entityContext.id, query);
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

function leadContextAnswer(leadId: number, query: string) {
  const lead = getLead(leadId) as any;
  if (!lead) throw new Error("Selected lead context was not found.");
  const events = communicationEventsRepo.listForLead(leadId) as any[];
  const replies = events.filter((event) => event.type === "lead_reply");
  const currentDraft = events.find((event) => event.isCurrentDraft);
  const latestReply = replies[0];
  const latestEvent = events[0];
  const sentEvent = events.find((event) => event.status === "sent" || String(event.type || "").endsWith("_sent"));
  const followupDue = Boolean(sentEvent && !latestReply && lead.dateToFollowup && String(lead.dateToFollowup).slice(0, 10) <= todayIso());
  const company = clean(lead.accountName || lead.company || "Company not set");
  const context = [lead.p3Snapshot || lead.p3Card ? "P3" : "", lead.b3Snapshot || lead.b3Card ? "B3" : "", lead.inofitOffer ? "InoFit" : "", events.length ? "conversation history" : ""].filter(Boolean);
  const missing = [!(lead.p3Snapshot || lead.p3Card) && "P3", !(lead.b3Snapshot || lead.b3Card) && "B3", !lead.inofitOffer && "InoFit"].filter(Boolean) as string[];
  const asksSummary = /summary|history|summar|خلاصه|تاریخچه/.test(query);
  const asksIdentity = /who\s+is|who's|tell me about|این\s*لید\s*(کیه|کیست)|این\s*(فرد|شخص)\s*(کیه|کیست)|درباره.*لید/.test(query);
  const asksLatestStatus = /latest.*status|current.*status|status.*lead|آخرین.*وضعیت|وضعیت.*(لید|فعلی|الان|کنونی)|الان.*(مرحله|کجاست)/.test(query);
  const persian = /[\u0600-\u06ff]/.test(query);
  const recommended = latestReply && !currentDraft
    ? "Prepare a reviewed response to the latest lead reply."
    : currentDraft
      ? `Review the current ${clean(currentDraft.channel || "message")} draft, run quality check, then use the channel-specific confirmed delivery path.`
      : followupDue
        ? "Generate and review a follow-up draft; nothing should be sent automatically."
        : sentEvent
          ? "Keep the conversation in awaiting-reply state and capture the lead reply when it arrives."
          : "Create the first reviewed outreach draft from the selected lead and account context.";
  const stage = latestReply && !currentDraft ? "needs response" : currentDraft ? "draft ready" : followupDue ? "follow-up due" : sentEvent ? "awaiting reply" : "needs outreach";
  const role = clean(lead.jobTitle || "Role not set");
  const relationshipContext = leadRelationshipContext(lead);
  const latestEventText = latestEvent ? describeLeadEvent(latestEvent) : "no timeline event recorded";
  const answer = persian
    ? asksIdentity
      ? `${clean(lead.name)}، ${role} در ${company} است. زمینه ثبت‌شده در CRM: ${relationshipContext}. مرحله فعلی گفت‌وگو: ${stageFa(stage)}. آخرین رویداد: ${eventFa(latestEventText)}. گام پیشنهادی بعدی: ${recommendationFa(recommended)} هیچ رکوردی تغییر نکرد و هیچ پیامی ارسال نشد.`
      : asksLatestStatus
        ? `وضعیت فعلی ${clean(lead.name)}: ${stageFa(stage)}. آخرین رویداد: ${eventFa(latestEventText)}. ${currentDraft ? "یک پیش‌نویس فعال برای بازبینی وجود دارد" : "پیش‌نویس فعالی وجود ندارد"} و ${replies.length} پاسخ لید ثبت شده است. گام بعدی: ${recommendationFa(recommended)} هیچ رکوردی تغییر نکرد و هیچ پیامی ارسال نشد.`
        : asksSummary
          ? `${clean(lead.name)} در ${company}، ${events.length} رویداد گفت‌وگو، ${replies.length} پاسخ لید و ${currentDraft ? "یک پیش‌نویس فعال" : "بدون پیش‌نویس فعال"} دارد. زمینه CRM: ${relationshipContext}. گام بعدی: ${recommendationFa(recommended)} هیچ رکوردی تغییر نکرد و هیچ پیامی ارسال نشد.`
          : `${clean(lead.name)}، ${role} در ${company} است. زمینه CRM: ${relationshipContext}. وضعیت گفت‌وگو ${stageFa(stage)} است؛ آخرین رویداد ${eventFa(latestEventText)} و گام بعدی ${recommendationFa(recommended)} است. هیچ رکوردی تغییر نکرد و هیچ پیامی ارسال نشد.`
    : asksIdentity
      ? `${clean(lead.name)} is ${role} at ${company}. CRM context: ${relationshipContext}. Current conversation stage: ${stage}. Latest event: ${latestEventText}. Recommended next step: ${recommended} No record was changed and no message was sent.`
      : asksLatestStatus
        ? `${clean(lead.name)} is currently ${stage}. Latest event: ${latestEventText}. There ${currentDraft ? "is one active draft awaiting review" : "is no active draft"}, and ${replies.length} lead reply/replies are recorded. Next action: ${recommended} No record was changed and no message was sent.`
        : asksSummary
          ? `${clean(lead.name)} at ${company} has ${events.length} recorded conversation event(s), ${replies.length} lead reply/replies, and ${currentDraft ? "one active draft" : "no active draft"}. CRM context: ${relationshipContext}. Next action: ${recommended} No record was changed and no message was sent.`
          : `${clean(lead.name)} is ${role} at ${company}. CRM context: ${relationshipContext}. The conversation is ${stage}; the latest event is ${latestEventText}. Next action: ${recommended} No record was changed and no message was sent.`;
  return baseAnswer({
    answer,
    entities: [entity("lead", lead.id, lead.name, `${clean(lead.jobTitle || "Role not set")} · ${company}`, "conversations"), ...(lead.primaryCompanyId ? [entity("company", lead.primaryCompanyId, company, "Selected lead account", "companyProfile")] : [])],
    counts: { conversationEvents: events.length, leadReplies: replies.length, activeDrafts: currentDraft ? 1 : 0 },
    recommendations: [recommended, lead.priorityAction && clean(lead.priorityAction) !== recommended ? clean(lead.priorityAction) : "Keep every generated message reviewable before copy or send."].filter(Boolean),
    source_summary: `Selected lead, account, ${context.join(", ") || "stored CRM profile"}. No record was changed and no message was sent.`,
    limitations: missing.length ? [`Missing context: ${missing.join(", ")}. The recommendation stays conservative until those fields are reviewed.`] : [] ,
    actions: [{ type: "open_entity", label: "Keep this conversation open", page: "conversations", entityType: "lead", entityId: lead.id }]
  });
}

function leadRelationshipContext(lead: any) {
  const card = String(lead.p3Card || "");
  const snapshot = String(lead.p3Snapshot || "");
  const persona = labeledValue(card, "Persona") || labeledValue(card, "Best Angle") || labeledValue(snapshot, "Executive Summary");
  return truncate(safeNarrative(persona || lead.contactCategory || lead.messageType || "Stored profile context is limited"), 220);
}

function labeledValue(value: string, label: string) {
  const match = value.match(new RegExp(`(?:^|\\n)${label}:\\s*([^\\n]+)`, "i"));
  return clean(match?.[1] || "");
}

function safeNarrative(value: string) {
  return clean(value).replace(/[{}\[\]"]/g, "").replace(/\[object Object\]/gi, "Content unavailable");
}

function describeLeadEvent(event: any) {
  const type = clean(String(event.type || "event").replace(/_/g, " "));
  const channel = clean(event.channel || "internal");
  const status = clean(event.status || "recorded");
  return `${type} via ${channel} (${status})`;
}

function stageFa(stage: string) {
  return ({ "needs response": "نیازمند پاسخ", "draft ready": "پیش‌نویس آماده بازبینی", "follow-up due": "پیگیری سررسیدشده", "awaiting reply": "در انتظار پاسخ", "needs outreach": "نیازمند شروع اوتریچ" } as Record<string, string>)[stage] || stage;
}

function eventFa(value: string) {
  return value.replace("no timeline event recorded", "هنوز رویدادی ثبت نشده").replace(" via ", " از کانال ").replace("recorded", "ثبت‌شده").replace("message copied", "کپی پیام").replace("lead reply", "پاسخ لید").replace("outreach draft", "پیش‌نویس اوتریچ");
}

function recommendationFa(value: string) {
  if (/Prepare a reviewed response/i.test(value)) return "یک پاسخ بازبینی‌پذیر برای آخرین پاسخ لید آماده شود.";
  if (/Review the current/i.test(value)) return "پیش‌نویس فعلی بازبینی و کنترل کیفیت شود و سپس از مسیر تأییدشده همان کانال استفاده شود.";
  if (/Generate and review a follow-up/i.test(value)) return "یک پیگیری قابل بازبینی تولید شود؛ هیچ ارسال خودکاری انجام نشود.";
  if (/awaiting-reply/i.test(value)) return "گفت‌وگو در وضعیت انتظار پاسخ بماند و پاسخ لید هنگام دریافت ثبت شود.";
  if (/Create the first reviewed outreach/i.test(value)) return "اولین پیش‌نویس اوتریچ با استفاده از زمینه لید و شرکت ساخته و بازبینی شود.";
  return value;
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
