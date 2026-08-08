import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, Building2, CalendarDays, CheckCircle2, ChevronRight,
  Clock3, Crosshair, FileText, Filter, History, Link2, LockKeyhole, MessageSquareText,
  Pin, RefreshCw, ShieldCheck, UserRound } from "lucide-react";
import { battlefieldWorkspaceApi } from "../api/battlefieldWorkspace.api";
import { timelineCategories, timelineCategoryLabels } from "../api/battlefieldWorkspace.contracts";
import type { ProposalStudioTarget } from "./ProposalStudioPage";
import type { Lang } from "../types/lead";
import type { BattleFieldWorkspacePresentation, WorkspaceTimelineCategory, WorkspaceTimelineItem } from "../types/battlefieldWorkspace";
import { EmptyState, SideDrawer, StatusChip } from "../components/ui";
import { messageOf } from "../utils/errors";
import "../styles/battlefield-workspace.css";

type MobilePane = "timeline" | "identity" | "work";

export function BattleFieldWorkspacePage({ battlefieldId, lang, onBack, onOpenLead, onOpenCompany,
  onOpenConversation, onOpenMeetings, onOpenArtifact }: {
  battlefieldId: number;
  lang: Lang;
  onBack: () => void;
  onOpenLead: (id: number) => void;
  onOpenCompany: (id: number) => void;
  onOpenConversation: (leadId: number, intent?: "reply" | "followUp" | "viewConversation") => void;
  onOpenMeetings: () => void;
  onOpenArtifact: (target: ProposalStudioTarget) => void;
}) {
  const labels = copyFor(lang);
  const categoryLabels = timelineCategoryLabels(lang);
  const [workspace, setWorkspace] = useState<BattleFieldWorkspacePresentation | null>(null);
  const [category, setCategory] = useState<WorkspaceTimelineCategory>("all");
  const [selectedEvent, setSelectedEvent] = useState<WorkspaceTimelineItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [error, setError] = useState("");
  const [timelineError, setTimelineError] = useState("");
  const [mobilePane, setMobilePane] = useState<MobilePane>("timeline");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const result = await battlefieldWorkspaceApi.get(battlefieldId); setWorkspace(result); setCategory("all"); }
    catch (reason) { setWorkspace(null); setError(messageOf(reason, labels.loadError)); }
    finally { setLoading(false); }
  }, [battlefieldId, labels.loadError]);

  useEffect(() => { void load(); }, [load]);

  async function changeCategory(next: WorkspaceTimelineCategory) {
    if (!workspace || timelineLoading || next === category) return;
    setCategory(next); setTimelineLoading(true); setTimelineError("");
    try { const timeline = await battlefieldWorkspaceApi.timeline(battlefieldId, next); setWorkspace({ ...workspace, timeline: timeline as any }); }
    catch (reason) { setTimelineError(messageOf(reason, labels.timelineError)); }
    finally { setTimelineLoading(false); }
  }

  async function changePage(offset: number) {
    if (!workspace || timelineLoading) return;
    setTimelineLoading(true); setTimelineError("");
    try { const timeline = await battlefieldWorkspaceApi.timeline(battlefieldId, category, offset); setWorkspace({ ...workspace, timeline: timeline as any }); }
    catch (reason) { setTimelineError(messageOf(reason, labels.timelineError)); }
    finally { setTimelineLoading(false); }
  }

  if (loading) return <div className="bfwState"><RefreshCw className="spin" size={18} />{labels.loading}</div>;
  if (!workspace) return <section className="bfwErrorState"><AlertTriangle size={28} /><h1>{labels.unavailable}</h1><p>{error}</p><div><button onClick={onBack}>{labels.backReview}</button><button onClick={() => void load()}>{labels.retry}</button></div><small>{labels.noGuess}</small></section>;

  const battlefield = workspace.battlefield;
  const partial = Object.entries(workspace.availability).filter(([, state]) => state !== "available");
  return <div className="battlefieldWorkspace" data-mobile-pane={mobilePane}>
    <header className="bfwHeader">
      <button className="bfwBack" onClick={onBack}><ArrowLeft size={16} />{labels.backReview}</button>
      <div className="bfwHeaderIdentity"><span className="uiEyebrow">BF-{battlefield.id} · {labels.workspace}</span><h1>{battlefield.lead.label} <b>•</b> {battlefield.company.label} <b>•</b> {battlefield.opportunity.label}</h1></div>
      <div className="bfwHeaderState"><StatusChip status={battlefield.lifecycleStage} />{battlefield.pinned && <span><Pin size={13} />{labels.pinned}</span>}<button onClick={() => void load()} aria-label={labels.refresh}><RefreshCw size={15} />{labels.refresh}</button></div>
    </header>

    {partial.length > 0 && <div className="bfwPartial" role="status"><AlertTriangle size={15} />{labels.partial}</div>}
    <nav className="bfwMobileNav" aria-label={labels.workspaceSections}>
      {(["identity", "timeline", "work"] as MobilePane[]).map((pane) => <button key={pane} className={mobilePane === pane ? "active" : ""} onClick={() => setMobilePane(pane)}>{labels.mobile[pane]}</button>)}
    </nav>

    <div className="bfwGrid">
      <aside className="bfwIdentityRail">
        <section className="bfwRailSection"><span className="uiEyebrow">{labels.exactIdentity}</span>
          <EntityButton icon={<UserRound size={16} />} label={labels.lead} value={battlefield.lead.label} onClick={() => onOpenLead(battlefield.lead.id)} />
          <EntityButton icon={<Building2 size={16} />} label={labels.company} value={battlefield.company.label} onClick={() => onOpenCompany(battlefield.company.id)} />
          <EntityButton icon={<Crosshair size={16} />} label={labels.opportunity} value={battlefield.opportunity.label} />
        </section>
        <section className="bfwRailSection"><span className="uiEyebrow">{labels.lifecycle}</span><dl className="bfwFacts">
          <div><dt>{labels.currentStage}</dt><dd>{battlefield.lifecycleStage}</dd></div>
          <div><dt>{labels.language}</dt><dd>{battlefield.language}</dd></div>
          <div><dt>{labels.lastActivity}</dt><dd>{formatDate(battlefield.lastActivityAt, lang)}</dd></div>
        </dl></section>
        {battlefield.stageSuggestion && <section className="bfwStageSuggestion"><div><ShieldCheck size={16} /><span>{labels.readOnlySuggestion}</span></div><strong>{battlefield.stageSuggestion.suggestedStage}</strong><p>{battlefield.stageSuggestion.reasonLabel}</p><small>{labels.notApplied}</small></section>}
        <section className="bfwHealth"><span className="uiEyebrow">{labels.health}</span><div><StatusChip status={`${workspace.health.openMappingIssues + workspace.health.deferredMappingIssues} ${labels.mapping}`} /><StatusChip status={`${workspace.health.unresolvedActionRequests} ${labels.actions}`} />{battlefield.reviewRequired && <StatusChip status={labels.reviewRequired} />}</div></section>
        <button className="bfwLegacyLink" onClick={() => onOpenConversation(battlefield.lead.id, "viewConversation")}><MessageSquareText size={15} />{labels.openConversation}<ChevronRight size={14} /></button>
      </aside>

      <main className="bfwTimeline">
        <div className="bfwTimelineHeader"><div><span className="uiEyebrow">{labels.authority}</span><h2>{labels.timeline}</h2><p>{labels.timelineIntro}</p></div><span><History size={14} />{workspace.timeline.page.total} {labels.events}</span></div>
        <div className="bfwFilters" aria-label={labels.filters}><Filter size={14} />{timelineCategories.map((item) => <button key={item} className={category === item ? "active" : ""} onClick={() => void changeCategory(item)} disabled={timelineLoading}>{categoryLabels[item]}</button>)}</div>
        {timelineError && <div className="bfwInlineError" role="alert"><AlertTriangle size={14} />{timelineError}<button onClick={() => void changePage(workspace.timeline.page.offset)}>{labels.retry}</button></div>}
        <Timeline items={workspace.timeline.items} lang={lang} labels={labels} loading={timelineLoading} onSelect={setSelectedEvent} />
        <div className="bfwPager"><button disabled={timelineLoading || workspace.timeline.page.offset === 0} onClick={() => void changePage(Math.max(0, workspace.timeline.page.offset - workspace.timeline.page.limit))}>{labels.previous}</button><span>{workspace.timeline.page.offset + 1}–{Math.min(workspace.timeline.page.offset + workspace.timeline.items.length, workspace.timeline.page.total)} / {workspace.timeline.page.total}</span><button disabled={timelineLoading || !workspace.timeline.page.hasMore} onClick={() => void changePage(workspace.timeline.page.offset + workspace.timeline.page.limit)}>{labels.next}</button></div>
      </main>

      <aside className="bfwWorkRail">
        <section><div className="bfwSectionTitle"><span><Clock3 size={15} />{labels.currentWork}</span><small>{labels.deterministic}</small></div><div className="bfwWorkList">{workspace.workItems.map((item, index) => <article key={`${item.kind}-${item.sourceId}-${index}`} data-severity={item.severity}><strong>{item.label}</strong><p>{item.detail}</p></article>)}</div></section>
        {workspace.actionRequests.length > 0 && <ContextGroup title={labels.actionRequests} icon={<LockKeyhole size={15} />}>{workspace.actionRequests.map((item) => <article className="bfwContextCard" key={item.id}><div><strong>{humanize(item.requestType)}</strong><StatusChip status={item.status} /></div><p>{item.target}</p><small>{item.actorLabel} · {formatDate(item.createdAt, lang)}</small>{item.failureMessage && <em>{item.failureMessage}</em>}</article>)}</ContextGroup>}
        {workspace.mappingIssues.length > 0 && <ContextGroup title={labels.mappingIssues} icon={<Link2 size={15} />}>{workspace.mappingIssues.map((item) => <article className="bfwContextCard" key={item.id}><div><strong>{item.entityLabel}</strong><StatusChip status={item.status} /></div><p>{item.reasonLabel}</p><small>{item.candidateCount} {labels.candidates}</small></article>)}</ContextGroup>}
        {workspace.meetings.length > 0 && <ContextGroup title={labels.meetings} icon={<CalendarDays size={15} />}>{workspace.meetings.map((item) => <button className="bfwContextCard interactive" key={item.id} onClick={onOpenMeetings}><div><strong>{item.title}</strong><StatusChip status={item.status} /></div><p>{formatDate(item.startsAt, lang)}</p><small>{labels.brief}: {item.briefStatus} · {labels.summary}: {item.summaryStatus}</small></button>)}</ContextGroup>}
        {workspace.artifacts.length > 0 && <ContextGroup title={labels.artifacts} icon={<FileText size={15} />}>{workspace.artifacts.map((item) => <button className="bfwContextCard interactive" key={item.id} onClick={() => onOpenArtifact({ leadId: battlefield.lead.id, companyId: battlefield.company.id, meetingId: null, sourceEventId: item.sourceEventId })}><div><strong>{item.title}</strong><StatusChip status={item.qualityStatus} /></div><p>{humanize(item.artifactType)} · {item.status}</p><small>{item.currentVersion ? `v${item.currentVersion}` : labels.noVersion} · {formatDate(item.updatedAt, lang)}</small></button>)}</ContextGroup>}
        <ContextGroup title={labels.capabilities} icon={<ShieldCheck size={15} />}>{workspace.capabilities.map((item) => <div className="bfwCapability" key={item.capability}><span>{item.label}</span><StatusChip status={item.enabled ? labels.enabled : labels.disabled} /></div>)}</ContextGroup>
      </aside>
    </div>

    <SideDrawer open={Boolean(selectedEvent)} onClose={() => setSelectedEvent(null)} title={selectedEvent?.title || labels.eventDetail} summary={labels.persistedOnly} className="bfwEventDrawer">
      {selectedEvent && <EventDetail item={selectedEvent} lang={lang} labels={labels} onOpenConversation={() => onOpenConversation(battlefield.lead.id, "viewConversation")} onOpenMeeting={onOpenMeetings} onOpenArtifact={() => onOpenArtifact({ leadId: battlefield.lead.id, companyId: battlefield.company.id, meetingId: selectedEvent.relatedMeeting?.id || null, sourceEventId: selectedEvent.id })} />}
    </SideDrawer>
  </div>;
}

