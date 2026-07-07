import { ArrowRight, Bot, CircleAlert, UserCheck } from "lucide-react";
import { GlassPanel } from "../ui";

export type CompletionItem = {
  id: string;
  title: string;
  why: string;
  action: string;
  requiresAi?: boolean;
  onAction?: () => void;
  actionLabel?: string;
};

export function IntelligenceCompletionStack({ items, title = "Intelligence completion" }: { items: CompletionItem[]; title?: string }) {
  if (!items.length) return null;
  return <GlassPanel className="completionStack"><header><div><span className="uiEyebrow">Missing intelligence</span><h2>{title}</h2></div><span className="uiChip tone-warning">{items.length} required</span></header><div>{items.map((item) => <article key={item.id}><span className="completionIcon"><CircleAlert size={15} /></span><div><b>{item.title}</b><small>{item.why}</small><p>{item.action}</p></div><span className="completionMode">{item.requiresAi ? <><Bot size={13} />AI required</> : <><UserCheck size={13} />Review</>}</span>{item.onAction && <button onClick={item.onAction}>{item.actionLabel || "Open"}<ArrowRight size={14} /></button>}</article>)}</div></GlassPanel>;
}
