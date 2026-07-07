import { Building2, CalendarPlus, ExternalLink, Info, Users } from "lucide-react";
import { GlassModal, PriorityChip, RiskChip, StatusChip } from "../ui";
import type { CriticalAction, DashboardBrief, ImportantEvent } from "../../types/dashboard";
import type { WatchItem } from "./WatchRail";

type Selection = DashboardBrief | CriticalAction | ImportantEvent | WatchItem;

export function BriefDetailModal({ selected, language, onClose, onOpenLead, onSchedule }: {
  selected: Selection | null;
  language: "fa" | "en";
  onClose: () => void;
  onOpenLead: (id: number) => void;
  onSchedule: () => void;
}) {
  const isFa = language === "fa";
  const value = unwrap(selected);
  const brief = isBrief(value) ? value : null;
  const event = isEvent(value) ? value : null;
  const action = !brief && !event ? value as CriticalAction : null;
  const payload = brief?.payload || {};
  const leadId = brief?.entity_type === "lead" ? brief.entity_id : event?.leadId || action?.lead_id || action?.leadId;
  const title = brief?.title || event?.title || action?.title || action?.name || (isFa ? "جزئیات اقدام" : "Action details");
  const summary = brief?.summary || action?.reason || action?.next_action || (event ? [event.name, event.startsAt].filter(Boolean).join(" · ") : "");
  const rows = brief ? detailRows(payload, isFa) : event ? eventRows(event, isFa) : action ? actionRows(action, isFa) : [];
  const knownLeads = objectArray(payload.known_leads);
  const contactedLeads = objectArray(payload.contacted_leads);
  const pendingMessages = objectArray(payload.pending_messages);
  const bestEntry = objectValue(payload.best_entry_person);
  const questions = stringArray(payload.key_questions);
  const entityContext = brief ? briefEntity(brief, payload, isFa) : action ? actionEntity(action, isFa) : "";
  return <GlassModal
    open={Boolean(selected)}
    onClose={onClose}
    title={title}
    summary={summary}
    className="dashboardDetailModal"
    actions={brief && <><PriorityChip level={brief.priority} /><StatusChip status={brief.status} /></>}
  >
    {entityContext && <div className="detailEntityContext"><Info size={15} /><span>{entityContext}</span></div>}
    {!entityContext && (brief || action) && <div className="detailEntityContext muted"><Info size={15} /><span>{isFa ? "زمینه‌ی موجودیت برای این اقدام کامل نیست." : "This action needs clearer entity context."}</span></div>}
    {brief?.payload.risk && <div className="detailRisk"><RiskChip risk={brief.payload.risk} severity={brief.severity} /></div>}
    <div className="briefDetailRows">{rows.map((row) => <section key={row.label}><span>{row.label}</span><p>{row.value}</p></section>)}</div>
    {brief?.brief_type === "relationship_risk" && <section className="relationshipPathDetail">
      <header><Building2 size={17} /><div><span>{isFa ? "مسیر ارتباط اکانت" : "Account relationship path"}</span><h3>{stringValue(payload.company_name) || (isFa ? "شرکت ثبت نشده" : "Company not recorded")}</h3></div></header>
      <div className="relationshipCounts"><span><b>{knownLeads.length}</b>{isFa ? "لید شناخته‌شده" : "known leads"}</span><span><b>{contactedLeads.length}</b>{isFa ? "تماس‌گرفته" : "contacted"}</span><span><b>{contactedLeads.filter((lead) => Boolean(lead.replied)).length}</b>{isFa ? "پاسخ‌داده" : "replied"}</span><span><b>{pendingMessages.length}</b>{isFa ? "پیام در انتظار" : "pending messages"}</span></div>
      {stringValue(payload.recommended_action) && <p className="relationshipRecommendation"><b>{isFa ? "اقدام پیشنهادی" : "Recommended action"}</b>{stringValue(payload.recommended_action)}</p>}
      <div className="relationshipLeadList">{knownLeads.map((lead, index) => <div key={String(lead.id || index)}><Users size={14} /><span><strong>{String(lead.name || (isFa ? "لید بدون نام" : "Unnamed lead"))}</strong><small>{[lead.role, lead.status].filter(Boolean).join(" · ")}</small></span>{Boolean(lead.id) ? <button onClick={() => onOpenLead(Number(lead.id))}>{isFa ? "بازکردن" : "Open"}</button> : null}</div>)}</div>
    </section>}
    {brief?.brief_type === "company_entry" && <section className="companyOpportunityDetail">
      <header><Building2 size={17} /><div><span>{isFa ? "فرصت شرکت" : "Company opportunity"}</span><h3>{stringValue(payload.company_name) || brief.title}</h3></div></header>
      {bestEntry && <p><b>{isFa ? "بهترین شخص ورود" : "Best entry person"}</b>{[bestEntry.name, bestEntry.role].filter(Boolean).join(" · ")}</p>}
      {knownLeads.length > 0 && <p><b>{isFa ? "لیدهای شناخته‌شده" : "Known leads"}</b>{knownLeads.map((lead) => lead.name).filter(Boolean).join(", ")}</p>}
    </section>}
    {questions.length > 0 && <section className="meetingQuestions"><span>{isFa ? "سوال‌های کلیدی" : "Key questions"}</span><ul>{questions.map((question) => <li key={question}>{question}</li>)}</ul></section>}
    {event && !event.prep_brief_id && <section className="missingPrepBrief"><Info size={16} /><div><strong>{isFa ? "بریف جلسه هنوز ساخته نشده است" : "Meeting prep brief is not generated yet"}</strong><p>{isFa ? "فعلاً می‌توانید جلسه یا لید مرتبط را باز کنید." : "You can still open the meeting workflow or linked lead."}</p></div><button disabled>{isFa ? "تولید بریف" : "Generate prep brief"}</button></section>}
    {!rows.length && <p className="detailFallback">{summary || (isFa ? "اطلاعات تکمیلی برای این اقدام ثبت نشده است." : "No additional detail is available for this action.")}</p>}
    {brief && <div className="detailFreshness"><span>{isFa ? "تولید" : "Generated"}: {formatDateTime(brief.generated_at, isFa)}</span><span>{isFa ? "مدل" : "Model"}: {brief.model}</span><span>{brief.source_hash ? (isFa ? "منبع متصل" : "Source linked") : (isFa ? "هش منبع موجود نیست" : "No source hash")}</span></div>}
    <footer className="detailActions">
      {leadId && <button className="primary" onClick={() => onOpenLead(leadId)}><ExternalLink size={16} />{isFa ? "بازکردن لید" : "Open lead"}</button>}
      <button onClick={onSchedule}><CalendarPlus size={16} />{event ? (isFa ? "بازکردن جلسات" : "Open meetings") : (isFa ? "برنامه‌ریزی جلسه" : "Schedule meeting")}</button>
    </footer>
  </GlassModal>;
}

