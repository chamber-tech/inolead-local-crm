import { AlertCircle, CheckCircle2 } from "lucide-react";

export function MessageQualityPanel({ issues }: { issues: string[] }) {
  return <div className={`messageQualityPanel ${issues.length?"needsReview":"clear"}`}>
    {issues.length?<><AlertCircle size={16}/><span><b>Needs review</b><small>{issues.join(" · ")}</small></span></>:<><CheckCircle2 size={16}/><span><b>Quality checks clear</b><small>Ready for a final human review.</small></span></>}
  </div>;
}
