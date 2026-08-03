import { useMemo, useState } from "react";
import {
  Activity, ArrowUpRight, Bot, CircleAlert, RefreshCw, ShieldCheck, UsersRound
} from "lucide-react";
import {
  DecisionCard, DrawerShell, OpportunityVisualizationWidget, PulseWidget, QueueCard,
  StatusChip, TrustCard, WidgetFrame, WorkspaceHeader, type ProductTone
} from "../product-ui";
import type {
  DashboardCommandCenter, DashboardOperations, DashboardQueueItem
} from "../../types/dashboard";
import type { Lang } from "../../types/lead";

type DashboardAction = { label: string; page: string; entityType?: string; entityId?: number };

export function SalesCommandCenter({ data, language, refreshedAt, onRefresh, onAction }: {
  data: DashboardCommandCenter;
  language: Lang;
  refreshedAt: string;
  onRefresh: () => void;
  onAction: (action: DashboardAction) => void;
}) {
  const isFa = language === "fa";
  const operations = data.operations;
  const [reasoningOpen, setReasoningOpen] = useState(false);
  const [selectedOpportunity, setSelectedOpportunity] = useState(operations?.opportunityMap[0]?.id || 0);

  if (!operations) return null;
  const selected = operations.opportunityMap.find((item) => item.id === selectedOpportunity) || operations.opportunityMap[0];
  const topAction = operations.nextBestActions[0];
  const decision = operations.decisionContext;
  const decisionAction = decision?.action || topAction?.action || { label: "Open audit", page: "audit" };
  const reasons = decision?.reasons.length ? decision.reasons : [topAction?.reason || data.quiet_state.next_focus];

  return <div className="dashboardFoundation">
    <WorkspaceTop operations={operations} refreshedAt={refreshedAt} isFa={isFa} onRefresh={onRefresh} onAction={onAction} />
    <div className="dashboardFoundationGrid">
      <PulseWidget
        items={pulseItems(operations, isFa)}
        score={operations.businessPulse.healthScore}
        basis={isFa ? "بر پایه پاسخ‌ها، کیفیت محتوا و وضعیت ممیزی" : "Based on response, content quality, and audit state"}
        copy={isFa ? { title: "نبض کسب‌وکار", question: "وضعیت عملیاتی زنده چیست؟", readiness: "آمادگی عملیاتی" } : undefined}
      />
      <DecisionCard
        situation={decision?.situation || topAction?.title || data.quiet_state.title}
        entity={[decision?.entity, decision?.company].filter(Boolean).join(" · ")}
        decision={decision?.decision || decisionAction.label}
        reasons={reasons.filter(Boolean)}
        risk={decision?.risk}
        confidence={decision?.confidence || operations.trust.confidence}
        primaryAction={{ label: isFa ? "باز کردن و بررسی" : "Open & review", onClick: () => onAction(decisionAction) }}
        secondaryActions={[{ label: isFa ? "اصلاح در فضای کاری" : "Modify in workspace", onClick: () => onAction(decisionAction) }]}
        onReasoning={() => setReasoningOpen(true)}
        copy={isFa ? {
          title: "فضای تصمیم هوشمند",
          question: "اکنون چه چیزی نیازمند توجه است و چرا؟",
          situation: "وضعیت فعلی",
          decision: "تصمیم پیشنهادی",
          risk: "ریسک",
          reasoning: "باز کردن استدلال"
        } : undefined}
      />

      <OpportunityVisualizationWidget
        points={operations.opportunityMap.map((point) => ({ id: point.id, label: point.company, potential: point.potential, risk: point.riskScore + point.positionOffset, riskLabel: point.riskLabel }))}
        selectedId={selected?.id}
        onSelect={setSelectedOpportunity}
        detail={selected && <OpportunityDetail selected={selected} isFa={isFa} onAction={onAction} />}
        emptyAction={{ label: isFa ? "بررسی شرکت‌ها" : "Review companies", onClick: () => onAction({ label: "Open companies", page: "companies" }) }}
        copy={isFa ? {
          title: "نقشه هوشمند فرصت‌ها",
          question: "ارزش کجاست و چه چیزی آن را تهدید می‌کند؟",
          riskAxis: "ریسک",
          potentialAxis: "پتانسیل تجاری",
          empty: "فرصتی برای نقشه وجود ندارد",
          emptyDescription: "ابتدا یک فرصت را ایجاد یا ارزیابی کنید."
        } : undefined}
      />
      <QueueCard
        title={isFa ? "صف تصمیم" : "Decision Queue"}
        question={`${operations.nextBestActions.length} ${isFa ? "تصمیم به قضاوت شما نیاز دارد" : "decisions need your judgment"}`}
        items={queueItems(operations.nextBestActions, onAction)}
        emptyLabel={isFa ? "صف تصمیم خالی است" : "Decision queue is clear"}
      />

      <RevenueMomentum operations={operations} isFa={isFa} onAction={onAction} />
      <AIWorkforce operations={operations} isFa={isFa} onAction={onAction} />

      <TrustCard
        confidence={operations.trust.confidence}
        quality={operations.trust.reasoningQuality}
        evidence={operations.trust.evidence}
        risks={operations.trust.riskCount}
        actions={<button className="dashboardTrustAction" onClick={() => onAction(operations.auditSummary.action)}>{isFa ? "باز کردن ممیزی" : "Open audit"}<ArrowUpRight size={12} /></button>}
        copy={isFa ? { title: "مرکز اعتماد و شواهد", question: "چرا باید به این تصمیم اعتماد کنم؟", quality: "کیفیت استدلال", risks: "ریسک باز" } : undefined}
      />
    </div>

    <DrawerShell
      open={reasoningOpen}
      onClose={() => setReasoningOpen(false)}
      title={isFa ? "استدلال تصمیم" : "Decision reasoning"}
      summary={isFa ? "شواهد و محدودیت‌های تصمیم فعلی" : "Evidence and limitations for the current decision"}
      actions={<button onClick={() => onAction(decisionAction)}>{isFa ? "باز کردن فضای کاری" : "Open workspace"}</button>}
    >
      <div className="dashboardReasoningDrawer">
        <section><span>{isFa ? "تصمیم" : "Decision"}</span><h3>{decision?.decision || decisionAction.label}</h3></section>
        <section><span>{isFa ? "دلایل" : "Reasons"}</span>{reasons.filter(Boolean).map((reason) => <p key={reason}><ShieldCheck size={13} />{reason}</p>)}</section>
        <section><span>{isFa ? "ریسک" : "Risk"}</span><p><CircleAlert size={13} />{decision?.risk || (isFa ? "قبل از اقدام، زمینه را بررسی کنید." : "Validate context before acting.")}</p></section>
        <section><span>{isFa ? "شواهد مرتبط" : "Linked evidence"}</span>{decision?.evidence.length ? decision.evidence.map((source) => <p key={`${source.type}:${source.label}`}><ShieldCheck size={13} />{source.label}<small>{source.type}</small></p>) : <p>{isFa ? "شاهد مستقیمی پیوند نخورده است." : "No direct evidence is linked."}</p>}</section>
      </div>
    </DrawerShell>
  </div>;
}

