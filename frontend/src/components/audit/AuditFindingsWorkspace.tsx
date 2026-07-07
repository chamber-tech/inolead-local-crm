import { CheckSquare, Square } from "lucide-react";
import type { AuditItem, AuditQueueKey } from "../../types/audit";
import { AUDIT_ISSUE_TYPE_LABELS } from "../../types/audit";
import type { ContentQualityResult } from "../../types/contentQuality";
import { AuditSeverityChip, AuditStatusChip } from "./AuditSeverityChip";

const FILTER_OPTS = [
  { key: "", label: "All" },
  { key: "critical", label: "Critical" },
  { key: "high", label: "High" },
  { key: "medium", label: "Medium" },
  { key: "low", label: "Low" },
] as const;

function itemsForQueue(
  queue: AuditQueueKey,
  items: AuditItem[],
  qualityIssues: ContentQualityResult[],
): { findingItems: AuditItem[]; qualityItems: ContentQualityResult[] } {
  const open = items.filter((i) => i.status === "open");
  const resolved = items.filter((i) => i.status !== "open");

  switch (queue) {
    case "critical":
      return { findingItems: open.filter((i) => i.severity === "critical"), qualityItems: [] };
    case "high":
      return { findingItems: open.filter((i) => i.severity === "high"), qualityItems: [] };
    case "review_required":
      return { findingItems: open.filter((i) => i.issue_type === "Needs Human Review"), qualityItems: [] };
    case "safe_auto_fix":
      return { findingItems: open.filter((i) => i.safe_auto_fix_available), qualityItems: [] };
    case "ai_refresh":
      return { findingItems: open.filter((i) => i.requires_ai), qualityItems: [] };
    case "full_refresh":
      return { findingItems: open.filter((i) => i.requires_ai || i.requires_user_confirmation), qualityItems: [] };
    case "stale_briefs":
      return { findingItems: open.filter((i) => i.issue_type === "Stale Brief"), qualityItems: [] };
    case "weak_messages":
      return {
        findingItems: open.filter(
          (i) => i.issue_type === "Weak Message" || i.issue_type === "Missing Message",
        ),
        qualityItems: [],
      };
    case "missing_profiles":
      return {
        findingItems: open.filter((i) =>
          ["Missing Data", "Needs B3", "Needs Company InoFit", "Needs Lead Entry InoFit", "Needs Opportunity InoFit"].includes(
            i.issue_type,
          ),
        ),
        qualityItems: [],
      };
    case "company_match":
      return { findingItems: open.filter((i) => i.issue_type === "Needs Company Match"), qualityItems: [] };
    case "content_quality":
      return {
        findingItems: [],
        qualityItems: qualityIssues.filter((q) => q.status === "blocked" || q.status === "warning"),
      };
    case "resolved":
      return { findingItems: resolved, qualityItems: [] };
    default:
      return { findingItems: open, qualityItems: [] };
  }
}

const QUEUE_TITLES: Record<AuditQueueKey, string> = {
  latest: "Audit Summary",
  critical: "Critical Findings",
  high: "High Findings",
  review_required: "Review Required",
  safe_auto_fix: "Safe Auto-Fix Candidates",
  ai_refresh: "AI Refresh Needed",
  full_refresh: "Full Refresh Candidates",
  stale_briefs: "Stale Briefs",
  weak_messages: "Weak / Missing Messages",
  missing_profiles: "Missing P3 / B3 / InoFit",
  company_match: "Company Match Issues",
  content_quality: "Content Quality Issues",
  jobs: "Reprocessing Jobs",
  resolved: "Resolved & Ignored",
};

