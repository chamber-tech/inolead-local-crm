import { Brain, Compass, MessageCircle, ShieldCheck, Sparkles, Target, ThumbsDown, ThumbsUp } from "lucide-react";
import { Deck } from "../intelligence/Deck";
import { EmptyState, GlassPanel } from "../ui";
import { intelligenceSections, short } from "./lead-display";

export function P3Carousel({ text, onOpen }: { text?: string; onOpen: () => void }) {
  if (!text?.trim()) return <GlassPanel><EmptyState title="P3 is not available" description="Run the lead intelligence workflow when you are ready." /></GlassPanel>;
  const source = intelligenceSections(text, "leadP3");
  const specs = [[MessageCircle, "Communication Style"], [Target, "Key Drivers"], [Brain, "Thinking Style"], [Compass, "Best Opening Angle"], [ThumbsUp, "Do"], [ThumbsDown, "Don't"], [ShieldCheck, "Confidence"], [Sparkles, "Ethical Note"]] as const;
  const cards = specs.map(([Icon, title], index) => ({ id: title, Icon, title, body: source.find((item) => item.title.toLowerCase().includes(title.split(" ")[0].toLowerCase()))?.body || source[index % source.length]?.body }));
  return <div className="profileDeck"><div className="moduleTitle"><div><span className="uiEyebrow">Person intelligence · cached</span><h2>P3 Snapshot</h2></div><button onClick={onOpen}>View full P3</button></div><Deck items={cards} label="P3 insights" renderItem={(item) => <article className="profileInsightCard"><item.Icon size={18} /><h3>{item.title}</h3><p>{short(item.body, 240)}</p></article>} /></div>;
}
