import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  CircleEllipsis,
  FileSearch,
  ShieldCheck
} from "lucide-react";

export type WorkspaceTone = "neutral" | "info" | "success" | "warning" | "accent";

export interface WorkspaceBadge {
  label: string;
  tone?: WorkspaceTone;
}

export interface WorkspaceFact {
  label: string;
  value: ReactNode;
  tone?: WorkspaceTone;
}

export interface WorkspaceSignal {
  label: string;
  detail?: string;
  tone?: WorkspaceTone;
  onClick?: () => void;
}

function initials(value: string) {
  return value.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "IL";
}

export function EntityHeader({
  eyebrow,
  title,
  subtitle,
  avatar,
  badges = [],
  stage,
  nextAction,
  actions
}: {
  eyebrow: string;
  title: string;
  subtitle?: ReactNode;
  avatar?: ReactNode;
  badges?: WorkspaceBadge[];
  stage?: ReactNode;
  nextAction?: ReactNode;
  actions?: ReactNode;
}) {
  return <header className="workspaceEntityHeader">
    <div className="workspaceEntityAvatar" aria-hidden="true">{avatar || initials(title)}</div>
    <div className="workspaceEntityIdentity">
      <span className="workspaceEyebrow">{eyebrow}</span>
      <div className="workspaceEntityTitleRow">
        <h1>{title}</h1>
        <div className="workspaceBadgeRow">{badges.map((badge) => <span key={`${badge.label}-${badge.tone || "neutral"}`} className={`workspaceBadge tone-${badge.tone || "neutral"}`}>{badge.label}</span>)}</div>
      </div>
      {subtitle && <div className="workspaceEntitySubtitle">{subtitle}</div>}
    </div>
    {(stage || nextAction) && <div className="workspaceEntityState">
      {stage && <div><small>Current stage</small><strong>{stage}</strong></div>}
      {nextAction && <div><small>Next action</small><strong>{nextAction}</strong></div>}
    </div>}
    {actions && <div className="workspaceEntityActions">{actions}</div>}
  </header>;
}

export function CommandWidget({
  decision,
  why,
  nextAction,
  primaryAction,
  secondaryActions,
  flow = [],
  onOpen
}: {
  decision: ReactNode;
  why: ReactNode;
  nextAction: ReactNode;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
  flow?: Array<{ label: string; value: ReactNode }>;
  onOpen?: () => void;
}) {
  return <section className="workspaceCommandWidget">
    <button className="workspaceWidgetHeading workspaceCommandHeading" onClick={onOpen} disabled={!onOpen}>
      <span><b>Command</b><small>What should happen next?</small></span>
      {onOpen && <ChevronRight size={14} />}
    </button>
    <div className={`workspaceCommandBody ${flow.length ? "hasFlow" : "isCompact"}`}>
      <div className="workspaceCommandDecision"><small>Decision</small><strong>{decision}</strong></div>
      <div className="workspaceCommandReason"><small>Why it matters</small><strong>{why}</strong></div>
      <div className="workspaceCommandNext"><small>Next action</small><strong>{nextAction}</strong></div>
      {flow.length > 0 && <div className="workspaceCommandFlow">{flow.slice(0, 3).map((step, index) => <div key={`${step.label}-${index}`}><small>{step.label}</small><strong>{step.value}</strong></div>)}</div>}
      {(primaryAction || secondaryActions) && <div className="workspaceCommandActions">{primaryAction}{secondaryActions}</div>}
    </div>
  </section>;
}

export function WorkspaceWidget({
  title,
  question,
  children,
  actions,
  className = "",
  onOpen
}: {
  title: string;
  question: string;
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  onOpen?: () => void;
}) {
  return <section className={`workspaceWidget ${className}`}>
    <header className="workspaceWidgetHeader">
      <button className="workspaceWidgetHeading" onClick={onOpen} disabled={!onOpen}>
        <span><b>{title}</b><small>{question}</small></span>
        {onOpen && <ChevronRight size={14} />}
      </button>
      {actions && <div className="workspaceWidgetHeaderActions">{actions}</div>}
    </header>
    <div className="workspaceWidgetBody">{children}</div>
  </section>;
}

export function WorkspaceFacts({ items }: { items: WorkspaceFact[] }) {
  return <dl className="workspaceFacts">{items.map((item, index) => <div key={`${item.label}-${index}`}>
    <dt>{item.label}</dt>
    <dd className={item.tone ? `tone-${item.tone}` : ""}>{item.value || "Needs review"}</dd>
  </div>)}</dl>;
}

export function ContextWidget({
  title = "Context",
  question = "What is the essential context?",
  items,
  actions,
  onOpen
}: {
  title?: string;
  question?: string;
  items: WorkspaceFact[];
  actions?: ReactNode;
  onOpen?: () => void;
}) {
  return <WorkspaceWidget title={title} question={question} actions={actions} onOpen={onOpen}>
    <WorkspaceFacts items={items} />
  </WorkspaceWidget>;
}

export interface IntelligenceTab {
  id: string;
  label: string;
  items: WorkspaceFact[];
  status?: WorkspaceBadge;
}