export function AuditFindingsWorkspace({
  queue,
  items,
  qualityIssues,
  selectedIds,
  severityFilter,
  loading,
  onSelectItem,
  onSelectAll,
  onClearAll,
  onOpenFinding,
  onResolve,
  onIgnore,
  onSeverityFilter,
}: {
  queue: AuditQueueKey;
  items: AuditItem[];
  qualityIssues: ContentQualityResult[];
  selectedIds: Set<number>;
  severityFilter: string;
  loading: boolean;
  onSelectItem: (id: number, checked: boolean) => void;
  onSelectAll: (ids: number[]) => void;
  onClearAll: () => void;
  onOpenFinding: (item: AuditItem) => void;
  onResolve: (id: number) => void;
  onIgnore: (id: number) => void;
  onSeverityFilter: (s: string) => void;
}) {
  const { findingItems, qualityItems } = itemsForQueue(queue, items, qualityIssues);

  const filtered =
    severityFilter && queue !== "content_quality"
      ? findingItems.filter((i) => i.severity === severityFilter)
      : findingItems;

  const title = QUEUE_TITLES[queue] ?? "Findings";
  const totalCount = queue === "content_quality" ? qualityItems.length : filtered.length;

  if (loading) {
    return (
      <div className="auditWorkspace">
        <div className="auditLoadingState" style={{ padding: "var(--space-8)" }}>
          <span className="auditSpinner" />
          Loading findings…
        </div>
      </div>
    );
  }

  return (
    <div className="auditWorkspace">
      <div className="auditWorkspaceHeader">
        <div>
          <h2 className="auditWorkspaceTitle">{title}</h2>
          <span className="auditWorkspaceCount">{totalCount} item{totalCount !== 1 ? "s" : ""}</span>
        </div>
        {filtered.length > 0 && queue !== "content_quality" && queue !== "latest" && queue !== "jobs" && (
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="auditFindingAction"
              style={{ height: 28 }}
              onClick={() => onSelectAll(filtered.map((i) => i.id))}
            >
              Select page
            </button>
            {selectedIds.size > 0 && (
              <button
                className="auditFindingAction"
                style={{ height: 28 }}
                onClick={onClearAll}
              >
                Clear ({selectedIds.size})
              </button>
            )}
          </div>
        )}
      </div>

      {queue !== "content_quality" && queue !== "latest" && queue !== "jobs" && (
        <div className="auditFiltersRow">
          {FILTER_OPTS.map((f) => (
            <button
              key={f.key}
              className={`auditFilterChip${severityFilter === f.key ? " active" : ""}`}
              onClick={() => onSeverityFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {queue === "content_quality" ? (
        <QualityIssuesList items={qualityItems} />
      ) : filtered.length === 0 ? (
        <div className="auditEmptyState">
          <h3>No Findings</h3>
          <p>
            {queue === "resolved"
              ? "No findings have been resolved or ignored yet."
              : "No open findings in this category. Run an audit to refresh."}
          </p>
        </div>
      ) : (
        <div className="auditFindingsList">
          {filtered.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const issueLbl = AUDIT_ISSUE_TYPE_LABELS[item.issue_type] ?? "Uncategorized Finding";
            return (
              <div
                key={item.id}
                className={`auditFindingRow${isSelected ? " selected" : ""}`}
                onClick={() => onOpenFinding(item)}
              >
                <div
                  className="auditFindingCheck"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectItem(item.id, !isSelected);
                  }}
                >
                  {isSelected ? (
                    <CheckSquare size={16} style={{ color: "var(--accent-secondary)" }} />
                  ) : (
                    <Square size={16} style={{ color: "var(--text-soft)" }} />
                  )}
                </div>
                <AuditSeverityChip severity={item.severity} />
                <div className="auditFindingMain">
                  <div className="auditFindingTitle">{item.entity_name || "—"}</div>
                  <div className="auditFindingMeta">
                    {issueLbl} · {item.entity_type}
                    {item.reason ? ` · ${item.reason.slice(0, 60)}${item.reason.length > 60 ? "…" : ""}` : ""}
                  </div>
                </div>
                <AuditStatusChip status={item.status} />
                <div className="auditFindingActions" onClick={(e) => e.stopPropagation()}>
                  {item.status === "open" && (
                    <>
                      <button
                        className="auditFindingAction"
                        onClick={() => onResolve(item.id)}
                      >
                        Resolve
                      </button>
                      <button
                        className="auditFindingAction"
                        onClick={() => onIgnore(item.id)}
                      >
                        Ignore
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function QualityIssuesList({ items }: { items: ContentQualityResult[] }) {
  if (items.length === 0) {
    return (
      <div className="auditEmptyState">
        <h3>No Content Quality Issues</h3>
        <p>
          No blocked or warning content quality checks are stored. Issues appear here after running
          a content quality check from the Conversation, Meetings, or Proposal workspaces.
        </p>
      </div>
    );
  }

  return (
    <div className="auditFindingsList">
      {items.map((q) => (
        <div key={q.id} className="auditFindingRow">
          <div />
          <span
            className={`auditSeverityChip ${q.status === "blocked" ? "critical" : "medium"}`}
          >
            {q.status === "blocked" ? "Blocked" : "Warning"}
          </span>
          <div className="auditFindingMain">
            <div className="auditFindingTitle">
              {q.contentType} — {q.entityType} #{q.entityId}
            </div>
            <div className="auditFindingMeta">
              {q.issues.length > 0
                ? q.issues.slice(0, 2).join(" · ")
                : q.warnings.length > 0
                ? q.warnings.slice(0, 2).join(" · ")
                : "Quality issue detected"}
            </div>
          </div>
          <AuditStatusChip status={q.status} />
          <div />
        </div>
      ))}
    </div>
  );
}
