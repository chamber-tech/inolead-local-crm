import { Clipboard, PencilLine, ShieldCheck, Sparkles } from "lucide-react";
import type { ContentQualityResult } from "../../types/contentQuality";
import { ContentQualityBadge } from "./ContentQualityBadge";

export function ContentQualityPanel({ quality, compact=false, busy=false, checking=false, aiRunning=false, missingContext, localError, localNotice, onOpen, onEdit, onCheck, onAiReview, onApproveWarning }: {
  quality?:ContentQualityResult|null;compact?:boolean;busy?:boolean;checking?:boolean;aiRunning?:boolean;missingContext?:string;localError?:string;localNotice?:string;onOpen?:()=>void;onEdit?:()=>void;onCheck?:()=>void;onAiReview?:()=>void;onApproveWarning?:()=>void;
}) {
  const issueCount=(quality?.issues.length||0)+(quality?.blockedReasons.length||0);const warningCount=quality?.warnings.length||0;const actionBusy=busy||checking||aiRunning;
  const copySummary=async()=>{const lines=[`Quality: ${quality?.status||"not checked"}`,quality?.score!=null?`Score: ${quality.score}`:"",...((quality?.blockedReasons||[]).map(value=>`Blocked: ${value}`)),...((quality?.issues||[]).map(value=>`Issue: ${value}`)),...((quality?.warnings||[]).map(value=>`Warning: ${value}`)),...((quality?.suggestions||[]).map(value=>`Suggestion: ${value}`))].filter(Boolean);await navigator.clipboard.writeText(lines.join("\n"));};
  if(compact)return <div className="contentQualityCompact"><ContentQualityBadge quality={quality} compact/><span>{quality?`${issueCount} issues · ${warningCount} warnings`:"Run a local quality check before approval."}</span><button onClick={onOpen}>Details</button></div>;
  return <section className="contentQualityPanel">
    <header><div><span className="uiEyebrow">Content Quality Gate</span><h3>Review status</h3></div><ContentQualityBadge quality={quality}/></header>
    <dl><div><dt>Score</dt><dd>{quality?.score??"—"}</dd></div><div><dt>Issues</dt><dd>{issueCount}</dd></div><div><dt>Warnings</dt><dd>{warningCount}</dd></div><div><dt>Confidence</dt><dd>{quality?.confidence||"—"}</dd></div><div><dt>Checked by</dt><dd>{quality?.checkedBy||"—"}</dd></div><div><dt>Last checked</dt><dd>{formatDate(quality?.checkedAt)}</dd></div></dl>
    {checking&&<div className="qualityFeedback qualityFeedback-notice" role="status">Checking deterministic rules only. No AI review is running.</div>}
    {aiRunning&&<div className="qualityFeedback qualityFeedback-notice" role="status">Running AI review. Content will not be rewritten, approved, exported, or sent.</div>}
    {missingContext&&<div className="qualityFeedback qualityFeedback-warning" role="status">{missingContext}</div>}
    {!quality&&!actionBusy&&!localError&&!missingContext&&<p className="qualityEmptyNote">Not checked yet. Run Quality Check to see deterministic results before approval.</p>}
    {quality?.checkedBy==="deterministic"&&!aiRunning&&<p className="qualityEmptyNote">AI review is available as a separate confirmed action. It will only add review feedback.</p>}
    {quality&&<div className="qualityFindings">{quality.blockedReasons.length>0&&<FindingList title="Hard safety blocks" values={quality.blockedReasons} tone="blocked"/>}{quality.issues.length>0&&<FindingList title="Review issues" values={quality.issues}/>}{quality.warnings.length>0&&<FindingList title="Review warnings" values={quality.warnings} tone="warning"/>}{quality.suggestions.length>0&&<FindingList title="Suggested fixes" values={quality.suggestions} tone="suggestion"/>}{quality.checkedBy!=="deterministic"&&<AiAssessment metadata={quality.metadata}/>}</div>}
    <div className="qualityActions">
      {onEdit&&<button onClick={onEdit} disabled={actionBusy}><PencilLine size={15}/>Open editor</button>}
      {onCheck&&<button onClick={onCheck} disabled={actionBusy||Boolean(missingContext)}><ShieldCheck size={15}/>{checking?"Checking...":"Run Quality Check"}</button>}
      {onAiReview&&<button onClick={onAiReview} disabled={actionBusy||Boolean(missingContext)}><Sparkles size={15}/>{aiRunning?"Running AI...":"Run AI Review"}</button>}
      {quality&&<button onClick={()=>void copySummary()}><Clipboard size={15}/>Copy Quality Summary</button>}
      {quality?.status==="warning"&&onApproveWarning&&<button className="primary" onClick={onApproveWarning} disabled={actionBusy}>Approve anyway</button>}
    </div>
    {localError&&<div className="qualityFeedback qualityFeedback-error" role="alert">{localError}</div>}
    {localNotice&&<div className="qualityFeedback qualityFeedback-notice" role="status">{localNotice}</div>}
  </section>;
}
function FindingList({title,values,tone="issue"}:{title:string;values:string[];tone?:string}){return <div className={`qualityFinding tone-${tone}`}><b>{title}</b><ul>{values.slice(0,5).map(value=><li key={value}>{value}</li>)}</ul></div>;}
function AiAssessment({metadata}:{metadata?:Record<string,unknown>}){const rows=[["Risk",metadata?.riskLevel],["Recommended action",metadata?.recommendedAction],["Tone",metadata?.toneAssessment],["Personalization",metadata?.personalizationAssessment]].filter((row)=>Boolean(row[1]));return rows.length?<div className="qualityAiAssessment"><b>AI assessment</b>{rows.map(([label,value])=><div key={String(label)}><span>{String(label)}</span><p>{String(value)}</p></div>)}</div>:null;}
function formatDate(value?:string){if(!value)return"Not checked";const date=new Date(value);return Number.isNaN(date.getTime())?value:date.toLocaleString();}
