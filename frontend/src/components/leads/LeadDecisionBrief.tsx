import { ArrowRight, Box, MessageSquareQuote, ShieldAlert, Sparkles, Target } from "lucide-react";
import type { DecisionBrief } from "../../types/lead";
import { EmptyState, GlassPanel } from "../ui";
import { short } from "./lead-display";

export function LeadDecisionBrief({ brief }: { brief: DecisionBrief | null }) {
  if (!brief) return <GlassPanel importance="high" className="leadDecisionSurface"><EmptyState title="Decision brief unavailable" description="Refresh the cached deterministic brief from the audit workflow." /></GlassPanel>;
  const p = brief.payload || {};
  const cells = [
    [Target, "Why this lead matters", p.why_this_lead_matters || p.why_this_matters || brief.summary],
    [Sparkles, "Best angle", p.best_angle],
    [MessageSquareQuote, "Say this", p.say_this],
    [ShieldAlert, "Avoid this", p.avoid_this],
    [ArrowRight, "Next action", p.next_action],
    [Box, "Asset needed", p.asset_needed]
  ] as const;
  return <GlassPanel importance="critical" className="leadDecisionSurface"><header><div><span className="uiEyebrow">Lead Decision Brief</span><h2>{brief.title}</h2></div><div><span className="uiChip tone-ai">{p.confidence || "Current"}</span><span className="uiChip tone-neutral">{brief.generated_at ? new Date(brief.generated_at).toLocaleDateString() : "Cached"}</span></div></header><div className="leadDecisionGrid">{cells.map(([Icon, label, value]) => <article key={label}><Icon size={17} /><div><b>{label}</b><p>{short(value, 220)}</p></div></article>)}</div></GlassPanel>;
}