function Timeline({ items, lang, labels, loading, onSelect }: { items: WorkspaceTimelineItem[]; lang: Lang; labels: ReturnType<typeof copyFor>; loading: boolean; onSelect: (item: WorkspaceTimelineItem) => void }) {
  if (loading) return <div className="bfwState compact"><RefreshCw className="spin" size={16} />{labels.loadingTimeline}</div>;
  if (!items.length) return <EmptyState title={labels.emptyTimeline} description={labels.emptyTimelineText} />;
  return <ol className="bfwTimelineList">{items.map((item) => <li key={item.id} data-category={item.category}><button onClick={() => onSelect(item)}><span className="bfwTimelineMarker">{iconFor(item.category)}</span><div className="bfwEventBody"><div><span>{humanize(item.category)}</span><time>{formatDate(item.occurredAt, lang)}</time></div><strong>{item.title}</strong><p>{item.summary}</p><footer>{item.channel && <StatusChip status={item.channel} />}<StatusChip status={item.state} />{item.qualityStatus !== "not_checked" && <StatusChip status={item.qualityStatus} />}{item.relatedMeeting && <span><CalendarDays size={12} />{item.relatedMeeting.title}</span>}{item.relatedArtifact && <span><FileText size={12} />{item.relatedArtifact.title}</span>}</footer></div><ChevronRight size={15} /></button></li>)}</ol>;
}

