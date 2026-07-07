import { CalendarPlus, Crosshair, Sparkles } from "lucide-react";
import { HeroActionCard, NextActionButton, PriorityChip } from "../ui";
import { importanceClass, type CriticalAction, type DashboardCommandCenter } from "../../types/dashboard";

export function DashboardHero({ data, language, onOpenLead, onOpenAction, onSchedule }: {
  data: DashboardCommandCenter;
  language: "fa" | "en";
  onOpenLead: (id: number) => void;
  onOpenAction: (action: CriticalAction) => void;
  onSchedule: () => void;
}) {
  const isFa = language === "fa";
  const action = data.critical_actions[0];
  const leadId = action?.lead_id || action?.leadId;
  const quiet = !action;
  const title = quiet
    ? (isFa ? "امروز اقدام بحرانی ندارید" : data.quiet_state.title || "No critical action today")
    : action.title || (action.name ? `${isFa ? "پیگیری با" : "Follow up with"} ${action.name}` : isFa ? "اقدام مهم امروز" : "Today's most important action");
  const nextAction = action?.next_action || data.quiet_state.next_focus || (isFa ? "لید آماده‌ی بعدی را بررسی کنید." : "Review the next ready lead.");
  const why = action?.reason || (quiet
    ? (isFa ? "در حال حاضر پاسخ، پیگیری یا ریسک فوریِ حل‌نشده‌ای وجود ندارد." : "There is no unresolved reply, overdue follow-up, or immediate account risk.")
    : (isFa ? "این مورد زمان‌حساس است و بیشترین اثر را بر حرکت بعدی پایپ‌لاین دارد." : "This is time-sensitive and has the strongest impact on the next pipeline move."));

  const impact = action?.priority || (quiet ? "Focus" : "High impact");

  return <HeroActionCard
    className={`${importanceClass.critical} ${quiet ? "quietHero" : "criticalHero"}`}
    eyebrow={isFa ? "مهم‌ترین اقدام امروز" : "Today's most important action"}
    title={title}
    summary={`${why} ${isFa ? "اقدام پیشنهادی:" : "Recommended action:"} ${nextAction}`}
    action={<>
      <span className="heroMonochromePriority"><PriorityChip level={action?.priority || (quiet ? "Low" : "High")} /></span>
      <NextActionButton onClick={() => leadId ? onOpenLead(leadId) : onOpenAction(action || {})} label={isFa ? "بازکردن اقدام اصلی" : "Open primary action"}>
        {leadId ? (isFa ? "بازکردن لید" : "Open lead") : (isFa ? "بررسی اقدام" : "Review action")}
      </NextActionButton>
      <button className="heroSecondaryAction" onClick={onSchedule}><CalendarPlus size={16} />{isFa ? "برنامه‌ریزی جلسه" : "Schedule meeting"}</button>
    </>}
    aside={<div className="heroIntelligence" aria-label={isFa ? "سیگنال اقدام بعدی" : "Next action intelligence signal"}>
      <div className="actionTarget" aria-hidden="true">
        <span className="targetOrbit orbitOuter" />
        <span className="targetOrbit orbitMiddle" />
        <span className="targetOrbit orbitInner" />
        <span className="targetNode targetNodeOne" />
        <span className="targetNode targetNodeTwo" />
        <Crosshair size={30} />
      </div>
      <div className="targetReadout">
        <span><Sparkles size={14} />{isFa ? "سیگنال هوشمند" : "Intelligence signal"}</span>
        <strong>{impact}</strong>
        <small>{isFa ? "حرکت بعدی مشخص است" : "Next move identified"}</small>
      </div>
    </div>}
  />;
}
