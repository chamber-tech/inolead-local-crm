import { ArrowRight, Brain, Compass, MessageCircle, ShieldCheck, Target, ThumbsDown, UserRound } from "lucide-react";
import { EmptyState, GlassPanel } from "../ui";
import { DecisionWidget } from "../intelligence";
import { intelligenceSections, widgetPreview } from "./lead-display";

const specs = [
  { Icon: Brain, title: "Persona summary", keys: ["executiveSummary"], className: "p3Persona" },
  { Icon: UserRound, title: "Role relevance", keys: ["roleRelevance"], className: "" },
  { Icon: Target, title: "Likely priorities", keys: ["likelyPriorities", "painsOrTriggers"], className: "" },
  { Icon: MessageCircle, title: "Communication style", keys: ["communicationStyle"], className: "" },
  { Icon: Compass, title: "Recommended angle", keys: ["recommendedAngle"], className: "p3Decision" },
  { Icon: ThumbsDown, title: "Do / Avoid", keys: ["doSay", "avoidSaying", "objectionsRisks"], className: "" },
  { Icon: ArrowRight, title: "Next best action", keys: ["nextBestAction"], className: "p3Decision" },
  { Icon: ShieldCheck, title: "Evidence / confidence", keys: ["evidenceConfidence"], className: "p3Evidence" }
] as const;

export function P3Carousel({ text, onOpen }: { text?: string; onOpen: () => void }) {
  if (!text?.trim()) return <GlassPanel><EmptyState title="P3 is not available" description="Run the lead intelligence workflow when you are ready." /></GlassPanel>;
  const sections = intelligenceSections(text, "leadP3");
  const cards = specs.map((spec) => {
    const values = spec.keys.map((key) => sections.find((item) => item.key === key)?.body).filter(Boolean);
    const preview = widgetPreview(values.join("; "), { maxSentence: spec.className === "p3Persona" ? 220 : 170, maxBullets: spec.keys.length > 1 ? 3 : 2 });
    return { ...spec, preview };
  });
  const needsReview = cards.filter((card) => card.preview.state === "needs_review").length;

  return <GlassPanel className="profileDeck p3DecisionBoard">
    <div className="moduleTitle">
      <div><span className="uiEyebrow">Person intelligence · cached</span><h2>P3 decision board</h2></div>
      <div className="moduleActions">{needsReview > 0 && <span className="uiChip tone-warning">{needsReview} need review</span>}<button onClick={onOpen}>{needsReview ? "Review P3" : "View full P3"}</button></div>
    </div>
    <div className="p3BoardGrid">{cards.map(({ Icon, title, className, preview }) => <DecisionWidget key={title} title={title} className={className} icon={<Icon size={16}/>} preview={preview}/>)}</div>
  </GlassPanel>;
}