function EventDetail({ item, lang, labels, onOpenConversation, onOpenMeeting, onOpenArtifact }: { item: WorkspaceTimelineItem; lang: Lang; labels: ReturnType<typeof copyFor>; onOpenConversation: () => void; onOpenMeeting: () => void; onOpenArtifact: () => void }) {
  return <div className="bfwEventDetail"><div className="bfwDetailMeta"><StatusChip status={humanize(item.category)} /><StatusChip status={item.state} /><StatusChip status={item.qualityStatus} /></div><dl><div><dt>{labels.timestamp}</dt><dd>{formatDate(item.occurredAt, lang)}</dd></div><div><dt>{labels.channel}</dt><dd>{item.channel || labels.notRecorded}</dd></div><div><dt>{labels.source}</dt><dd>{item.actorLabel}</dd></div><div><dt>{labels.provenance}</dt><dd>{item.provenance}</dd></div></dl>{item.content && <section><h3>{labels.persistedContent}</h3><p>{item.content}</p></section>}{item.actionRequest && <section><h3>{labels.actionRequest}</h3><p>{humanize(item.actionRequest.type)} · {item.actionRequest.status} · {item.actionRequest.latestAttemptStatus}</p></section>}<div className="bfwDrawerLinks"><button onClick={onOpenConversation}><MessageSquareText size={14} />{labels.openConversation}</button>{item.relatedMeeting && <button onClick={onOpenMeeting}><CalendarDays size={14} />{labels.openMeeting}</button>}{item.relatedArtifact && <button onClick={onOpenArtifact}><FileText size={14} />{labels.openArtifact}</button>}</div></div>;
}

