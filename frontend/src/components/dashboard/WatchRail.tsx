import { AlertTriangle, Building2, CalendarClock, ChevronRight, MessageSquareWarning, TimerReset } from "lucide-react";
import { FloatingWidget, StatusChip } from "../ui";
import type { CriticalAction, DashboardBrief, DashboardCommandCenter, ImportantEvent } from "../../types/dashboard";

type WatchItem = { id: string; title: string; reason: string; action: string; tone: "risk" | "meeting" | "message" | "company" | "followup"; detail: DashboardBrief | CriticalAction | ImportantEvent };

export function WatchRail({ data, language, onOpen }: { data: DashboardCommandCenter; language: "fa" | "en"; onOpen: (item: WatchItem) => void }) {
  const isFa = language === "fa";
  const items = buildWatchItems(data, isFa).slice(0, 3);
  if (!items.length) return null;
  return <FloatingWidget className="watchRail" eyebrow={isFa ? "ریسک و آینده" : "Risk / Future watch"} title={isFa ? "موارد قابل توجه" : "Watch now"}>
    <div className="watchList">{items.map((item, index) => <button key={item.id} className={`watchItem watchItem-${item.tone} ${index === 0 ? "watchItemPrimary" : ""}`} onClick={() => onOpen(item)}>
      <span className={`watchIcon ${item.tone}`}>{watchIcon(item.tone)}</span>
      <span className="watchCopy"><span className="watchType">{watchType(item.tone, isFa)}</span><strong>{item.title}</strong><small>{item.reason}</small><em>{item.action}</em></span>
      <span className="watchMeta"><StatusChip status={item.tone === "risk" ? (isFa ? "ریسک" : "Risk") : item.tone} /><span className="watchCta">{isFa ? "بازکردن" : "Open"}</span></span>
      <ChevronRight size={15} className="watchChevron" />
    </button>)}</div>
  </FloatingWidget>;
}

export type { WatchItem };

function buildWatchItems(data: DashboardCommandCenter, isFa: boolean): WatchItem[] {
  const relationship = data.relationship_risks.map((brief) => ({
    id: `risk-${brief.id}`, title: brief.title, reason: brief.payload.why_this_matters || brief.summary,
    action: brief.payload.next_action || brief.payload.recommended_action || (isFa ? "مسیر ارتباط را بررسی کنید" : "Review relationship path"), tone: "risk" as const, detail: brief
  }));
  const meetings = data.upcoming_important_events.map((event) => {
    const prepBrief = event.prep_brief_id ? data.meeting_prep_queue.find((brief) => brief.id === event.prep_brief_id) : undefined;
    return {
      id: `meeting-${event.id}`, title: event.title || (isFa ? "جلسه‌ی پیش رو" : "Upcoming meeting"),
      reason: [event.name, formatDate(event.startsAt, isFa)].filter(Boolean).join(" · "),
      action: prepBrief ? (isFa ? "بریف جلسه را باز کنید" : "Open meeting brief") : (isFa ? "بریف جلسه هنوز ساخته نشده" : "Prep brief not generated"),
      tone: "meeting" as const, detail: prepBrief || event
    };
  });
  const messages = data.message_improvement_queue.filter((brief) => ["critical", "high"].includes(brief.priority)).map((brief) => ({
    id: `message-${brief.id}`, title: brief.payload.lead_name || brief.title,
    reason: brief.payload.current_message_weakness || brief.summary,
    action: isFa ? "پیام را بهبود دهید" : "Improve message", tone: "message" as const, detail: brief
  }));
  const followups = ((data.daily_brief?.payload.followups_due as CriticalAction[] | undefined) || []).map((action, index) => ({
    id: `followup-${action.leadId || index}`, title: action.name || (isFa ? "پیگیری عقب‌افتاده" : "Overdue follow-up"),
    reason: action.dueDate ? `${isFa ? "موعد" : "Due"}: ${action.dueDate}` : (isFa ? "پنجره پاسخ تمام شده است" : "Response window has elapsed"),
    action: action.next_action || (isFa ? "پیگیری را بررسی کنید" : "Review follow-up"), tone: "followup" as const, detail: action
  }));
  const companies = data.strategic_company_watch.slice(0, 1).map((brief) => ({
    id: `company-${brief.id}`, title: `${isFa ? "فرصت جدید" : "New Opportunity"}: ${brief.payload.company_name || brief.title}`,
    reason: brief.payload.main_opportunity as string || brief.summary,
    action: brief.payload.next_company_action || (isFa ? "ورود به اکانت را بررسی کنید" : "Review account entry"), tone: "company" as const, detail: brief
  }));
  const meetingPrep = data.meeting_prep_queue.slice(0, 1).map((brief) => ({
    id: `meeting-prep-${brief.id}`, title: brief.payload.lead_name || brief.title,
    reason: brief.payload.context || brief.summary,
    action: brief.payload.next_action || (isFa ? "بریف جلسه را آماده کنید" : "Prepare the meeting brief"), tone: "meeting" as const, detail: brief
  }));
  const ordered: Array<WatchItem | undefined> = [relationship[0], meetings[0] || meetingPrep[0], companies[0] || followups[0], messages[0], relationship[1]];
  return ordered.filter((item): item is WatchItem => Boolean(item));
}

function watchType(tone: WatchItem["tone"], isFa: boolean) {
  if (tone === "risk") return isFa ? "ریسک ارتباط" : "Relationship risk";
  if (tone === "meeting") return isFa ? "جلسه‌ی پیش رو" : "Upcoming meeting";
  if (tone === "company") return isFa ? "فرصت جدید" : "New opportunity";
  if (tone === "followup") return isFa ? "پیگیری" : "Follow-up";
  return isFa ? "بهبود پیام" : "Message quality";
}

function watchIcon(tone: WatchItem["tone"]) {
  if (tone === "risk") return <AlertTriangle size={16} />;
  if (tone === "meeting") return <CalendarClock size={16} />;
  if (tone === "message") return <MessageSquareWarning size={16} />;
  if (tone === "followup") return <TimerReset size={16} />;
  return <Building2 size={16} />;
}

function formatDate(value: string | undefined, isFa: boolean) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(isFa ? "fa-IR" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