function unwrap(selected: Selection | null): DashboardBrief | CriticalAction | ImportantEvent | null {
  if (selected && "detail" in selected) return selected.detail;
  return selected;
}

function isBrief(value: DashboardBrief | CriticalAction | ImportantEvent | null): value is DashboardBrief {
  return Boolean(value && "brief_type" in value);
}

function isEvent(value: DashboardBrief | CriticalAction | ImportantEvent | null): value is ImportantEvent {
  return Boolean(value && "id" in value && ("startsAt" in value || "prep_brief_id" in value) && !("brief_type" in value));
}

function detailRows(payload: DashboardBrief["payload"], isFa: boolean) {
  const candidates = [
    [isFa ? "چرا مهم است" : "Why this matters", payload.why_this_matters || payload.why_this_lead_matters || payload.context],
    [isFa ? "بهترین زاویه" : "Best angle", payload.best_angle || payload.recommended_angle || payload.recommended_entry_strategy],
    [isFa ? "این را بگویید" : "Say this", payload.say_this],
    [isFa ? "از این پرهیز کنید" : "Avoid this", payload.avoid_this],
    [isFa ? "اقدام بعدی" : "Next action", payload.next_action || payload.recommended_action || payload.next_company_action || payload.suggested_improvement],
    [isFa ? "دارایی موردنیاز" : "Asset needed", payload.asset_needed],
    [isFa ? "خروجی مطلوب" : "Desired outcome", payload.desired_outcome],
    [isFa ? "گام بعد از جلسه" : "Next step after meeting", stringValue(payload.next_step_after_meeting)],
    [isFa ? "پیشنهاد مناسب" : "Recommended offer", stringValue(payload.what_to_offer)],
    [isFa ? "انجام ندهید" : "Do not do", stringValue(payload.do_not_do) || stringValue(payload.what_not_to_offer)],
    [isFa ? "نوع ریسک" : "Risk type", stringValue(payload.risk_type)],
    [isFa ? "اطمینان" : "Confidence", payload.confidence]
  ];
  return candidates.filter((item): item is [string, string] => typeof item[1] === "string" && Boolean(item[1].trim())).map(([label, value]) => ({ label, value }));
}

function actionRows(action: CriticalAction, isFa: boolean) {
  const rows = [
    [isFa ? "شخص / شرکت" : "Lead / company", [action.name, action.company].filter(Boolean).join(" · ")],
    [isFa ? "چرا اکنون" : "Why now", action.reason],
    [isFa ? "اقدام پیشنهادی" : "Suggested action", action.next_action],
    [isFa ? "مهلت" : "Deadline", action.dueDate]
  ];
  return rows.filter((item): item is [string, string] => typeof item[1] === "string" && Boolean(item[1].trim())).map(([label, value]) => ({ label, value }));
}

function eventRows(event: ImportantEvent, isFa: boolean) {
  return [
    { label: isFa ? "لید" : "Lead", value: event.name || (isFa ? "جلسه به لید متصل نیست" : "Meeting is not linked to a lead") },
    { label: isFa ? "زمان جلسه" : "Meeting time", value: formatDateTime(event.startsAt || "", isFa) }
  ].filter((row) => Boolean(row.value));
}

function briefEntity(brief: DashboardBrief, payload: DashboardBrief["payload"], isFa: boolean) {
  const name = stringValue(payload.lead_name) || stringValue(payload.company_name);
  if (name) return `${brief.entity_type}: ${name}`;
  const titleEntity = brief.title.includes(":") ? brief.title.split(":").slice(1).join(":").trim() : "";
  if (titleEntity) return `${brief.entity_type}: ${titleEntity}`;
  return brief.entity_id ? `${brief.entity_type} #${brief.entity_id}` : (brief.entity_type === "daily" ? (isFa ? "بریف روزانه" : "Daily brief") : "");
}

function actionEntity(action: CriticalAction, isFa: boolean) {
  const name = [action.name, action.company].filter(Boolean).join(" · ");
  if (name) return name;
  const id = action.leadId || action.lead_id;
  return id ? `${isFa ? "لید" : "Lead"} #${id}` : "";
}

function objectArray(value: unknown): Array<Record<string, unknown>> {
  return Array.isArray(value) ? value.filter((item): item is Record<string, unknown> => Boolean(item) && typeof item === "object") : [];
}

function objectValue(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function stringArray(value: unknown) { return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && Boolean(item.trim())) : []; }
function stringValue(value: unknown) { return typeof value === "string" ? value : ""; }

function formatDateTime(value: string, isFa: boolean) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(isFa ? "fa-IR" : "en-US", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
