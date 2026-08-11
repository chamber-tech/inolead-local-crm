import { AlertTriangle, CalendarDays, FileText, History, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { battlefieldWorkspaceApi } from "../api/battlefieldWorkspace.api";
import { timelineCategories, timelineCategoryLabels } from "../api/battlefieldWorkspace.contracts";
import { conversationsApi } from "../api/conversations.api";
import { BattleFieldCompactHeader, BattleFieldComposer, BattleFieldContextDrawer, BattleFieldStream } from "../components/battlefield";
import { GlassModal, SideDrawer, StatusChip } from "../components/ui";
import type { BattleFieldWorkspacePresentation, WorkspaceTimelineCategory, WorkspaceTimelineItem } from "../types/battlefieldWorkspace";
import type { Lang } from "../types/lead";
import type { IntakeSource } from "../types/newBattlefield";
import { messageOf } from "../utils/errors";
import type { ProposalStudioTarget } from "./ProposalStudioPage";
import "../styles/battlefield-workspace.css";

export function BattleFieldWorkspacePage({ battlefieldId, initialFocus, onFocusConsumed, lang, onBack, onOpenWorkspace, onOpenLead, onOpenCompany,
  onOpenConversation, onOpenMeetings, onOpenArtifact, onNewBattlefield }: {
  battlefieldId: number; lang: Lang; onBack: () => void; onOpenWorkspace: (id: number) => void;
  initialFocus?: { kind: "event" | "meeting" | "artifact" | "action_request"; id: number };
  onFocusConsumed?: () => void;
  onOpenLead: (id: number) => void; onOpenCompany: (id: number) => void;
  onOpenConversation: (leadId: number, intent?: "reply" | "followUp" | "viewConversation") => void;
  onOpenMeetings: () => void; onOpenArtifact: (target: ProposalStudioTarget) => void;
  onNewBattlefield: (source: IntakeSource, leadId?: number) => void;
}) {
  const fa = lang === "fa"; const labels = timelineCategoryLabels(lang);
  const [workspace, setWorkspace] = useState<BattleFieldWorkspacePresentation | null>(null);
  const [category, setCategory] = useState<WorkspaceTimelineCategory>("all");
  const [selectedEvent, setSelectedEvent] = useState<WorkspaceTimelineItem | null>(null);
  const [contextOpen, setContextOpen] = useState(false);
  const [loading, setLoading] = useState(true); const [timelineLoading, setTimelineLoading] = useState(false);
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [replyOpen, setReplyOpen] = useState(false); const [replyBody, setReplyBody] = useState(""); const [replyChannel, setReplyChannel] = useState("email");
  const [emailEvent, setEmailEvent] = useState<WorkspaceTimelineItem | null>(null); const [emailConfirmed, setEmailConfirmed] = useState(false);
  const [busy, setBusy] = useState(false); const stream = useRef<HTMLDivElement>(null);
  const [focusedEventId, setFocusedEventId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await battlefieldWorkspaceApi.get(battlefieldId); setWorkspace(result); setCategory("all"); }
    catch (reason) { setWorkspace(null); setError(messageOf(reason, fa ? "فضای کاری بارگذاری نشد." : "Workspace could not be loaded.")); }
    finally { setLoading(false); }
  }, [battlefieldId, fa]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!workspace || !stream.current) return;
    const key = `inolead-battlefield-scroll-${battlefieldId}`; const node = stream.current;
    requestAnimationFrame(() => { node.scrollTop = Number(sessionStorage.getItem(key) || 0); });
    return () => sessionStorage.setItem(key, String(node.scrollTop));
  }, [battlefieldId, workspace?.battlefield.id]);
  useEffect(() => {
    if (!workspace || !initialFocus) return;
    let eventId = initialFocus.kind === "event" ? initialFocus.id : null;
    if (initialFocus.kind === "meeting") eventId = workspace.meetings.find((item) => item.id === initialFocus.id)?.sourceEventId || null;
    if (initialFocus.kind === "artifact") eventId = workspace.artifacts.find((item) => item.id === initialFocus.id)?.sourceEventId || null;
    if (initialFocus.kind === "action_request") eventId = workspace.timeline.items.find((item) => item.actionRequest?.id === initialFocus.id)?.id || null;
    const item = eventId ? workspace.timeline.items.find((value) => value.id === eventId) : undefined;
    if (item) {
      setFocusedEventId(item.id); setSelectedEvent(item);
      requestAnimationFrame(() => stream.current?.querySelector<HTMLElement>(`[data-event-id="${item.id}"]`)?.scrollIntoView({ block: "center" }));
    } else {
      setContextOpen(true);
      setNotice(fa ? `BattleField دقیق باز شد؛ ${initialFocus.kind} #${initialFocus.id} در Context قابل بررسی است.` : `The exact BattleField is open; ${initialFocus.kind} #${initialFocus.id} is available in context.`);
    }
    onFocusConsumed?.();
  }, [workspace, initialFocus, fa, onFocusConsumed]);

  async function changeCategory(next: WorkspaceTimelineCategory) {
    if (!workspace || timelineLoading || next === category) return;
    setCategory(next); setTimelineLoading(true); setError("");
    try { const timeline = await battlefieldWorkspaceApi.timeline(battlefieldId, next); setWorkspace({ ...workspace, timeline }); }
    catch (reason) { setError(messageOf(reason)); } finally { setTimelineLoading(false); }
  }
  async function changePage(offset: number) {
    if (!workspace || timelineLoading) return; setTimelineLoading(true); setError("");
    try { const timeline = await battlefieldWorkspaceApi.timeline(battlefieldId, category, offset); setWorkspace({ ...workspace, timeline }); }
    catch (reason) { setError(messageOf(reason)); } finally { setTimelineLoading(false); }
  }
  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true); setError(""); setNotice("");
    try { await action(); setNotice(success); await load(); } catch (reason) { setError(messageOf(reason)); } finally { setBusy(false); }
  }
  function requireReviewed(item: WorkspaceTimelineItem) {
    if (item.state !== "reviewed" || item.qualityStatus === "blocked") {
      setError(fa ? "این پیش‌نویس باید ابتدا در مسیر موجود بازبینی کیفیت شود." : "Use the existing quality review path before delivery.");
      return false;
    }
    return true;
  }
  async function copyMessage(item: WorkspaceTimelineItem) {
    if (!requireReviewed(item)) return;
    await run(async () => { await conversationsApi.recordCopy(item.id); await navigator.clipboard.writeText(item.content || item.summary); }, fa ? "متن کپی شد؛ ارسال همچنان دستی است." : "Copied. Delivery remains manual.");
  }
  function markSent(item: WorkspaceTimelineItem) {
    if (!requireReviewed(item)) return;
    const confirmed = window.confirm(fa ? "تأیید می‌کنید این پیام به‌صورت دستی ارسال شده است؟" : "Confirm that this message was sent manually?");
    if (confirmed) void run(() => conversationsApi.markSent(item.id, "manual"), fa ? "ارسال دستی ثبت شد." : "Manual delivery recorded.");
  }
  function requestEmail(item: WorkspaceTimelineItem) {
    if (!requireReviewed(item)) return;
    if (!workspace?.battlefield.lead.email) { setError(fa ? "ایمیل تأییدشده‌ای برای این لید ثبت نشده است." : "No recipient email is recorded for this Lead."); return; }
    setEmailEvent(item); setEmailConfirmed(false);
  }
  function confirmEmail() {
    if (!workspace || !emailEvent || !emailConfirmed || !workspace.battlefield.lead.email) return;
    const item = emailEvent; setEmailEvent(null); setEmailConfirmed(false);
    void run(async () => { await conversationsApi.sendGmail(workspace.battlefield.lead.email!, item.title || `InoLead conversation with ${workspace.battlefield.lead.label}`, item.content || item.summary); await conversationsApi.markSent(item.id, "gmail"); }, fa ? "ایمیل پس از تأیید ارسال و ثبت شد." : "Email sent after confirmation and recorded.");
  }
  function captureReply() {
    if (!workspace || !replyBody.trim()) return; const body = replyBody.trim(); setReplyOpen(false); setReplyBody("");
    void run(() => conversationsApi.captureReply(workspace.battlefield.lead.id, body, replyChannel), fa ? "پاسخ ورودی ثبت شد." : "Inbound reply recorded.");
  }
  function openArtifact(itemOrId: WorkspaceTimelineItem | number) {
    if (!workspace) return; const sourceEventId = typeof itemOrId === "number" ? workspace.artifacts.find((item) => item.id === itemOrId)?.sourceEventId || null : itemOrId.id;
    onOpenArtifact({ leadId: workspace.battlefield.lead.id, companyId: workspace.battlefield.company.id, meetingId: typeof itemOrId === "number" ? null : itemOrId.relatedMeeting?.id || null, sourceEventId });
  }

  if (loading) return <div className="bfWorkspaceState"><RefreshCw className="spin" size={18} />{fa ? "در حال بارگذاری BattleField…" : "Loading BattleField…"}</div>;
  if (!workspace) return <section className="bfWorkspaceError"><AlertTriangle size={28} /><h1>{fa ? "BattleField قابل باز شدن نیست" : "BattleField unavailable"}</h1><p>{error}</p><div><button onClick={onBack}>{fa ? "صف بازبینی" : "Review Queue"}</button><button onClick={() => void load()}>{fa ? "تلاش دوباره" : "Retry"}</button></div><small>{fa ? "هویت جایگزین حدس زده نشد." : "No replacement identity was guessed."}</small></section>;

  const page = workspace.timeline.page;
  return <div className="battlefieldWorkspace">
    <BattleFieldCompactHeader workspace={workspace} lang={lang} onContext={() => setContextOpen(true)} onRefresh={() => void load()} onReview={onBack} onLead={() => onOpenLead(workspace.battlefield.lead.id)} onCompany={() => onOpenCompany(workspace.battlefield.company.id)} />
    {Object.values(workspace.availability).some((value) => value !== "available") && <div className="bfPartial" role="status"><AlertTriangle size={14} />{fa ? "بخشی از Context ثانویه در دسترس نیست؛ جریان اصلی همچنان خواندنی است." : "Some secondary context is unavailable; the primary stream remains readable."}</div>}
    {error && <div className="bfNotice error" role="alert">{error}</div>}{notice && <div className="bfNotice" role="status">{notice}</div>}
    <section className="bfChatSurface">
      <div className="bfStreamToolbar"><span><History size={14} />{page.total} {fa ? "رویداد ذخیره‌شده" : "stored events"}</span><nav aria-label={fa ? "فیلتر Timeline" : "Timeline filters"}>{timelineCategories.map((item) => <button className={category === item ? "active" : ""} key={item} onClick={() => void changeCategory(item)} disabled={timelineLoading}>{labels[item]}</button>)}</nav></div>
      <div className="bfStreamScroll" ref={stream}><BattleFieldStream items={workspace.timeline.items} focusedEventId={focusedEventId} lang={lang} leadName={workspace.battlefield.lead.label} loading={timelineLoading} onInspect={setSelectedEvent} onCopy={(item) => void copyMessage(item)} onMarkSent={markSent} onEmail={requestEmail} onReply={() => setReplyOpen(true)} onMeeting={onOpenMeetings} onArtifact={openArtifact} /></div>
      {page.total > page.limit && <div className="bfPager"><button disabled={timelineLoading || page.offset === 0} onClick={() => void changePage(Math.max(0, page.offset - page.limit))}>{fa ? "قبلی" : "Previous"}</button><span>{page.offset + 1}–{Math.min(page.offset + workspace.timeline.items.length, page.total)} / {page.total}</span><button disabled={timelineLoading || !page.hasMore} onClick={() => void changePage(page.offset + page.limit)}>{fa ? "بعدی" : "Next"}</button></div>}
      <BattleFieldComposer lang={lang} onRecordReply={() => setReplyOpen(true)} onNewBattlefield={(source)=>onNewBattlefield(source,workspace.battlefield.lead.id)} />
    </section>

    <BattleFieldContextDrawer open={contextOpen} workspace={workspace} lang={lang} onClose={() => setContextOpen(false)} onLead={() => { setContextOpen(false); onOpenLead(workspace.battlefield.lead.id); }} onCompany={() => { setContextOpen(false); onOpenCompany(workspace.battlefield.company.id); }} onMeeting={onOpenMeetings} onArtifact={openArtifact} onBattlefield={onOpenWorkspace} onReview={onBack} />
    <SideDrawer open={Boolean(selectedEvent)} onClose={() => setSelectedEvent(null)} title={selectedEvent?.title || (fa ? "جزئیات رویداد" : "Event detail")} summary={fa ? "رویداد ذخیره‌شده در Communication Events" : "Stored Communication Event"} className="bfEventDrawer">{selectedEvent && <EventDetail item={selectedEvent} lang={lang} onMeeting={onOpenMeetings} onArtifact={() => openArtifact(selectedEvent)} onConversation={() => onOpenConversation(workspace.battlefield.lead.id)} />}</SideDrawer>
    <GlassModal open={replyOpen} onClose={() => !busy && setReplyOpen(false)} title={fa ? "ثبت پاسخ ورودی" : "Record inbound reply"} summary={fa ? "این اقدام یک Communication Event واقعی ایجاد می‌کند." : "This explicitly creates a Communication Event."}><div className="bfReplyForm"><label>{fa ? "کانال" : "Channel"}<select value={replyChannel} onChange={(event) => setReplyChannel(event.target.value)}><option value="email">Email</option><option value="linkedin">LinkedIn</option><option value="whatsapp">WhatsApp</option><option value="manual">Manual</option></select></label><label>{fa ? "متن پاسخ" : "Reply content"}<textarea rows={6} value={replyBody} onChange={(event) => setReplyBody(event.target.value)} /></label><div><button onClick={() => setReplyOpen(false)}>{fa ? "لغو" : "Cancel"}</button><button className="primary" disabled={busy || !replyBody.trim()} onClick={captureReply}>{fa ? "ثبت پاسخ" : "Record reply"}</button></div></div></GlassModal>
    <GlassModal open={Boolean(emailEvent)} onClose={() => !busy && setEmailEvent(null)} title="Review & Send" summary={fa ? "Gmail فقط پس از تأیید صریح اجرا می‌شود." : "Gmail runs only after explicit confirmation."}>{emailEvent && <div className="bfEmailReview"><dl><div><dt>{fa ? "گیرنده" : "To"}</dt><dd>{workspace.battlefield.lead.email}</dd></div><div><dt>{fa ? "موضوع" : "Subject"}</dt><dd>{emailEvent.title}</dd></div></dl><article>{emailEvent.content || emailEvent.summary}</article><label><input type="checkbox" checked={emailConfirmed} onChange={(event) => setEmailConfirmed(event.target.checked)} />{fa ? "گیرنده، موضوع و متن را بازبینی کردم و ارسال Gmail را تأیید می‌کنم." : "I reviewed the recipient, subject, and body and confirm Gmail send."}</label><div><button onClick={() => setEmailEvent(null)}>{fa ? "لغو" : "Cancel"}</button><button className="primary" disabled={!emailConfirmed || busy} onClick={confirmEmail}>{busy ? (fa ? "در حال ارسال…" : "Sending…") : (fa ? "تأیید و ارسال" : "Confirm & Send")}</button></div></div>}</GlassModal>
  </div>;
}

