import { Building2, Check, FileSearch, FileText, MessageSquareText, Save, Sparkles, UserSearch } from "lucide-react";
import type { AutomationStage } from "../../types/automation";

const icons = [FileText, UserSearch, Building2, Sparkles, Building2, Sparkles, MessageSquareText, Save];

export function AutomationStepper({ stages, activeIndex, onSelect }: {
  stages: AutomationStage[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  return <ol className="automationStudioStepper" aria-label="Automation progress">
    {stages.map((stage, index) => {
      const Icon = icons[index] || FileSearch;
      const complete = stage.status === "generated" || stage.status === "reused" || stage.status === "skipped";
      const accessible = index <= activeIndex || complete;
      return <li key={stage.key} data-status={stage.status} data-active={index === activeIndex}>
        <button onClick={() => onSelect(index)} disabled={!accessible} aria-current={index === activeIndex ? "step" : undefined}>
          <span className="automationStepIcon">{complete ? <Check size={16} /> : <Icon size={16} />}</span>
          <span><b>{index + 1}. {stage.label}</b><small>{stage.description}</small></span>
        </button>
      </li>;
    })}
  </ol>;
}
