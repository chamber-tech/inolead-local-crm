import { ArrowRight, Ban, Crosshair, Gift, UserRoundSearch } from "lucide-react";
import type { DecisionBrief } from "../../types/lead";
import { DecisionCopy } from "../intelligence";
import { EmptyState, GlassPanel } from "../ui";
import { confidenceLabel, widgetPreview } from "../leads/lead-display";

export function CompanyEntryBrief({ brief }: { brief: DecisionBrief | null }) {
  if (!brief) return <GlassPanel importance="high"><EmptyState title="Company Entry Brief unavailable" description="Refresh the deterministic company brief when company context is ready." /></GlassPanel>;
  const p = brief.payload || {};
  const cells = [[ArrowRight,"Next company action",p.next_company_action],[Crosshair,"Main opportunity",p.main_opportunity],[UserRoundSearch,"Best entry person",p.best_entry_person?.name ? `${p.best_entry_person.name} · ${p.best_entry_person.role||""}` : "Contact discovery required"],[ArrowRight,"Entry strategy",p.recommended_entry_strategy],[Gift,"What to offer",p.what_to_offer],[Ban,"What not to offer",p.what_not_to_offer]] as const;
  return <GlassPanel importance="critical" className="companyEntryBrief"><header><div><span className="uiEyebrow">Company Entry Brief</span><h2>{brief.title}</h2></div><span className="uiChip tone-ai">{confidenceLabel(p.confidence)}</span></header><div className="companyBriefGrid">{cells.map(([Icon,label,value],index) => {
    const preview = widgetPreview(value, { maxSentence: index === 0 ? 280 : 185, maxBullets: index === 0 ? 2 : 3 });
    return <article key={label} className={`${index === 0 ? "primaryDecision" : ""} ${preview.state === "needs_review" ? "widgetNeedsReview" : ""}`.trim()}><Icon size={17}/><div><b>{label}</b><DecisionCopy preview={preview} bulletClassName="decisionBullets"/></div></article>;
  })}</div></GlassPanel>;
}