function EntityButton({ icon, label, value, onClick }: { icon: React.ReactNode; label: string; value: string; onClick?: () => void }) { const content = <>{icon}<span><small>{label}</small><strong>{value}</strong></span>{onClick && <ChevronRight size={14} />}</>; return onClick ? <button className="bfwEntity" onClick={onClick}>{content}</button> : <div className="bfwEntity">{content}</div>; }
function ContextGroup({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) { return <section><div className="bfwSectionTitle"><span>{icon}{title}</span></div><div className="bfwContextList">{children}</div></section>; }
function iconFor(category: string) { return category === "meeting" ? <CalendarDays size={14} /> : category === "artifact" ? <FileText size={14} /> : category === "reply" ? <MessageSquareText size={14} /> : category === "stage" ? <Crosshair size={14} /> : category === "mapping" ? <Link2 size={14} /> : <History size={14} />; }
function humanize(value: string) { return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function formatDate(value: string | null | undefined, lang: Lang) { if (!value) return lang === "fa" ? "ثبت نشده" : "Not recorded"; const date = new Date(value); return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(lang === "fa" ? "fa-IR" : "en", { dateStyle: "medium", timeStyle: "short" }).format(date); }

function copyFor(lang: Lang) {
  const fa = lang === "fa";
  return {
    workspace: fa ? "فضای عملیاتی BattleField" : "BattleField workspace", backReview: fa ? "بازگشت به بازبینی" : "Back to Review",
    refresh: fa ? "تازه‌سازی" : "Refresh", pinned: fa ? "سنجاق‌شده" : "Pinned", loading: fa ? "در حال بارگذاری فضای کاری…" : "Loading workspace…",
    unavailable: fa ? "فضای کاری قابل باز شدن نیست" : "Workspace unavailable", loadError: fa ? "فضای کاری بارگذاری نشد." : "Workspace could not be loaded.",
    retry: fa ? "تلاش دوباره" : "Retry", noGuess: fa ? "هیچ هویت جایگزینی حدس زده یا ساخته نشد." : "No replacement identity was guessed or created.",
    partial: fa ? "بخشی از Context ثانویه در دسترس نیست؛ Timeline و هویت اصلی همچنان خواندنی‌اند." : "Some secondary context is unavailable; identity and Timeline remain readable.",
    workspaceSections: fa ? "بخش‌های فضای کاری" : "Workspace sections", mobile: { identity: fa ? "هویت" : "Identity", timeline: fa ? "Timeline" : "Timeline", work: fa ? "کار جاری" : "Current work" },
    exactIdentity: fa ? "هویت دقیق ذخیره‌شده" : "Exact stored identity", lead: fa ? "لید" : "Lead", company: fa ? "شرکت" : "Company", opportunity: fa ? "فرصت" : "Opportunity",
    lifecycle: fa ? "چرخه تعامل" : "Engagement lifecycle", currentStage: fa ? "مرحله فعلی" : "Current Stage", language: fa ? "زبان کاری" : "Working language", lastActivity: fa ? "آخرین فعالیت" : "Last activity",
    readOnlySuggestion: fa ? "پیشنهاد مرحله؛ فقط خواندنی" : "Read-only Stage suggestion", notApplied: fa ? "اعمال نشده؛ تغییر نیازمند Action Request تأییدشده است." : "Not applied; a confirmed Action Request is required.",
    health: fa ? "سلامت عملیاتی" : "Operational health", mapping: fa ? "نگاشت" : "mapping", actions: fa ? "درخواست" : "requests", reviewRequired: fa ? "بازبینی لازم" : "Review required",
    openConversation: fa ? "باز کردن Conversations" : "Open Conversations", authority: fa ? "مرجع: Communication Events" : "Authority: Communication Events",
    timeline: "Timeline", timelineIntro: fa ? "جریان زمانی قطعی؛ هیچ AI یا Mutation با مشاهده و فیلتر اجرا نمی‌شود." : "Deterministic chronology. Viewing and filtering run no AI or mutation.",
    events: fa ? "رویداد" : "events", filters: fa ? "فیلتر Timeline" : "Timeline filters", timelineError: fa ? "Timeline تازه‌سازی نشد." : "Timeline could not be refreshed.",
    loadingTimeline: fa ? "در حال خواندن Timeline…" : "Reading Timeline…", emptyTimeline: fa ? "Timeline خالی است" : "Timeline is empty",
    emptyTimelineText: fa ? "رویداد واقعی ثبت نشده است. غنی‌سازی فقط با درخواست صریح اجرا می‌شود." : "No real event is recorded. Enrichment runs only when explicitly requested.",
    previous: fa ? "قبلی" : "Previous", next: fa ? "بعدی" : "Next", currentWork: fa ? "کار حل‌نشده" : "Unresolved work", deterministic: fa ? "ترتیب قطعی" : "Deterministic order",
    actionRequests: fa ? "Action Requestها" : "Action Requests", mappingIssues: fa ? "موارد نگاشت" : "Mapping Issues", candidates: fa ? "Candidate" : "candidates",
    meetings: fa ? "جلسه‌ها" : "Meetings", brief: fa ? "Brief" : "Brief", summary: fa ? "خلاصه" : "Summary", artifacts: fa ? "Artifactها" : "Artifacts",
    noVersion: fa ? "بدون نسخه" : "No version", capabilities: fa ? "قابلیت‌ها" : "Capabilities", enabled: fa ? "فعال" : "Enabled", disabled: fa ? "غیرفعال" : "Disabled",
    eventDetail: fa ? "جزئیات رویداد" : "Event detail", persistedOnly: fa ? "فقط محتوای ذخیره‌شده؛ بدون تولید یا بهبود خودکار." : "Persisted content only; no automatic generation or improvement.",
    timestamp: fa ? "زمان" : "Timestamp", channel: fa ? "کانال" : "Channel", source: fa ? "عامل / منبع" : "Actor / source", provenance: fa ? "منشأ" : "Provenance",
    notRecorded: fa ? "ثبت نشده" : "Not recorded", persistedContent: fa ? "محتوای ذخیره‌شده" : "Persisted content", actionRequest: "Action Request",
    openMeeting: fa ? "باز کردن Meetings" : "Open Meetings", openArtifact: fa ? "باز کردن Artifact" : "Open Artifact"
  };
}