export function IntelligenceWidget({
  tabs,
  initialTab,
  onOpen,
  onEdit,
  onRegenerate
}: {
  tabs: IntelligenceTab[];
  initialTab?: string;
  onOpen?: (tabId: string) => void;
  onEdit?: (tabId: string) => void;
  onRegenerate?: (tabId: string) => void;
}) {
  const first = initialTab && tabs.some((tab) => tab.id === initialTab) ? initialTab : tabs[0]?.id || "";
  const [active, setActive] = useState(first);
  useEffect(() => {
    if (!tabs.some((tab) => tab.id === active)) setActive(tabs[0]?.id || "");
  }, [active, tabs]);
  const selected = tabs.find((tab) => tab.id === active) || tabs[0];

  return <WorkspaceWidget title="Intelligence" question="Why does this matter?" onOpen={selected && onOpen ? () => onOpen(selected.id) : undefined}>
    {tabs.length > 1 && <div className="workspaceTabs" role="tablist" aria-label="Intelligence views">{tabs.map((tab) => <button key={tab.id} className={tab.id === selected?.id ? "active" : ""} onClick={() => setActive(tab.id)} role="tab" aria-selected={tab.id === selected?.id}>{tab.label}</button>)}</div>}
    {selected ? <>
      {selected.status && <div className="workspaceInlineStatus"><span className={`workspaceBadge tone-${selected.status.tone || "neutral"}`}>{selected.status.label}</span></div>}
      <WorkspaceFacts items={selected.items} />
      {(onOpen || onEdit || onRegenerate) && <div className="workspaceInlineActions">
        {onOpen && <button onClick={() => onOpen(selected.id)}>View full <ArrowRight size={13} /></button>}
        {onEdit && <button onClick={() => onEdit(selected.id)}>Edit</button>}
        {onRegenerate && <button onClick={() => onRegenerate(selected.id)}>Regenerate</button>}
      </div>}
    </> : <p className="workspaceEmptyCopy">No cached intelligence is available.</p>}
  </WorkspaceWidget>;
}

export function ActionWidget({
  title = "Action",
  question = "What can be executed now?",
  status,
  items,
  preview,
  actions,
  onOpen
}: {
  title?: string;
  question?: string;
  status?: WorkspaceBadge;
  items?: WorkspaceFact[];
  preview?: ReactNode;
  actions?: ReactNode;
  onOpen?: () => void;
}) {
  return <WorkspaceWidget title={title} question={question} onOpen={onOpen} actions={status && <span className={`workspaceBadge tone-${status.tone || "neutral"}`}>{status.label}</span>}>
    {items && <WorkspaceFacts items={items} />}
    {preview && <div className="workspaceActionPreview"><small>Preview</small><div>{preview}</div></div>}
    {actions && <div className="workspaceActionButtons">{actions}</div>}
  </WorkspaceWidget>;
}

export function TrustCenter({
  activity = [],
  evidenceCount = 0,
  sources = [],
  confidence = "Needs review",
  auditStatus = "Not checked",
  relationships,
  onOpenEvidence,
  onOpenTimeline,
  onOpenAudit
}: {
  activity?: WorkspaceSignal[];
  evidenceCount?: number;
  sources?: string[];
  confidence?: ReactNode;
  auditStatus?: ReactNode;
  relationships?: ReactNode;
  onOpenEvidence?: () => void;
  onOpenTimeline?: () => void;
  onOpenAudit?: () => void;
}) {
  return <section className="workspaceTrustCenter">
    <header><span><b>Trust Center</b><small>Why can we trust this decision?</small></span><ShieldCheck size={16} /></header>
    <div className="workspaceTrustBody">
      <div className="workspaceTrustActivity">
        <button className="workspaceTrustLabel" onClick={onOpenTimeline} disabled={!onOpenTimeline}><CircleEllipsis size={13} />Activity{onOpenTimeline && <ChevronRight size={12} />}</button>
        <div>{activity.slice(0, 3).map((item, index) => <button key={`${item.label}-${index}`} onClick={item.onClick} disabled={!item.onClick}><CheckCircle2 size={13} className={`tone-${item.tone || "success"}`} /><span><b>{item.label}</b>{item.detail && <small>{item.detail}</small>}</span></button>)}</div>
      </div>
      <div className="workspaceTrustEvidence">
        <button className="workspaceTrustLabel" onClick={onOpenEvidence} disabled={!onOpenEvidence}><FileSearch size={13} />Evidence{onOpenEvidence && <ChevronRight size={12} />}</button>
        <strong>{evidenceCount}</strong><span>reviewed source{evidenceCount === 1 ? "" : "s"}</span>
        <div>{sources.slice(0, 4).map((source) => <span key={source}>{source}</span>)}</div>
      </div>
      {relationships && <div className="workspaceTrustRelationships"><span className="workspaceTrustLabel">Relationships</span>{relationships}</div>}
      <div className="workspaceTrustConfidence">
        <div><small>Confidence</small><strong>{confidence}</strong></div>
        <button onClick={onOpenAudit} disabled={!onOpenAudit}><small>Audit status</small><strong>{auditStatus}</strong>{onOpenAudit && <ChevronRight size={12} />}</button>
      </div>
    </div>
  </section>;
}