function WorkspaceTop({ operations, refreshedAt, isFa, onRefresh, onAction }: {
  operations: DashboardOperations;
  refreshedAt: string;
  isFa: boolean;
  onRefresh: () => void;
  onAction: (action: DashboardAction) => void;
}) {
  return <WorkspaceHeader
    eyebrow="INOLEAD / REVENUE OS"
    title={isFa ? "مرکز فرمان درآمد" : "AI Revenue Command Center"}
    description={isFa ? "تصمیم‌های زنده از CRM محلی؛ هیچ اقدامی خودکار نیست." : "Live local decisions. No action runs automatically."}
    status={<StatusChip tone="success">{isFa ? "داده محلی زنده" : "Live local state"}</StatusChip>}
    actions={<>
      <button onClick={() => onAction({ label: "Open decisions", page: "audit" })}><CircleAlert size={13} /><strong>{operations.nextBestActions.length}</strong>{isFa ? " تصمیم" : " decisions"}</button>
      <button aria-label={isFa ? "تازه‌سازی" : "Refresh"} title={refreshedAt || "Refresh"} onClick={onRefresh}><RefreshCw size={13} /></button>
    </>}
  />;
}

function OpportunityDetail({ selected, isFa, onAction }: {
  selected: DashboardOperations["opportunityMap"][number];
  isFa: boolean;
  onAction: (action: DashboardAction) => void;
}) {
  const target = selected.leadId
    ? { label: "Open lead", page: "profile", entityType: "lead", entityId: selected.leadId }
    : selected.companyId ? { label: "Open company", page: "companyProfile", entityType: "company", entityId: selected.companyId }
      : { label: "Open companies", page: "companies" };
  return <div className="dashboardOpportunityDetail">
    <div><StatusChip tone="info">{selected.stage}</StatusChip><StatusChip tone={riskTone(selected.riskLabel)}>{selected.riskLabel} {isFa ? "ریسک" : "risk"}</StatusChip></div>
    <h3>{selected.company}</h3><p>{selected.title}</p>
    <dl>
      <div><dt>{isFa ? "ارزش" : "Value"}</dt><dd>{selected.estimatedValue ? `${selected.currency} ${new Intl.NumberFormat("en-US", { notation: "compact" }).format(selected.estimatedValue)}` : (isFa ? "ثبت نشده" : "Not estimated")}</dd></div>
      <div><dt>{isFa ? "اطمینان" : "Confidence"}</dt><dd>{selected.confidence}%</dd></div>
      <div><dt>{isFa ? "شواهد" : "Evidence"}</dt><dd>{selected.evidenceCount}</dd></div>
    </dl>
    <strong>{selected.recommendation}</strong>
    <button onClick={() => onAction(target)}>{isFa ? "باز کردن فرصت" : "Open opportunity"}<ArrowUpRight size={12} /></button>
  </div>;
}

