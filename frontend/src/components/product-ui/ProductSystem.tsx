import {
  AlertCircle, ArrowUpRight, Check, ChevronRight, CircleAlert, Inbox, LoaderCircle,
  ShieldCheck, XCircle, type LucideIcon
} from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { GlassModal, SideDrawer } from "../ui";

export type ProductTone = "neutral" | "info" | "success" | "warning" | "critical";
export type ProductAction = { label: string; onClick: () => void; disabled?: boolean };

export function WorkspaceHeader({ eyebrow, title, description, status, actions }: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
}) {
  return <header className="ilWorkspaceHeader">
    <div className="ilWorkspaceIdentity">
      {eyebrow && <span>{eyebrow}</span>}
      <h1>{title}</h1>
      {description && <p>{description}</p>}
    </div>
    <div className="ilWorkspaceHeaderMeta">{status}{actions}</div>
  </header>;
}

export function EntityHeader({ avatar, eyebrow, title, subtitle, statuses, stage, actions }: {
  avatar?: ReactNode;
  eyebrow?: string;
  title: string;
  subtitle?: ReactNode;
  statuses?: ReactNode;
  stage?: ReactNode;
  actions?: ReactNode;
}) {
  return <header className="ilEntityHeader">
    <div className="ilEntityAvatar">{avatar || title.slice(0, 2).toUpperCase()}</div>
    <div className="ilEntityIdentity">{eyebrow && <span>{eyebrow}</span>}<h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>
    {statuses && <div className="ilEntityStatuses">{statuses}</div>}
    {stage && <div className="ilEntityStage">{stage}</div>}
    {actions && <div className="ilEntityActions">{actions}</div>}
  </header>;
}

export function StatusChip({ tone = "neutral", children }: { tone?: ProductTone; children: ReactNode }) {
  return <span className={`ilStatusChip tone-${tone}`}>{children}</span>;
}

export function WidgetFrame({ title, question, icon: Icon, action, tone = "neutral", className = "", children }: {
  title: string;
  question?: string;
  icon?: LucideIcon;
  action?: ReactNode;
  tone?: ProductTone;
  className?: string;
  children: ReactNode;
}) {
  return <section className={`ilWidget tone-${tone} ${className}`.trim()}>
    <header className="ilWidgetHeader">
      {Icon && <span className="ilWidgetIcon"><Icon size={14} /></span>}
      <div><h2>{title}</h2>{question && <p>{question}</p>}</div>
      {action && <div className="ilWidgetHeaderAction">{action}</div>}
    </header>
    <div className="ilWidgetBody">{children}</div>
  </section>;
}

export function DecisionCard({ situation, entity, decision, reasons, risk, confidence, primaryAction, secondaryActions, onReasoning, copy = {} }: {
  situation: string;
  entity?: string;
  decision: string;
  reasons: string[];
  risk?: string;
  confidence?: number;
  primaryAction: ProductAction;
  secondaryActions?: ProductAction[];
  onReasoning?: () => void;
  copy?: { title?: string; question?: string; situation?: string; decision?: string; risk?: string; reasoning?: string };
}) {
  return <WidgetFrame className="ilDecisionCard" tone="critical" title={copy.title || "AI Decision Workspace"} question={copy.question || "What needs attention, why, and what should happen next?"}>
    <div className="ilDecisionSituation"><span>{copy.situation || "Current situation"}</span><strong>{situation}</strong>{entity && <small>{entity}</small>}</div>
    <div className="ilDecisionRecommendation">
      <div><span>{copy.decision || "Recommended decision"}</span><h2>{decision}</h2></div>
      {typeof confidence === "number" && <Confidence value={confidence} />}
    </div>
    <div className="ilDecisionReasons">{reasons.slice(0, 3).map((reason) => <span key={reason}><Check size={12} />{reason}</span>)}</div>
    {risk && <div className="ilDecisionRisk"><CircleAlert size={13} /><span><small>{copy.risk || "Risk"}</small>{risk}</span></div>}
    <div className="ilDecisionActions">
      <button className="ilPrimaryAction" onClick={primaryAction.onClick} disabled={primaryAction.disabled}><ArrowUpRight size={13} />{primaryAction.label}</button>
      {secondaryActions?.map((action) => <button key={action.label} onClick={action.onClick} disabled={action.disabled}>{action.label}</button>)}
      {onReasoning && <button onClick={onReasoning}>{copy.reasoning || "Open reasoning"}</button>}
    </div>
  </WidgetFrame>;
}

