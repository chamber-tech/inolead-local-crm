import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertCircle, RefreshCw, Sparkles } from "lucide-react";
import { getDashboardCommandCenter } from "../api/dashboard.api";
import { BriefDetailModal, DashboardDrilldownModal, DashboardHero, OperationalActionCenter, UrgentQueue, WatchRail, type DashboardDrilldown, type WatchItem } from "../components/dashboard";
import { DecisionBriefDeck, type BriefViewModel } from "../components/intelligence";
import { EmptyState, GlassPanel, StatusChip } from "../components/ui";
import type { CriticalAction, DashboardBrief, DashboardCommandCenter, ImportantEvent } from "../types/dashboard";
import type { Lang } from "../types/lead";
import type { Copy } from "./legacy-pages";
import { messageOf } from "../utils/errors";

type Selection = DashboardBrief | CriticalAction | ImportantEvent | WatchItem;

export function DashboardPage({ lang, onOpen, onNavigate, onOpenConversation, onOpenCompany }: {
  t: Copy;
  lang: Lang;
  onOpen: (id: number) => void;
  onNavigate: (page: string) => void;
  onOpenConversation?: (leadId: number, intent: "reply" | "followUp" | "viewConversation") => void;
  onOpenCompany?: (id: number) => void;
}) {
  const [data, setData] = useState<DashboardCommandCenter | null>(null);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Selection | null>(null);
  const [drilldown, setDrilldown] = useState<DashboardDrilldown | null>(null);
  const isFa = lang === "fa";

  const load = useCallback(async () => {
    setError("");
    try {
      setData(await getDashboardCommandCenter());
    } catch (reason) {
      setError(messageOf(reason));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const activeBriefs = useMemo(() => {
    if (!data) return [];
    const source = [...data.decision_briefs, ...data.relationship_risks, ...data.message_improvement_queue, ...data.meeting_prep_queue];
    const seen = new Set<string>();
    return source.filter((brief) => brief.status === "active" && !seen.has(brief.id) && seen.add(brief.id)).slice(0, 12);
  }, [data]);
  const briefById = useMemo(() => new Map(activeBriefs.map((brief) => [brief.id, brief])), [activeBriefs]);
  const briefCards = useMemo(() => activeBriefs.map(toViewModel), [activeBriefs]);
  const refreshedAt = useMemo(() => latestGeneratedAt(data), [data]);

  if (!data && !error) return <DashboardLoading language={lang} />;
  if (!data && error) return <DashboardError language={lang} message={error} onRetry={load} />;
  if (!data) return null;

  return <div className="decisionDashboard">
    <header className="dashboardIntro">
      <div><span className="uiEyebrow">{isFa ? "مرکز تصمیم و اقدام" : "Decision & action command center"}</span><h1>{isFa ? "امروز چه چیزی مهم است؟" : "What matters now?"}</h1></div>
      <div className="dashboardFreshness"><Sparkles size={15} /><span>{isFa ? "Briefهای قطعی و کش‌شده" : "Deterministic cached briefs"}{refreshedAt && <small>{isFa ? "به‌روزرسانی" : "Refreshed"}: {formatFreshness(refreshedAt, isFa)}</small>}</span><StatusChip status={data.generation_mode === "deterministic_cached" ? "Ready" : "Partial"} /></div>
    </header>

    {data.operations && <OperationalActionCenter data={data.operations} language={lang} onAction={(action) => {
      if (action.page === "conversations" && action.entityId && onOpenConversation) return onOpenConversation(action.entityId, "viewConversation");
      if (action.page === "profile" && action.entityId) return onOpen(action.entityId);
      if (action.page === "companyProfile" && action.entityId && onOpenCompany) return onOpenCompany(action.entityId);
      onNavigate(action.page);
    }} />}

    <section className="dashboardCommandGrid">
      <DashboardHero data={data} language={lang} onOpenLead={onOpen} onOpenAction={setSelected} onSchedule={() => onNavigate("meetings")} />
      <WatchRail data={data} language={lang} onOpen={setSelected} />
    </section>

    {briefCards.length > 0 && <section className="dashboardBriefSection">
      <header><div><span className="uiEyebrow">{isFa ? "هوش عملیاتی" : "Operational intelligence"}</span><h2>{isFa ? "Briefهای تصمیم" : "Decision brief deck"}</h2></div><button className="countInspectButton" onClick={() => setDrilldown({ kind: "briefs", items: activeBriefs })}>{briefCards.length} {isFa ? "بریف فعال" : "active briefs"}</button></header>
      <DecisionBriefDeck briefs={briefCards} onOpen={(brief) => { const full = briefById.get(String(brief.id)); if (full) setSelected(full); }} />
    </section>}

    <UrgentQueue data={data} language={lang} onOpen={setSelected} onOpenFollowups={(items) => setDrilldown({ kind: "followups", items })} onOpenMessages={(items) => setDrilldown({ kind: "messages", items })} />

    {!briefCards.length && !data.relationship_risks.length && data.quiet_state.show && <GlassPanel importance="low" className="dashboardQuietNote">
      <strong>{isFa ? "پایپ‌لاین آرام است" : "The pipeline is quiet"}</strong><span>{data.quiet_state.next_focus}</span>
    </GlassPanel>}

    <BriefDetailModal selected={selected} language={lang} onClose={() => setSelected(null)} onOpenLead={onOpen} onSchedule={() => { setSelected(null); onNavigate("meetings"); }} />
    <DashboardDrilldownModal selected={drilldown} language={lang} onClose={() => setDrilldown(null)} onOpenLead={(id) => { setDrilldown(null); onOpen(id); }} onOpenBrief={(brief) => { setDrilldown(null); setSelected(brief); }} />
  </div>;
}

function DashboardLoading({ language }: { language: Lang }) {
  const isFa = language === "fa";
  return <div className="decisionDashboard dashboardLoading" aria-live="polite">
    <header className="dashboardIntro"><div><span className="uiEyebrow">{isFa ? "مرکز تصمیم" : "Decision center"}</span><h1>{isFa ? "در حال مرتب‌سازی اولویت‌ها" : "Prioritizing what matters"}</h1></div></header>
    <div className="dashboardCommandGrid"><div className="dashboardSkeleton heroSkeleton" /><div className="dashboardSkeleton railSkeleton" /></div>
    <div className="dashboardSkeleton deckSkeleton" />
  </div>;
}

function DashboardError({ language, message, onRetry }: { language: Lang; message: string; onRetry: () => void }) {
  const isFa = language === "fa";
  return <GlassPanel className="dashboardErrorPanel"><EmptyState icon={<AlertCircle size={20} />} title={isFa ? "مرکز تصمیم فعلاً در دسترس نیست" : "The decision center is temporarily unavailable"} description={message} action={<button onClick={onRetry}><RefreshCw size={16} />{isFa ? "تلاش دوباره" : "Try again"}</button>} /></GlassPanel>;
}

function toViewModel(brief: DashboardBrief): BriefViewModel {
  return {
    id: brief.id,
    title: brief.title,
    summary: brief.payload.why_this_matters || brief.payload.why_this_lead_matters || brief.summary,
    briefType: readableType(brief.brief_type),
    priority: brief.priority,
    severity: brief.severity,
    bestAngle: brief.payload.best_angle || brief.payload.recommended_angle || brief.payload.recommended_entry_strategy,
    sayThis: brief.payload.say_this,
    avoidThis: brief.payload.avoid_this,
    nextAction: brief.payload.next_action || brief.payload.recommended_action || brief.payload.next_company_action || brief.payload.suggested_improvement,
    risk: brief.payload.risk
  };
}

function readableType(value: string) {
  return value.split("_").map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join(" ");
}

function latestGeneratedAt(data: DashboardCommandCenter | null) {
  if (!data) return "";
  const dates = [data.daily_brief, ...data.decision_briefs, ...data.relationship_risks, ...data.message_improvement_queue, ...data.meeting_prep_queue, ...data.strategic_company_watch]
    .map((brief) => brief?.generated_at).filter((value): value is string => Boolean(value));
  return dates.sort((a, b) => new Date(b).getTime() - new Date(a).getTime())[0] || "";
}

function formatFreshness(value: string, isFa: boolean) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString(isFa ? "fa-IR" : "en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}