function EventDetail({ item, lang, onMeeting, onArtifact, onConversation }: { item: WorkspaceTimelineItem; lang: Lang; onMeeting: () => void; onArtifact: () => void; onConversation: () => void }) {
  const fa = lang === "fa";
  return <div className="bfEventDetail"><div><StatusChip status={item.category} /><StatusChip status={item.state} /><StatusChip status={item.qualityStatus} /></div><dl><div><dt>{fa ? "زمان" : "Timestamp"}</dt><dd>{formatDate(item.occurredAt, lang)}</dd></div><div><dt>{fa ? "کانال" : "Channel"}</dt><dd>{item.channel || "Not recorded"}</dd></div><div><dt>{fa ? "عامل" : "Actor"}</dt><dd>{item.actorLabel}</dd></div><div><dt>{fa ? "منشأ" : "Provenance"}</dt><dd>{item.provenance}</dd></div></dl>{item.content && <article>{item.content}</article>}<footer><button onClick={onConversation}>{fa ? "سطح سازگاری Conversations" : "Conversation compatibility surface"}</button>{item.relatedMeeting && <button onClick={onMeeting}><CalendarDays size={14} />{fa ? "جلسه" : "Meeting"}</button>}{item.relatedArtifact && <button onClick={onArtifact}><FileText size={14} />Artifact</button>}</footer></div>;
}
function formatDate(value: string, lang: Lang) { const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en", { dateStyle: "medium", timeStyle: "short" }).format(date); }
