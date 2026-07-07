import { ArrowUpRight, MessageSquareText, Route, TimerReset } from "lucide-react";
import { GlassPanel, StatusChip } from "../ui";
import type { CriticalAction, DashboardBrief, DashboardCommandCenter } from "../../types/dashboard";

export function UrgentQueue({ data, language, onOpen, onOpenMessages, onOpenFollowups }: {
  data: DashboardCommandCenter;
  language: "fa" | "en";
  onOpen: (item: DashboardBrief | CriticalAction) => void;
  onOpenMessages?: (items: DashboardBrief[]) => void;
  onOpenFollowups?: (items: CriticalAction[]) => void;
}) {
  const isFa = language === "fa";
  const activeBrief = data.decision_briefs.find(active) || data.relationship_risks.find(active);
  const nextMove: DashboardBrief | CriticalAction | undefined = activeBrief || data.critical_actions[0];
  const followups = (data.daily_brief?.payload.followups_due as CriticalAction[] | undefined) || [];
  const messages = data.message_improvement_queue.filter(active);
  const nextMoveText = activeBrief?.payload.next_action || activeBrief?.payload.recommended_action || activeBrief?.summary
    || data.critical_actions[0]?.next_action || (isFa ? "حرکت بعدی را از بریف فعال انتخاب کنید" : "Choose the next move from the active brief");

  return <GlassPanel importance="low" className="urgentQueue decisionStack is-high-widget">
    <header><div><span className="uiEyebrow">{isFa ? "فرمان‌های بعدی" : "Next decisions"}</span><h2>{isFa ? "حرکت بعدی پیشنهادی" : "Recommended next move"}</h2></div><span className="decisionStackSignal" aria-hidden="true" /></header>
    <div className="decisionStackItems">
      <button disabled={!nextMove} onClick={() => nextMove && onOpen(nextMove)}>
        <span className="decisionStackIcon intelligence"><Route size={17} /></span>
        <span><small>{isFa ? "حرکت بعدی" : "Next move"}</small><strong>{nextMoveText}</strong></span>
        <span className="decisionStackAction">{isFa ? "بازکردن" : "Open"}</span><ArrowUpRight size={15} />
      </button>
      <button disabled={!followups.length} onClick={() => followups.length && onOpenFollowups?.(followups)}>
        <span className="decisionStackIcon"><TimerReset size={17} /></span>
        <span><small>{isFa ? "پیگیری‌های سررسیدشده" : "Follow-ups due"}</small><strong>{followups.length} {isFa ? "مورد نیازمند اقدام" : "need action"}</strong></span>
        <StatusChip status={followups.length ? "Due" : "Clear"} /><ArrowUpRight size={15} />
      </button>
      <button disabled={!messages.length} onClick={() => messages.length && onOpenMessages?.(messages)}>
        <span className="decisionStackIcon"><MessageSquareText size={17} /></span>
        <span><small>{isFa ? "پیام‌های نیازمند بهبود" : "Messages to improve"}</small><strong>{messages.length} {isFa ? "پیام با مشکل کیفیت" : "flagged by quality rules"}</strong></span>
        <span className="decisionStackAction">{isFa ? "بهبود" : "Improve"}</span><ArrowUpRight size={15} />
      </button>
    </div>
  </GlassPanel>;
}

function active(brief: DashboardBrief) {
  return brief.status === "active";
}
