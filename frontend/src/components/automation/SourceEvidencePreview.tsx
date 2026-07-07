import { ExternalLink, FileSearch } from "lucide-react";
import type { ResearchResult } from "../../types/automation";

export function SourceEvidencePreview({ research, onDetails }: { research: ResearchResult; onDetails: () => void }) {
  const evidence = research.externalEvidenceSummary || [];
  return <article className="automationEvidencePreview">
    <header><div><span className="automationFeatureIcon"><FileSearch size={18} /></span><div><span className="uiEyebrow">Source evidence</span><h3>{evidence.length || 0} evidence items</h3></div></div><button className="iconButton" onClick={onDetails} aria-label="Review all source evidence"><ExternalLink size={16} /></button></header>
    {evidence.length ? <ul>{evidence.slice(0, 3).map((item, index) => <li key={`${item.claim}-${index}`}><b>{item.claim || "Evidence item"}</b><span>{[item.sourceType, item.confidence].filter(Boolean).join(" · ")}</span></li>)}</ul> : <p>No external evidence was returned. PDF evidence remains available in the saved run.</p>}
  </article>;
}