export function CommandStrip({ items }: { items: Array<{ label: string; value: ReactNode; tone?: ProductTone; onClick?: () => void }> }) {
  return <div className="ilCommandStrip">{items.map((item) => <button key={item.label} className={`tone-${item.tone || "neutral"}`} onClick={item.onClick} disabled={!item.onClick}><small>{item.label}</small><strong>{item.value}</strong></button>)}</div>;
}

export function ActionRail({ title = "Actions", actions }: { title?: string; actions: ProductAction[] }) {
  return <aside className="ilActionRail"><strong>{title}</strong>{actions.map((action, index) => <button className={index === 0 ? "primary" : ""} key={action.label} onClick={action.onClick} disabled={action.disabled}>{action.label}<ChevronRight size={12} /></button>)}</aside>;
}

export function ReadinessCard({ score, items, action }: {
  score: number;
  items: Array<{ label: string; ready: boolean }>;
  action?: ProductAction;
}) {
  return <WidgetFrame title="Readiness" question="What is missing before the next action?">
    <div className="ilReadinessScore"><strong>{score}%</strong><span style={{ "--readiness": `${score}%` } as CSSProperties} /></div>
    <div className="ilReadinessItems">{items.map((item) => <span key={item.label} className={item.ready ? "ready" : "missing"}>{item.ready ? <Check size={11} /> : <CircleAlert size={11} />}{item.label}</span>)}</div>
    {action && <button className="ilTextAction" onClick={action.onClick}>{action.label}<ArrowUpRight size={12} /></button>}
  </WidgetFrame>;
}

export interface QueueItem {
  id: string;
  title: string;
  context?: string;
  recommendation?: string;
  status?: ReactNode;
  onOpen: () => void;
}

export function QueueCard({ title, question, items, emptyLabel = "Queue is clear" }: {
  title: string;
  question?: string;
  items: QueueItem[];
  emptyLabel?: string;
}) {
  return <WidgetFrame className="ilQueueCard" title={title} question={question}>
    {items.length ? <div className="ilQueueList">{items.map((item, index) => <button key={item.id} onClick={item.onOpen}>
      <b>{String(index + 1).padStart(2, "0")}</b>
      <span><strong>{item.title}</strong>{item.context && <small>{item.context}</small>}{item.recommendation && <em>{item.recommendation}</em>}</span>
      {item.status}<ArrowUpRight size={12} />
    </button>)}</div> : <EmptyState title={emptyLabel} compact />}
  </WidgetFrame>;
}

export function InlineWarningCard({ title, detail, tone = "warning", action }: {
  title: string;
  detail: string;
  tone?: Extract<ProductTone, "info" | "warning" | "critical">;
  action?: ProductAction;
}) {
  return <div className={`ilInlineWarning tone-${tone}`}><CircleAlert size={14} /><span><strong>{title}</strong><small>{detail}</small></span>{action && <button onClick={action.onClick}>{action.label}</button>}</div>;
}

export function IntelligenceSummaryCard({ angle, opportunity, risk, confidence, onOpen }: {
  angle: string;
  opportunity?: string;
  risk?: string;
  confidence?: number;
  onOpen?: () => void;
}) {
  return <WidgetFrame title="Intelligence" question="Why does this matter?" action={onOpen && <button onClick={onOpen}>View full</button>}>
    <dl className="ilStructuredSummary"><div><dt>Current angle</dt><dd>{angle}</dd></div>{opportunity && <div><dt>Opportunity</dt><dd>{opportunity}</dd></div>}{risk && <div><dt>Risk</dt><dd>{risk}</dd></div>}</dl>
    {typeof confidence === "number" && <Confidence value={confidence} compact />}
  </WidgetFrame>;
}

export function EvidenceCard({ sources, onOpen }: { sources: Array<{ label: string; detail?: string }>; onOpen?: () => void }) {
  return <WidgetFrame title="Evidence" question="Why do we believe this?" action={onOpen && <button onClick={onOpen}>Inspect</button>}>
    <div className="ilEvidenceList">{sources.slice(0, 5).map((source) => <span key={source.label}><ShieldCheck size={12} /><strong>{source.label}</strong>{source.detail && <small>{source.detail}</small>}</span>)}</div>
  </WidgetFrame>;
}

