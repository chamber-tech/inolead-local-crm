import { AlertTriangle, ArrowUpRight, Sparkles } from "lucide-react";
import { AIChip, PriorityChip } from "../ui";
import { Deck } from "./Deck";
import type { BriefViewModel, Importance } from "./types";

export function DecisionBriefCard({ brief, importance = "medium", onOpen }: { brief: BriefViewModel; importance?: Importance; onOpen?: () => void }) {
  const contentCount = [brief.summary, brief.bestAngle, brief.sayThis, brief.avoidThis, brief.risk, brief.nextAction].filter(Boolean).length;
  const sparse = contentCount <= 2;
  return <article className={`decisionBriefCard importance-${importance} ${sparse ? "sparseBrief" : ""}`}>
    <header><AIChip>{brief.briefType || "Decision brief"}</AIChip><PriorityChip level={brief.priority} /></header>
    <h3>{brief.title}</h3>
    <div className="briefDecisionFields">
      {brief.summary && <div className="briefField briefWhy"><b>Why this matters</b><span>{brief.summary}</span></div>}
      {brief.bestAngle && <div className="briefField briefSignal"><Sparkles size={15} /><span><b>Best angle</b>{brief.bestAngle}</span></div>}
    </div>
    {(brief.sayThis || brief.avoidThis) && <div className="briefGuidance">
      {brief.sayThis && <span><b>Say this</b>{brief.sayThis}</span>}
      {brief.avoidThis && <span><b>Avoid this</b>{brief.avoidThis}</span>}
    </div>}
    {brief.risk && <div className="briefRiskNote" aria-label={`Risk note: ${brief.risk}`} title={brief.risk}><AlertTriangle size={13} /><span>Risk noted</span></div>}
    {brief.nextAction && <footer><span>{brief.nextAction}</span>{onOpen && <button className="iconButton" onClick={onOpen} aria-label={`Open ${brief.title}`}><ArrowUpRight size={16} /></button>}</footer>}
    {sparse && <span className="briefMoreHint">More details</span>}
  </article>;
}

export function DecisionBriefDeck({ briefs, onOpen }: { briefs: BriefViewModel[]; onOpen?: (brief: BriefViewModel) => void }) {
  return <Deck items={briefs} label="Decision brief deck" onOpen={onOpen} renderItem={(brief, active) => <DecisionBriefCard brief={brief} importance={active ? "high" : "medium"} />} />;
}
