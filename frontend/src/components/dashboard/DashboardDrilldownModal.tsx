import { ArrowUpRight, FileText, Info, MessageSquareWarning, TimerReset } from "lucide-react";
import { EmptyState, PriorityChip, SideDrawer, StatusChip } from "../ui";
import type { CriticalAction, DashboardBrief } from "../../types/dashboard";

export type DashboardDrilldown =
  | { kind: "messages"; items: DashboardBrief[] }
  | { kind: "followups"; items: CriticalAction[] }
  | { kind: "briefs"; items: DashboardBrief[] };

export function DashboardDrilldownModal({ selected, language, onClose, onOpenLead, onOpenBrief }: {
  selected: DashboardDrilldown | null;
  language: "fa" | "en";
  onClose: () => void;
  onOpenLead: (id: number) => void;
  onOpenBrief: (brief: DashboardBrief) => void;
}) {
  const isFa = language === "fa";
  const title = selected?.kind === "messages" ? (isFa ? "پیام‌های نیازمند بهبود" : "Messages to improve")
    : selected?.kind === "followups" ? (isFa ? "پیگیری‌های سررسیدشده" : "Follow-ups due")
      : (isFa ? "بریف‌های فعال" : "Active decision briefs");
  const count = selected?.items.length || 0;
  return <SideDrawer open={Boolean(selected)} onClose={onClose} title={title} summary={`${count} ${isFa ? "مورد در داده‌های فعلی" : "items in current cached data"}`} className="dashboardDrilldownDrawer">
    {selected?.kind === "messages" && <MessageDrilldown items={selected.items} isFa={isFa} onOpenLead={onOpenLead} />}
    {selected?.kind === "followups" && <FollowupDrilldown items={selected.items} isFa={isFa} onOpenLead={onOpenLead} />}
    {selected?.kind === "briefs" && <BriefDrilldown items={selected.items} isFa={isFa} onOpenBrief={onOpenBrief} />}
  </SideDrawer>;
}

function MessageDrilldown({ items, isFa, onOpenLead }: { items: DashboardBrief[]; isFa: boolean; onOpenLead: (id: number) => void }) {
  const categories = messageCategories(items, isFa);
  return <div className="dashboardDrilldownContent">
    <section className="drilldownExplanation">
      <Info size={17} />
      <div><strong>{isFa ? "این عدد چه معنایی دارد؟" : "What this count means"}</strong><p>{isFa ? "پیام‌های موجود یا تولیدشده با قوانین قطعی کیفیت بررسی شده‌اند. این فهرست به معنی لیدهای بدون پیام نیست." : "Existing or generated messages were reviewed by deterministic quality rules. This is not a count of leads with no message."}</p></div>
    </section>
    <div className="drilldownCategoryRail">{categories.map((category) => <div key={category.label}><strong>{category.count}</strong><span>{category.label}</span></div>)}</div>
    <p className="drilldownMicrocopy">{isFa ? "یک پیام ممکن است بیش از یک مشکل داشته باشد؛ اعداد بالا تعداد رخدادهای مشکل هستند." : "One message can have more than one issue; category totals are issue occurrences."}</p>
    <div className="drilldownList">{items.length ? items.map((brief) => {
      const leadId = brief.entity_type === "lead" ? brief.entity_id : null;
      return <article key={brief.id} className="drilldownItem">
        <header><div><span className="drilldownType"><MessageSquareWarning size={14} />{isFa ? "پیام ضعیف" : "Weak message"}</span><h3>{brief.payload.lead_name || brief.title}</h3><small>{brief.payload.company_name || (isFa ? "شرکت ثبت نشده" : "Company not recorded")}</small></div><PriorityChip level={brief.priority} /></header>
        <dl><div><dt>{isFa ? "مشکل فعلی" : "Flagged because"}</dt><dd>{brief.payload.current_message_weakness || brief.summary}</dd></div>{brief.payload.recommended_angle && <div><dt>{isFa ? "زاویه پیشنهادی" : "Recommended angle"}</dt><dd>{brief.payload.recommended_angle}</dd></div>}</dl>
        <footer>{leadId && <><button onClick={() => onOpenLead(leadId)}>{isFa ? "بازکردن لید" : "Open lead"}</button><button className="primary" onClick={() => onOpenLead(leadId)}>{isFa ? "بهبود پیام" : "Improve message"}<ArrowUpRight size={14} /></button></>}</footer>
      </article>;
    }) : <EmptyState title={isFa ? "پیامی نیازمند بهبود نیست" : "No messages need improvement"} description={isFa ? "قوانین فعلی مورد فعالی پیدا نکردند." : "The current deterministic rules found no active item."} />}</div>
  </div>;
}