export function TrustCard({ confidence, quality, evidence, risks, actions, copy = {} }: {
  confidence: number;
  quality: string;
  evidence: string[];
  risks: number;
  actions?: ReactNode;
  copy?: { title?: string; question?: string; quality?: string; risks?: string };
}) {
  return <WidgetFrame className="ilTrustCard" title={copy.title || "Trust & Evidence Center"} question={copy.question || "Why should this decision be trusted?"}>
    <div className="ilTrustConfidence"><Confidence value={confidence} /><span><strong>{quality}</strong><small>{copy.quality || "Reasoning quality"}</small></span></div>
    <div className="ilTrustEvidence">{evidence.length ? evidence.slice(0, 5).map((item) => <span key={item}><Check size={11} />{item}</span>) : <span><CircleAlert size={11} />Source review needed</span>}</div>
    <div className="ilTrustRisk"><strong>{risks}</strong><span>{copy.risks || "open risks"}</span></div>
    {actions && <div className="ilTrustActions">{actions}</div>}
  </WidgetFrame>;
}

export function TimelineCard({ items, onOpen }: { items: Array<{ title: string; time?: string }>; onOpen?: () => void }) {
  return <WidgetFrame title="Activity" question="What changed recently?" action={onOpen && <button onClick={onOpen}>View all</button>}>
    <div className="ilTimeline">{items.slice(0, 5).map((item) => <span key={`${item.title}:${item.time}`}><i /><strong>{item.title}</strong>{item.time && <small>{item.time}</small>}</span>)}</div>
  </WidgetFrame>;
}

export interface OpportunityPoint {
  id: number;
  label: string;
  potential: number;
  risk: number;
  riskLabel: string;
}

export function OpportunityVisualizationWidget({ points, selectedId, onSelect, detail, emptyAction, copy = {} }: {
  points: OpportunityPoint[];
  selectedId?: number;
  onSelect: (id: number) => void;
  detail?: ReactNode;
  emptyAction?: ProductAction;
  copy?: { title?: string; question?: string; riskAxis?: string; potentialAxis?: string; empty?: string; emptyDescription?: string };
}) {
  const plottedPoints = spreadOpportunityPoints(points);
  return <WidgetFrame className="ilOpportunityWidget" title={copy.title || "Opportunity Intelligence Map"} question={copy.question || "Where is value, and what threatens it?"}>
    {points.length ? <div className="ilOpportunityLayout">
      <div className="ilOpportunityPlot" role="group" aria-label="Opportunity map by commercial potential and risk">
        <span className="ilAxis risk">{copy.riskAxis || "Risk"}</span><span className="ilAxis potential">{copy.potentialAxis || "Commercial potential"}</span><i className="horizontal" /><i className="vertical" />
        {plottedPoints.map((point) => <button
          key={point.id}
          className={`ilOpportunityPoint risk-${point.riskLabel.toLowerCase()} ${point.id === selectedId ? "selected" : ""}`}
          style={{ left: `${point.x}%`, bottom: `${point.y}%` }}
          onClick={() => onSelect(point.id)}
          aria-label={`${point.label}, ${point.riskLabel} risk`}
        >{point.label.slice(0, 2).toUpperCase()}</button>)}
      </div>
      <div className="ilOpportunityDetail">{detail}</div>
    </div> : <EmptyState title={copy.empty || "No mapped opportunities"} description={copy.emptyDescription || "Add or qualify an opportunity before using this view."} action={emptyAction} compact />}
  </WidgetFrame>;
}

function spreadOpportunityPoints(points: OpportunityPoint[]) {
  if (!points.length) return [];
  const potentialValues = points.map((point) => point.potential);
  const riskValues = points.map((point) => point.risk);
  const potentialMin = Math.min(...potentialValues);
  const potentialMax = Math.max(...potentialValues);
  const riskMin = Math.min(...riskValues);
  const riskMax = Math.max(...riskValues);
  const scale = (value: number, min: number, max: number) => max === min ? 50 : 12 + ((value - min) / (max - min)) * 76;

  return points.map((point, index) => {
    const columnOffset = ((index % 5) - 2) * 5;
    const rowOffset = ((Math.floor(index / 5) % 3) - 1) * 9;
    return {
      ...point,
      x: Math.min(90, Math.max(10, scale(point.potential, potentialMin, potentialMax) + columnOffset)),
      y: Math.min(88, Math.max(12, scale(point.risk, riskMin, riskMax) + rowOffset))
    };
  });
}

