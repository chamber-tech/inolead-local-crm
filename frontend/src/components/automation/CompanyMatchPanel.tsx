import { Building2, CheckCircle2, CircleAlert, Plus, ShieldCheck } from "lucide-react";
import type { CompanyMatch } from "../../types/automation";
import { CompanyMatchChip } from "../ui";

export function CompanyMatchPanel({ match, proposedName, onConfirm, onCreateNew, onLeaveUnassigned, onReview }: {
  match?: CompanyMatch;
  proposedName?: string;
  onConfirm: () => void;
  onCreateNew: () => void;
  onLeaveUnassigned: () => void;
  onReview: () => void;
}) {
  if (!match) return null;
  const needsDecision = match.decision === "pending_confirmation";
  return <section className="companyMatchPanel" data-decision={match.decision}>
    <header><span className="automationFeatureIcon"><Building2 size={20} /></span><div><span className="uiEyebrow">Account identity</span><h2>{match.company?.name || proposedName || "Company not identified"}</h2></div><CompanyMatchChip status={needsDecision ? "pending_confirmation" : match.decision === "auto_link" ? "matched" : match.decision} /></header>
    <div className="matchScoreLine"><span><ShieldCheck size={16} /> Match confidence</span><b>{Math.round(match.score || 0)}%</b></div>
    <p>{match.explanation}</p>
    {match.signals?.length > 0 && <div className="matchSignals">{match.signals.slice(0, 4).map((signal) => <span key={signal.signal}><CheckCircle2 size={14} /> {signal.detail}</span>)}</div>}
    {needsDecision && <div className="companyReviewNote"><CircleAlert size={17} /><span>This medium-confidence match needs your confirmation before company B3 is used or generated.</span></div>}
    {(needsDecision || match.decision === "unassigned") && <div className="automationButtonRow">
      {match.company && <button className="primary" onClick={onConfirm}><CheckCircle2 size={16} /> Use {match.company.name}</button>}
      {proposedName && <button onClick={onCreateNew}><Plus size={16} /> Create new account</button>}
      <button onClick={onReview}>Review match</button>
      <button onClick={onLeaveUnassigned}>Keep unassigned</button>
    </div>}
  </section>;
}