function RevenueMomentum({ operations, isFa, onAction }: {
  operations: DashboardOperations;
  isFa: boolean;
  onAction: (action: DashboardAction) => void;
}) {
  const max = Math.max(1, ...operations.momentum.map((stage) => stage.count));
  const bottleneck = operations.momentum.find((stage) => stage.state === "bottleneck");
  return <WidgetFrame className="dashboardMomentum" title={isFa ? "موتور حرکت درآمد" : "Revenue Momentum"} question={isFa ? "حرکت درآمد کجا متوقف شده است؟" : "Where is revenue motion losing momentum?"} icon={Activity}>
    <div className="dashboardMomentumFlow">{operations.momentum.map((stage) => <button key={stage.key} className={stage.state} onClick={() => onAction({ label: `Open ${stage.label}`, page: stage.page })}><span>{stage.label}</span><strong>{stage.count}</strong><i style={{ height: `${Math.max(14, stage.count / max * 100)}%` }} /><small>{stage.state}</small></button>)}</div>
    {bottleneck && <div className="dashboardMomentumInsight"><CircleAlert size={13} /><span><strong>{isFa ? "تفسیر سیستم" : "System interpretation"}</strong>{bottleneck.intervention}</span><button onClick={() => onAction({ label: `Open ${bottleneck.label}`, page: bottleneck.page })}>{isFa ? "بررسی" : "Review"}</button></div>}
  </WidgetFrame>;
}

function AIWorkforce({ operations, isFa, onAction }: {
  operations: DashboardOperations;
  isFa: boolean;
  onAction: (action: DashboardAction) => void;
}) {
  return <WidgetFrame className="dashboardWorkforce" title={isFa ? "نیروی کار هوشمند" : "AI Workforce"} question={isFa ? "کجا کار در جریان یا منتظر تأیید است؟" : "What is active or waiting for approval?"} icon={UsersRound}>
    <div className="dashboardWorkforceGrid">{operations.workforce.map((agent) => <button key={agent.key} onClick={() => onAction({ label: `Open ${agent.label}`, page: agent.page })}>
      <span className={`dashboardAgentIcon state-${agent.status}`}><Bot size={14} /><i /></span>
      <span><strong>{agent.label}</strong><small>{agent.status === "review" ? (isFa ? "منتظر بررسی" : "Waiting for review") : agent.status}</small></span>
      <dl><div><dt>{isFa ? "فعال" : "Active"}</dt><dd>{agent.working}</dd></div><div><dt>{isFa ? "تکمیل" : "Done"}</dt><dd>{agent.completed}</dd></div><div><dt>{isFa ? "بررسی" : "Review"}</dt><dd>{agent.waiting}</dd></div></dl>
    </button>)}</div>
  </WidgetFrame>;
}

function pulseItems(operations: DashboardOperations, isFa: boolean) {
  const pulse = operations.businessPulse;
  const money = pulse.revenueOpportunity
    ? `${new Intl.NumberFormat(isFa ? "fa-IR" : "en-US", { notation: "compact", maximumFractionDigits: 1 }).format(pulse.revenueOpportunity)} ${pulse.currency}`
    : "—";
  return [
    { label: isFa ? "درآمد ثبت‌شده" : "Recorded revenue", value: money, tone: "neutral" as ProductTone },
    { label: isFa ? "فرصت فعال" : "Active opportunities", value: pulse.activeOpportunities, tone: "info" as ProductTone },
    { label: isFa ? "پوشش اتوماسیون" : "Automation coverage", value: `${pulse.automationImpact}%`, tone: "success" as ProductTone },
    { label: isFa ? "ریسک بحرانی" : "Critical risks", value: pulse.criticalRisks, tone: "critical" as ProductTone }
  ];
}

function queueItems(items: DashboardQueueItem[], onAction: (action: DashboardAction) => void) {
  return items.slice(0, 5).map((item) => ({
    id: item.key,
    title: item.entity || item.title,
    context: item.title,
    recommendation: item.reason,
    status: <StatusChip tone={severityTone(item.severity)}>{item.queueLabel || item.status}</StatusChip>,
    onOpen: () => onAction(item.action)
  }));
}

function severityTone(value: string): ProductTone {
  if (value === "critical") return "critical";
  if (value === "high" || value === "medium") return "warning";
  return "info";
}

function riskTone(value: string): ProductTone {
  if (value.toLowerCase() === "high") return "critical";
  if (value.toLowerCase() === "medium") return "warning";
  return "success";
}
