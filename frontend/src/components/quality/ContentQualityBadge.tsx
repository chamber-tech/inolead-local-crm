import { AlertTriangle, Ban, CheckCircle2, CircleHelp } from "lucide-react";
import type { ContentQualityResult, ContentQualityStatus } from "../../types/contentQuality";

export function ContentQualityBadge({ quality, compact = false }: { quality?: ContentQualityResult|null; compact?: boolean }) {
  const status:ContentQualityStatus=quality?.status||"not_checked";
  const config={passed:{label:"Passed",icon:CheckCircle2},warning:{label:"Needs review",icon:AlertTriangle},blocked:{label:"Hard blocked",icon:Ban},not_checked:{label:"Not Checked",icon:CircleHelp}}[status];
  const Icon=config.icon;return <span className={`contentQualityBadge status-${status} ${compact?"compact":""}`}><Icon size={compact?12:14}/><b>{config.label}</b>{quality?.score!=null&&<em>{quality.score}</em>}</span>;
}
