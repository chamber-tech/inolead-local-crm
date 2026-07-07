import { ArrowUpRight, CheckCircle2 } from "lucide-react";
import type { AskAnswer, CommandAction } from "../../types/command";

export function AskInoLeadAnswer({ answer, onAction }: { answer: AskAnswer; onAction: (action: CommandAction) => void }) {
  return <div className="askAnswer">
    <div className="askAnswerHero">
      <CheckCircle2 size={18} />
      <div><h3>{answer.answer}</h3><p>{answer.source_summary}</p></div>
      <span>{answer.ai_used ? "AI used" : "Local data"}</span>
    </div>
    {Boolean(Object.keys(answer.counts || {}).length) && <div className="askCounts">
      {Object.entries(answer.counts).slice(0, 6).map(([key, value]) => <span key={key}><b>{value}</b>{humanize(key)}</span>)}
    </div>}
    {answer.entities?.length > 0 && <div className="askEntities">
      {answer.entities.slice(0, 8).map((entity) => <button key={`${entity.type}-${entity.id}`} onClick={() => onAction({ type: "open_entity", label: "Open", page: entity.page, entityType: entity.type, entityId: Number(entity.id) || undefined })}>
        <strong>{entity.title}</strong><small>{entity.subtitle || entity.type}</small><ArrowUpRight size={14} />
      </button>)}
    </div>}
    {answer.recommendations?.length > 0 && <div className="askRecommendations">
      {answer.recommendations.slice(0, 4).map((item) => <p key={item}>{item}</p>)}
    </div>}
    {answer.limitations?.length > 0 && <div className="commandMicroNote">{answer.limitations[0]}</div>}
  </div>;
}

function humanize(value: string) {
  return value.replace(/([A-Z])/g, " $1").replace(/^./, (char) => char.toUpperCase());
}
