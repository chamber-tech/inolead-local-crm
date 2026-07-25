import { CheckSquare, Square } from "lucide-react";
import { useEffect, useState } from "react";
import type { AuditItem, AuditQueueKey } from "../../types/audit";
import { AUDIT_ISSUE_TYPE_LABELS, MAX_AUDIT_SELECTION } from "../../types/audit";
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
    case "start_here":
      return { findingItems: open, qualityItems: [] };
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
  start_here: "Start Here — Open Findings",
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
  entityFilter,
  contentFilter,
  loading,
  onSelectItem,
  onSelectAll,
  onClearAll,
  onOpenFinding,
  onResolve,
  onIgnore,
  onSkip,
  onSeverityFilter,
  onEntityFilter,
  onContentFilter,
  onOpenQuality,
}: {
  queue: AuditQueueKey;
  items: AuditItem[];
  qualityIssues: ContentQualityResult[];
  selectedIds: Set<number>;
  severityFilter: string;
  entityFilter: string;
  contentFilter: string;
  loading: boolean;
  onSelectItem: (id: number, checked: boolean) => void;
  onSelectAll: (ids: number[]) => void;
  onClearAll: () => void;
  onOpenFinding: (item: AuditItem) => void;
  onResolve: (id: number) => void;
  onIgnore: (id: number) => void;
  onSkip: (id: number) => void;
  onSeverityFilter: (s: string) => void;
  onEntityFilter: (s: string) => void;
  onContentFilter: (s: string) => void;
  onOpenQuality: (item: ContentQualityResult) => void;
}) {
  const { findingItems, qualityItems } = itemsForQueue(queue, items, qualityIssues);
  const [page, setPage] = useState(1);
  const pageSize = 50;

  const severityFiltered =
    severityFilter && queue !== "content_quality"
      ? findingItems.filter((i) => i.severity === severityFilter)
      : findingItems;
  const filtered = severityFiltered.filter((item) => (!entityFilter || item.entity_type === entityFilter) && (!contentFilter || item.issue_type === contentFilter));
  const qualityFiltered = qualityItems.filter((item) => (!entityFilter || item.entityType === entityFilter) && (!contentFilter || item.contentType === contentFilter));
  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  const visibleItems = filtered.slice((page - 1) * pageSize, page * pageSize);
  useEffect(() => setPage(1), [queue, severityFilter, entityFilter, contentFilter]);
  useEffect(() => { if (page > pageCount) setPage(pageCount); }, [page, pageCount]);

  const title = QUEUE_TITLES[queue] ?? "Findings";
  const totalCount = queue === "content_quality" ? qualityFiltered.length : filtered.length;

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
          {queue === "start_here" && <p className="auditWorkspaceIntro">Triage the highest-impact open findings first. Nothing changes until you choose and confirm an action.</p>}
        </div>
        {filtered.length > 0 && queue !== "content_quality" && queue !== "latest" && queue !== "jobs" && (
          <div style={{ display: "flex", gap: 8 }}>
            <button
              className="auditFindingAction"
              style={{ height: 28 }}
              onClick={() => onSelectAll(visibleItems.map((i) => i.id))}
            >
              Select page ({visibleItems.length})
            </button>
            {filtered.length > visibleItems.length && (
              <button className="auditFindingAction" style={{ height: 28 }} onClick={() => onSelectAll(filtered.slice(0, MAX_AUDIT_SELECTION).map((i) => i.id))}>
                Select first {Math.min(MAX_AUDIT_SELECTION, filtered.length)} matching
              </button>
            )}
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

      {queue !== "latest" && queue !== "jobs" && (
        <div className="auditFiltersRow">
          {queue !== "content_quality" && FILTER_OPTS.map((f) => (
            <button
              key={f.key}
              className={`auditFilterChip${severityFilter === f.key ? " active" : ""}`}
              onClick={() => onSeverityFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
          <select className="auditModeSelect" value={entityFilter} onChange={(event) => onEntityFilter(event.target.value)} aria-label="Filter by record type">
            <option value="">All records</option>
            {[...new Set((queue === "content_quality" ? qualityItems.map((item) => item.entityType) : findingItems.map((item) => item.entity_type)))].sort().map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          <select className="auditModeSelect" value={contentFilter} onChange={(event) => onContentFilter(event.target.value)} aria-label="Filter by content or finding type">
            <option value="">All content / findings</option>
            {[...new Set((queue === "content_quality" ? qualityItems.map((item) => item.contentType) : findingItems.map((item) => item.issue_type)))].sort().map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
        </div>
      )}

      {queue === "content_quality" ? (
        <QualityIssuesList items={qualityFiltered} onOpen={onOpenQuality} />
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
        <>
        {selectedIds.size > 0 && (
          <div className="auditSelectionNotice">
            <strong>{selectedIds.size} selected.</strong> Maximum {MAX_AUDIT_SELECTION} per action. “Select page” selects only the {pageSize}-row visible page; clear the selection before choosing another batch.
            {new Set(items.filter((item) => selectedIds.has(item.id)).map((item) => item.actionability?.fixability)).size > 1 && <span> Mixed action types detected — the preview will separate eligible and ineligible findings.</span>}
          </div>
        )}
        <div className="auditFindingsList">
          {visibleItems.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const issueLbl = item.actionability?.issueTitle || AUDIT_ISSUE_TYPE_LABELS[item.issue_type] || "Uncategorized Finding";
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
                  <div className="auditFindingTitle">{issueLbl}</div>
                  <div className="auditFindingMeta">
                    <strong>{item.entity_name || "—"}</strong> · {item.entity_type} · {item.actionability?.explanation || item.reason}
                  </div>
                  <div className="auditFindingRecommendation">Next: {item.actionability?.recommendedAction || item.recommended_action} · {fixabilityLabel(item.actionability?.fixability)} · Detected {formatRelativeDate(item.last_detected_at)}</div>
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
                      <button className="auditFindingAction" onClick={() => onSkip(item.id)} title="Skip this cycle; it may return after a later audit.">Skip</button>
                      <button
                        className="auditFindingAction"
                        onClick={() => onIgnore(item.id)}
                      >
                        Ignore permanently
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {pageCount > 1 && (
          <div className="auditPagination">
            <button className="auditFindingAction" disabled={page === 1} onClick={() => setPage((value) => Math.max(1, value - 1))}>Previous</button>
            <span>Page {page} of {pageCount} · showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, filtered.length)} of {filtered.length}</span>
            <button className="auditFindingAction" disabled={page === pageCount} onClick={() => setPage((value) => Math.min(pageCount, value + 1))}>Next</button>
          </div>
        )}
        </>
      )}
    </div>
  );
}

function fixabilityLabel(value?: string) {
  if (value === "deterministic_safe_fix") return "safe fix available";
  if (value === "interactive_ai_workflow") return "interactive AI workflow";
  return "human review";
}

function formatRelativeDate(value: string) {
  if (!value) return "recently";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "recently" : date.toLocaleDateString();
}

function QualityIssuesList({ items, onOpen }: { items: ContentQualityResult[]; onOpen: (item: ContentQualityResult) => void }) {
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
        <div key={q.id} className="auditFindingRow" onClick={() => onOpen(q)}>
          <button className="auditFindingAction" onClick={(event) => { event.stopPropagation(); onOpen(q); }}>Open editor</button>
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
