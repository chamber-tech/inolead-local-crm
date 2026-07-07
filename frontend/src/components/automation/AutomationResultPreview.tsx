import { ArrowUpRight, Building2, FileText, Sparkles, UserRound } from "lucide-react";
import type { B3Result, FitOpportunity, FitResult, ResearchResult } from "../../types/automation";
import { AIChip, StatusChip } from "../ui";

export function LeadPreview({ research, onDetails }: { research: ResearchResult; onDetails: () => void }) {
  const lead = research.lead || {};
  return <article className="automationPreviewCard leadPreviewCard">
    <header><span className="automationFeatureIcon"><UserRound size={19} /></span><div><span className="uiEyebrow">Extracted lead</span><h3>{lead.name || "Identity needs review"}</h3></div><StatusChip status={lead.name ? "Ready" : "Needs review"} /></header>
    <dl className="automationIdentityGrid">
      <div><dt>Role</dt><dd>{lead.jobTitle || "Not found"}</dd></div>
      <div><dt>Company</dt><dd>{lead.company || "Not found"}</dd></div>
      <div><dt>Location</dt><dd>{lead.location || "Not found"}</dd></div>
      <div><dt>Priority</dt><dd>{lead.priorityLevel || lead.priorityScore || "Not scored"}</dd></div>
    </dl>
    <button className="textAction" onClick={onDetails}>Review extracted identity <ArrowUpRight size={15} /></button>
  </article>;
}

export function IntelligencePreview({ type, value, status, summary, onDetails }: {
  type: "P3" | "B3" | "InoFit";
  value: unknown;
  status: string;
  summary?: string;
  onDetails: () => void;
}) {
  const Icon = type === "B3" ? Building2 : type === "InoFit" ? Sparkles : FileText;
  return <article className="automationPreviewCard intelligencePreviewCard">
    <header><span className="automationFeatureIcon"><Icon size={19} /></span><div><span className="uiEyebrow">{type === "P3" ? "Person intelligence" : type === "B3" ? "Account intelligence" : "Collaboration fit"}</span><h3>{type}</h3></div><AIChip>{status}</AIChip></header>
    <p>{summary || excerpt(value, 260) || "Not generated yet."}</p>
    <button className="textAction" onClick={onDetails} disabled={!hasValue(value)}>Review {type} <ArrowUpRight size={15} /></button>
  </article>;
}

export function OpportunitySelector({ fit, selectedId, onSelect }: { fit: FitResult; selectedId: string; onSelect: (value: string) => void }) {
  const opportunities = fit.opportunities || [];
  return <div className="automationOpportunityList">
    {opportunities.map((item: FitOpportunity) => <button key={item.id} className={selectedId === item.id ? "selected" : ""} onClick={() => onSelect(item.id)}>
      <span><b>{item.title || item.type || "Collaboration angle"}</b><small>{item.whyFit || item.firstScope || ""}</small></span><strong>{Math.round(item.score || 0)}</strong>
    </button>)}
  </div>;
}

export function b3Summary(b3?: B3Result | null) { return excerpt(b3?.businessContext || b3?.b3Card || b3?.b3Snapshot, 260); }
export function excerpt(value: unknown, limit = 220) {
  const text = reportText(value).replace(/[#*_`>|\[\]]/g, " ").replace(/\s+/g, " ").trim();
  return text.length > limit ? `${text.slice(0, limit).trim()}...` : text;
}
export function reportText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(reportText).filter(Boolean).join("\n");
  if (typeof value === "object") return Object.entries(value as Record<string, unknown>).map(([key, item]) => `${humanize(key)}: ${reportText(item)}`).join("\n");
  return String(value);
}
export function hasValue(value: unknown) { return Boolean(reportText(value).trim()); }
function humanize(value: string) { return value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase()); }
