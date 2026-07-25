import { ArrowRight, Box, MessageSquareQuote, ShieldAlert, Sparkles, Target } from "lucide-react";
import type { DecisionBrief } from "../../types/lead";
import { DecisionCopy } from "../intelligence";
import { EmptyState, GlassPanel } from "../ui";
import { confidenceLabel, widgetPreview } from "./lead-display";

export function LeadDecisionBrief({ brief }: { brief: DecisionBrief | null }) {
  if (!brief) return <GlassPanel importance="high" className="leadDecisionSurface"><EmptyState title="Decision brief unavailable" description="Refresh the cached deterministic brief from the audit workflow." /></GlassPanel>;
  const p = brief.payload || {};
  const cells = [
    [ArrowRight, "Next action", p.next_action],
    [Sparkles, "Best angle", p.best_angle],
    [MessageSquareQuote, "Say this", p.say_this],
    [ShieldAlert, "Avoid this", p.avoid_this],
    [Box, "Asset needed", p.asset_needed],
    [Target, "Why this lead matters", p.why_this_lead_matters || p.why_this_matters || brief.summary]
  ] as const;
  return <GlassPanel importance="critical" className="leadDecisionSurface"><header><div><span className="uiEyebrow">Lead Decision Brief</span><h2>{brief.title}</h2></div><div><span className="uiChip tone-ai">{confidenceLabel(p.confidence)}</span><span className="uiChip tone-neutral">{brief.generated_at ? new Date(brief.generated_at).toLocaleDateString() : "Cached"}</span></div></header><div className="leadDecisionGrid">{cells.map(([Icon, label, value], index) => {
    const preview = widgetPreview(value, { maxSentence: index === 0 ? 280 : 185, maxBullets: index === 0 ? 2 : 3 });
    return <article key={label} className={`${index === 0 ? "primaryDecision" : ""} ${preview.state === "needs_review" ? "widgetNeedsReview" : ""}`.trim()}><Icon size={17} /><div><b>{label}</b><DecisionCopy preview={preview} bulletClassName="decisionBullets" /></div></article>;
  })}</div></GlassPanel>;
}