export function PulseWidget({ items, score, basis, copy = {} }: {
  items: Array<{ label: string; value: ReactNode; tone?: ProductTone }>;
  score?: number;
  basis?: string;
  copy?: { title?: string; question?: string; readiness?: string };
}) {
  return <WidgetFrame className="ilPulseWidget" title={copy.title || "Business Pulse"} question={copy.question || "What is the live operating state?"}>
    <div className="ilPulseGrid">{items.map((item) => <div key={item.label} className={`tone-${item.tone || "neutral"}`}><span>{item.label}</span><strong>{item.value}</strong></div>)}</div>
    {typeof score === "number" && <div className="ilPulseScore"><div><span>{copy.readiness || "Operating readiness"}</span><strong>{score}%</strong></div><i><b style={{ width: `${score}%` }} /></i>{basis && <small>{basis}</small>}</div>}
  </WidgetFrame>;
}

export function OutreachCard({ channel, status, preview, actions }: { channel: string; status: ReactNode; preview?: string; actions?: ReactNode }) {
  return <WidgetFrame title="Outreach" question="What message should be reviewed next?"><div className="ilOutreachMeta"><strong>{channel}</strong>{status}</div>{preview && <DraftPreview text={preview} />}{actions}</WidgetFrame>;
}

export function DraftPreview({ text }: { text: string }) {
  return <blockquote className="ilDraftPreview">{text}</blockquote>;
}

export function QualityStatus({ status, label }: { status: ProductTone; label: string }) {
  return <StatusChip tone={status}>{label}</StatusChip>;
}

export function ChannelPolicyBadge({ channel }: { channel: string }) {
  const copyOnly = /linkedin|whatsapp/i.test(channel);
  return <StatusChip tone={copyOnly ? "warning" : "info"}>{copyOnly ? "Copy / manual only" : "Confirmation required"}</StatusChip>;
}

export function DrawerShell(props: Parameters<typeof SideDrawer>[0]) {
  return <SideDrawer {...props} className={`ilDrawerShell ${props.className || ""}`.trim()} />;
}

export function ModalShell(props: Parameters<typeof GlassModal>[0]) {
  return <GlassModal {...props} className={`ilModalShell ${props.className || ""}`.trim()} />;
}

export function ConfirmationModal({ open, onClose, title, description, confirmLabel, onConfirm, busy = false, tone = "critical" }: {
  open: boolean;
  onClose: () => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
  tone?: ProductTone;
}) {
  return <ModalShell open={open} onClose={onClose} title={title} summary="Explicit confirmation required"><div className="ilConfirmation"><span className={`tone-${tone}`}><AlertCircle size={18} /></span><div>{description}</div><div><button onClick={onClose} disabled={busy}>Cancel</button><button className="ilPrimaryAction" onClick={onConfirm} disabled={busy}>{busy ? "Working…" : confirmLabel}</button></div></div></ModalShell>;
}

export function EmptyState({ title, description, action, compact = false }: { title: string; description?: string; action?: ProductAction; compact?: boolean }) {
  return <div className={`ilState ilEmptyState ${compact ? "compact" : ""}`}><Inbox size={compact ? 15 : 20} /><strong>{title}</strong>{description && <p>{description}</p>}{action && <button onClick={action.onClick}>{action.label}</button>}</div>;
}

export function LoadingState({ label = "Loading workspace…" }: { label?: string }) {
  return <div className="ilState ilLoadingState" aria-live="polite"><LoaderCircle size={20} /><strong>{label}</strong><div><i /><i /><i /></div></div>;
}

export function ErrorState({ title, description, action }: { title: string; description: string; action?: ProductAction }) {
  return <div className="ilState ilErrorState" role="alert"><XCircle size={20} /><strong>{title}</strong><p>{description}</p>{action && <button onClick={action.onClick}>{action.label}</button>}</div>;
}

function Confidence({ value, compact = false }: { value: number; compact?: boolean }) {
  const bounded = Math.max(0, Math.min(100, Math.round(value)));
  return <div className={`ilConfidence ${compact ? "compact" : ""}`} style={{ "--confidence-angle": `${bounded * 3.6}deg` } as CSSProperties}><span><strong>{bounded}%</strong>{!compact && <small>confidence</small>}</span></div>;
}
