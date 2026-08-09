import { AlertTriangle, CalendarDays, ChevronDown, ChevronUp, Clipboard, Crosshair, FileText, History, Mail, MessageSquareReply, Send, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type { Lang } from "../../types/lead";
import type { WorkspaceTimelineItem } from "../../types/battlefieldWorkspace";
import { EmptyState, StatusChip } from "../ui";

export function BattleFieldStream({ items, focusedEventId, lang, leadName, loading, onInspect, onCopy, onMarkSent, onEmail, onReply, onMeeting, onArtifact }: {
  items: WorkspaceTimelineItem[]; lang: Lang; leadName: string; loading: boolean; onInspect: (item: WorkspaceTimelineItem) => void;
  focusedEventId?: number | null;
  onCopy: (item: WorkspaceTimelineItem) => void; onMarkSent: (item: WorkspaceTimelineItem) => void; onEmail: (item: WorkspaceTimelineItem) => void;
  onReply: () => void; onMeeting: () => void; onArtifact: (item: WorkspaceTimelineItem) => void;
}) {
  const fa = lang === "fa"; const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const toggle = (id: number) => setExpanded((current) => { const next = new Set(current); next.has(id) ? next.delete(id) : next.add(id); return next; });
  if (loading) return <div className="bfStreamState"><History className="spin" size={17} />{fa ? "در حال خواندن Timeline…" : "Reading Timeline…"}</div>;
  if (!items.length) return <div className="bfStreamEmpty"><EmptyState title={fa ? "هنوز فعالیتی ثبت نشده است" : "No BattleField activity yet"} description={fa ? "Context اضافه کنید، رویدادی ثبت کنید، یا هر زمان آماده بودید غنی‌سازی را صریحاً درخواست کنید." : "Add context, record an event, or explicitly request enrichment when you are ready."} /></div>;
  return <ol className="bfChatStream" aria-label={fa ? "Timeline یکپارچه" : "Unified Timeline"}>{items.map((item) => {
    const message = ["outreach", "reply", "follow_up"].includes(item.category);
    const inbound = message && (item.direction === "inbound" || item.category === "reply");
    const actor = inbound ? leadName : message ? (fa ? "شما" : "You") : operationalLabel(item.category, fa);
    const long = (item.content || item.summary).length > 360; const open = expanded.has(item.id);
    if (message) return <li key={item.id} className={`bfMessage ${inbound ? "inbound" : "outbound"} ${focusedEventId === item.id ? "bfTimelineFocused" : ""}`} data-event-id={item.id}><article>
      <header><b>{actor}</b><span>{channelLabel(item.channel)} · {formatDate(item.occurredAt, lang)}</span></header>{item.title && <strong>{item.title}</strong>}
      <p className={long && !open ? "collapsed" : ""}>{item.content || item.summary}</p>{long && <button className="bfExpand" onClick={() => toggle(item.id)}>{open ? <ChevronUp size={13} /> : <ChevronDown size={13} />}{open ? (fa ? "بستن" : "Collapse") : (fa ? "نمایش کامل" : "Expand")}</button>}
      <footer><StatusChip status={item.state} />{item.qualityStatus !== "not_checked" && <StatusChip status={item.qualityStatus} />}<time>{formatDate(item.occurredAt, lang)}</time></footer>
      <div className="bfMessageActions"><button onClick={() => onInspect(item)}>{fa ? "جزئیات" : "Details"}</button>{inbound && <button onClick={onReply}><MessageSquareReply size={13} />{fa ? "ثبت پاسخ دیگر" : "Record reply"}</button>}{!inbound && ["linkedin", "whatsapp"].includes(normalizeChannel(item.channel)) && <button onClick={() => onCopy(item)}><Clipboard size={13} />{normalizeChannel(item.channel) === "linkedin" ? "Copy for LinkedIn" : "Copy for WhatsApp"}</button>}{!inbound && ["linkedin", "whatsapp"].includes(normalizeChannel(item.channel)) && <button onClick={() => onMarkSent(item)}><Send size={13} />{fa ? "علامت‌گذاری ارسال" : "Mark as Sent"}</button>}{!inbound && normalizeChannel(item.channel) === "email" && <button onClick={() => onEmail(item)}><Mail size={13} />Review &amp; Send</button>}</div>
    </article></li>;
    const Icon = item.category === "meeting" ? CalendarDays : item.category === "artifact" ? FileText : item.category === "stage" ? Crosshair : item.actionRequest ? ShieldCheck : AlertTriangle;
    return <li key={item.id} className={`bfOperational bfOperational-${item.category} ${focusedEventId === item.id ? "bfTimelineFocused" : ""}`} data-event-id={item.id}><article><span className="bfOperationalIcon"><Icon size={15} /></span><div><header><b>{item.title}</b><time>{formatDate(item.occurredAt, lang)}</time></header><p>{item.summary}</p><footer><StatusChip status={item.state} />{item.qualityStatus !== "not_checked" && <StatusChip status={item.qualityStatus} />}</footer><div className="bfOperationalActions"><button onClick={() => onInspect(item)}>{fa ? "جزئیات" : "Details"}</button>{item.relatedMeeting && <button onClick={onMeeting}>{fa ? "باز کردن جلسه" : "Open meeting"}</button>}{item.relatedArtifact && <button onClick={() => onArtifact(item)}>{fa ? "باز کردن Artifact" : "Open artifact"}</button>}</div></div></article></li>;
  })}</ol>;
}

function normalizeChannel(value: string) { const text = value.toLowerCase(); return text.includes("mail") ? "email" : text.includes("whats") ? "whatsapp" : text.includes("linked") ? "linkedin" : text; }
function channelLabel(value: string) { const channel = normalizeChannel(value); return channel === "email" ? "Email" : channel === "whatsapp" ? "WhatsApp" : channel === "linkedin" ? "LinkedIn" : value || "Manual"; }
function operationalLabel(category: string, fa: boolean) { if (category === "meeting") return fa ? "جلسه" : "Meeting"; if (category === "artifact") return "Artifact"; if (category === "stage") return fa ? "تغییر مرحله" : "Stage activity"; return fa ? "رویداد سیستم" : "System event"; }
function formatDate(value: string, lang: Lang) { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en", { dateStyle: "medium", timeStyle: "short" }).format(date); }
