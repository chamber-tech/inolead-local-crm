import {
  AlertCircle,
  AlertTriangle,
  Archive,
  Bot,
  Briefcase,
  Building2,
  FileSearch,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  Wrench,
  Zap,
} from "lucide-react";
import type { AuditItem, AuditQueueKey, AuditRun, ReprocessingJob } from "../../types/audit";
import type { ContentQualityResult } from "../../types/contentQuality";

type QueueDef = {
  key: AuditQueueKey;
  label: string;
  sub: string;
  icon: React.ElementType;
  countKey?: string;
  dividerBefore?: boolean;
};

const QUEUES: QueueDef[] = [
  { key: "latest", label: "Latest Audit", sub: "Run summary & history", icon: FileSearch },
  { dividerBefore: true, key: "critical", label: "Critical Findings", sub: "Immediate attention", icon: AlertCircle },
  { key: "high", label: "High Findings", sub: "Act soon", icon: AlertTriangle },
  { key: "review_required", label: "Review Required", sub: "Needs human review", icon: ShieldAlert },
  { dividerBefore: true, key: "safe_auto_fix", label: "Safe Auto-Fix", sub: "Deterministic only", icon: Wrench },
  { key: "ai_refresh", label: "AI Refresh Needed", sub: "AI required after confirm", icon: Bot },
  { key: "full_refresh", label: "Full Refresh", sub: "Selected entities only", icon: RefreshCw },
  { dividerBefore: true, key: "stale_briefs", label: "Stale Briefs", sub: "Brief needs update", icon: Briefcase },
  { key: "weak_messages", label: "Weak / Missing Messages", sub: "Outreach gap", icon: MessageSquare },
  { key: "missing_profiles", label: "Missing P3 / B3 / InoFit", sub: "Intelligence gap", icon: Search },
  { key: "company_match", label: "Company Match Issues", sub: "Match or link needed", icon: Building2 },
  { key: "content_quality", label: "Content Quality Issues", sub: "Blocked or warning content", icon: AlertTriangle },
  { dividerBefore: true, key: "jobs", label: "Reprocessing Jobs", sub: "Job history & status", icon: Zap },
  { key: "resolved", label: "Resolved / Ignored", sub: "Closed findings", icon: Archive },
];

function countFor(key: AuditQueueKey, items: AuditItem[], jobs: ReprocessingJob[], qualityIssues: ContentQualityResult[]): number {
  const open = items.filter((i) => i.status === "open");
  switch (key) {
    case "critical": return open.filter((i) => i.severity === "critical").length;
    case "high": return open.filter((i) => i.severity === "high").length;
    case "review_required": return open.filter((i) => i.issue_type === "Needs Human Review").length;
    case "safe_auto_fix": return open.filter((i) => i.safe_auto_fix_available).length;
    case "ai_refresh": return open.filter((i) => i.requires_ai).length;
    case "full_refresh": return open.filter((i) => i.requires_ai || i.requires_user_confirmation).length;
    case "stale_briefs": return open.filter((i) => i.issue_type === "Stale Brief").length;
    case "weak_messages": return open.filter((i) => i.issue_type === "Weak Message" || i.issue_type === "Missing Message").length;
    case "missing_profiles": return open.filter((i) => ["Missing Data", "Needs B3", "Needs Company InoFit", "Needs Lead Entry InoFit", "Needs Opportunity InoFit"].includes(i.issue_type)).length;
    case "company_match": return open.filter((i) => i.issue_type === "Needs Company Match").length;
    case "content_quality": return qualityIssues.filter((q) => q.status === "blocked" || q.status === "warning").length;
    case "jobs": return jobs.filter((j) => j.status === "pending" || j.status === "running").length;
    case "resolved": return items.filter((i) => i.status === "resolved" || i.status === "ignored").length;
    default: return 0;
  }
}

function countClass(key: AuditQueueKey, n: number): string {
  if (n === 0) return "";
  if (key === "critical") return "critical";
  if (key === "high") return "high";
  if (key === "jobs") return "running";
  if (n > 0 && (key === "review_required" || key === "weak_messages" || key === "missing_profiles")) return "medium";
  return "";
}

export function AuditQueueRail({
  activeQueue,
  latestRun,
  items,
  jobs,
  qualityIssues,
  onSelect,
}: {
  activeQueue: AuditQueueKey;
  latestRun: AuditRun | null;
  items: AuditItem[];
  jobs: ReprocessingJob[];
  qualityIssues: ContentQualityResult[];
  onSelect: (key: AuditQueueKey) => void;
}) {
  return (
    <div className="auditQueueRail">
      <div className="auditRailHeader">Audit & Reprocessing</div>
      {QUEUES.map(({ key, label, sub, icon: Icon, dividerBefore }) => {
        const n = countFor(key, items, jobs, qualityIssues);
        const cls = countClass(key, n);
        const isLatest = key === "latest";
        const subLabel = isLatest && latestRun
          ? latestRun.completed_at
            ? `Ran ${new Date(latestRun.completed_at).toLocaleDateString()}`
            : "Running…"
          : sub;
        return (
          <div key={key}>
            {dividerBefore && <div className="auditRailDivider" />}
            <button
              className={`auditQueueBtn${activeQueue === key ? " active" : ""}`}
              onClick={() => onSelect(key)}
            >
              <Icon size={16} className="auditQueueIcon" />
              <div className="auditQueueLabelGroup">
                <span className="auditQueueLabel">{label}</span>
                <span className="auditQueueSub">{subLabel}</span>
              </div>
              {!isLatest && (
                <span className={`auditQueueCount${cls ? ` ${cls}` : ""}`}>{n}</span>
              )}
            </button>
          </div>
        );
      })}
    </div>
  );
}
