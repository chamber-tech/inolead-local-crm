import { AlertTriangle, MoreHorizontal, PanelRightOpen, Pin, RefreshCw } from "lucide-react";
import type { Lang } from "../../types/lead";
import type { BattleFieldWorkspacePresentation } from "../../types/battlefieldWorkspace";
import { StatusChip } from "../ui";

export function BattleFieldCompactHeader({ workspace, lang, onContext, onRefresh, onReview, onLead, onCompany }: {
  workspace: BattleFieldWorkspacePresentation; lang: Lang; onContext: () => void; onRefresh: () => void; onReview: () => void;
  onLead: () => void; onCompany: () => void;
}) {
  const item = workspace.battlefield; const fa = lang === "fa";
  return <header className="bfChatHeader">
    <div className="bfChatIdentity"><button className="bfIdentityLink" onClick={onLead}>{item.lead.label}</button><span><button className="bfIdentityLink secondary" onClick={onCompany}>{item.company.label}</button> · {item.opportunity.label}</span></div>
    <div className="bfChatState"><StatusChip status={item.lifecycleStage} /><span>{item.language}</span>{item.pinned && <span><Pin size={12} />{fa ? "سنجاق‌شده" : "Pinned"}</span>}{item.reviewRequired && <button onClick={onReview}><AlertTriangle size={13} />{fa ? "بازبینی لازم" : "Review required"}</button>}</div>
    <div className="bfChatHeaderActions"><button onClick={onContext}><PanelRightOpen size={16} />{fa ? "Context" : "Context"}</button><button onClick={onRefresh} aria-label={fa ? "تازه‌سازی" : "Refresh"}><RefreshCw size={16} /></button><button onClick={onReview} aria-label={fa ? "عملیات بیشتر" : "More actions"}><MoreHorizontal size={17} /></button></div>
  </header>;
}
