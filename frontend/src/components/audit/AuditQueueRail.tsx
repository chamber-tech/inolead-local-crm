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
  PlayCircle,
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
  { key: "start_here", label: "Start Here", sub: "Triage open findings", icon: PlayCircle },
  { key: "critical", label: "Critical Findings", sub: "Immediate attention", icon: AlertCircle },
  { key: "high", label: "High Findings", sub: "Act soon", icon: AlertTriangle },
  { key: "safe_auto_fix", label: "Safe Fixes", sub: "Existing deterministic handlers", icon: Wrench },
  { key: "review_required", label: "Review Required", sub: "Human decision needed", icon: ShieldAlert },
  { key: "ai_refresh", label: "AI-Assisted", sub: "Interactive workflow only", icon: Bot },
  { dividerBefore: true, key: "missing_profiles", label: "Missing Intelligence", sub: "P3 / B3 / InoFit", icon: Search },
  { key: "weak_messages", label: "Outreach Quality", sub: "Weak / missing messages", icon: MessageSquare },
  { key: "company_match", label: "Company Match Issues", sub: "Match or link needed", icon: Building2 },
  { key: "content_quality", label: "Content Quality Issues", sub: "Blocked or warning content", icon: AlertTriangle },
  { key: "stale_briefs", label: "Stale Briefs", sub: "Meeting / decision prep", icon: Briefcase },
  { key: "full_refresh", label: "Guarded Full Review", sub: "Selected findings only", icon: RefreshCw },
  { dividerBefore: true, key: "resolved", label: "Resolved / Ignored / Skipped", sub: "Closed or deferred", icon: Archive },
  { key: "jobs", label: "Action Jobs", sub: "Pending and completed", icon: Zap },
  { key: "latest", label: "Run History", sub: "Previous explicit audits", icon: FileSearch },
];

function countFor(key: AuditQueueKey, items: AuditItem[], jobs: ReprocessingJob[], qualityIssues: ContentQualityResult[]): number {
  const open = items.filter((i) => i.status === "open");
  switch (key) {
    case "start_here": return open.length;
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