function FollowupDrilldown({ items, isFa, onOpenLead }: { items: CriticalAction[]; isFa: boolean; onOpenLead: (id: number) => void }) {
  const groups = followupGroups(items, isFa);
  return <div className="dashboardDrilldownContent">
    <section className="drilldownExplanation"><TimerReset size={17} /><div><strong>{isFa ? "چرا این موارد نمایش داده می‌شوند؟" : "Why these items are shown"}</strong><p>{isFa ? "تاریخ پیگیری امروز یا گذشته است، لید آرشیو نشده و هنوز پاسخ ثبت‌شده‌ای مسیر را نبسته است." : "The follow-up date is today or overdue, the lead is active, and no recorded reply has closed the follow-up path."}</p></div></section>
    <div className="drilldownList">{groups.map((group) => group.items.length > 0 && <section className="followupGroup" key={group.label}><header><h3>{group.label}</h3><StatusChip status={String(group.items.length)} /></header>{group.items.map((item, index) => {
      const leadId = item.leadId || item.lead_id;
      return <article className="drilldownItem" key={item.followupId || `${leadId}-${index}`}>
        <header><div><h3>{item.name || (isFa ? "لید بدون نام" : "Unnamed lead")}</h3><small>{item.company || (isFa ? "شرکت ثبت نشده" : "Company not recorded")}</small></div><PriorityChip level={item.priorityLevel || item.priority} /></header>
        <dl className="followupFacts"><div><dt>{isFa ? "موعد" : "Due"}</dt><dd>{formatDate(item.dueDate, isFa)}</dd></div><div><dt>{isFa ? "تاخیر" : "Overdue"}</dt><dd>{overdueLabel(item.dueDate, isFa)}</dd></div><div><dt>{isFa ? "آخرین پیام" : "Last sent"}</dt><dd>{formatDate(item.lastMessageSent, isFa) || (isFa ? "ثبت نشده" : "Not recorded")}</dd></div><div><dt>{isFa ? "آخرین پاسخ" : "Last reply"}</dt><dd>{item.lastAnswer ? compact(item.lastAnswer, 100) : (isFa ? "پاسخی ثبت نشده" : "No reply recorded")}</dd></div></dl>
        <p className="recommendedAction"><b>{isFa ? "اقدام پیشنهادی" : "Recommended action"}</b>{item.next_action || (isFa ? "سابقه اکانت را بررسی و پیگیری را ارسال کنید." : "Review account history and send the follow-up.")}</p>
        <footer>{leadId && <><button onClick={() => onOpenLead(leadId)}>{isFa ? "بازکردن لید" : "Open lead"}</button><button className="primary" onClick={() => onOpenLead(leadId)}>{isFa ? "ارسال پیگیری" : "Send follow-up"}<ArrowUpRight size={14} /></button></>}</footer>
      </article>;
    })}</section>)}</div>
  </div>;
}

function BriefDrilldown({ items, isFa, onOpenBrief }: { items: DashboardBrief[]; isFa: boolean; onOpenBrief: (brief: DashboardBrief) => void }) {
  return <div className="dashboardDrilldownContent">
    <section className="drilldownExplanation"><FileText size={17} /><div><strong>{isFa ? "بریف فعال چیست؟" : "What is an active brief?"}</strong><p>{isFa ? "بریف‌های قطعی و کش‌شده‌ای که هنوز منقضی، رد یا تعلیق نشده‌اند. داشبورد حداکثر آیتم‌های فعال فعلی را نمایش می‌دهد." : "Deterministic cached briefs that are not expired, dismissed, or snoozed. The Dashboard shows the current active subset."}</p></div></section>
    <div className="drilldownList">{items.map((brief) => <button className="briefDrilldownItem" key={brief.id} onClick={() => onOpenBrief(brief)}><span><small>{readableType(brief.brief_type)}</small><strong>{brief.title}</strong><em>{brief.payload.why_this_matters || brief.summary}</em></span><span><PriorityChip level={brief.priority} /><StatusChip status={brief.status} /></span><ArrowUpRight size={15} /></button>)}</div>
  </div>;
}

function messageCategories(items: DashboardBrief[], isFa: boolean) {
  const definitions = [
    { label: isFa ? "متن عمومی" : "Generic", test: /generic|opening sounds/i },
    { label: isFa ? "بدون زمینه شرکت" : "Missing company context", test: /company context/i },
    { label: isFa ? "ارتباط نقش نامشخص" : "Missing role relevance", test: /role relevance/i },
    { label: isFa ? "CTA ضعیف" : "Weak CTA", test: /cta/i },
    { label: isFa ? "بیش از حد طولانی" : "Too long", test: /too long/i }
  ];
  return definitions.map((definition) => ({ label: definition.label, count: items.filter((brief) => definition.test.test(String(brief.payload.current_message_weakness || brief.summary))).length })).filter((item) => item.count > 0);
}

function followupGroups(items: CriticalAction[], isFa: boolean) {
  const today = new Date().toISOString().slice(0, 10);
  return [
    { label: isFa ? "عقب‌افتاده" : "Overdue", items: items.filter((item) => dateKey(item.dueDate) < today) },
    { label: isFa ? "موعد امروز" : "Due today", items: items.filter((item) => dateKey(item.dueDate) === today) },
    { label: isFa ? "پیش رو" : "Upcoming", items: items.filter((item) => dateKey(item.dueDate) > today) }
  ];
}

function dateKey(value?: string) { return value ? value.slice(0, 10) : ""; }

function formatDate(value: string | undefined, isFa: boolean) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(isFa ? "fa-IR" : "en-US", { year: "numeric", month: "short", day: "numeric" });
}

function overdueLabel(value: string | undefined, isFa: boolean) {
  if (!value) return isFa ? "نامشخص" : "Unknown";
  const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86_400_000));
  return days ? `${days} ${isFa ? "روز" : days === 1 ? "day" : "days"}` : (isFa ? "امروز" : "Today");
}

function compact(value: string, length: number) { return value.length > length ? `${value.slice(0, length - 1).trim()}…` : value; }
function readableType(value: string) { return value.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" "); }
