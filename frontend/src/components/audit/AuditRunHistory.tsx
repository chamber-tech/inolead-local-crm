import { Clock, PlayCircle } from "lucide-react";
import type { AuditRun } from "../../types/audit";
import { AuditStatusChip } from "./AuditSeverityChip";

function duration(run: AuditRun): string {
  if (!run.started_at || !run.completed_at) return "";
  const ms = new Date(run.completed_at).getTime() - new Date(run.started_at).getTime();
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

export function AuditRunHistory({
  runs,
  activeRunId,
  loading,
  onSelect,
  onRunAudit,
}: {
  runs: AuditRun[];
  activeRunId: number | null;
  loading: boolean;
  onSelect: (run: AuditRun) => void;
  onRunAudit: () => void;
}) {
  if (loading) {
    return (
      <div className="auditLoadingState">
        <span className="auditSpinner" />
        Loading audit history…
      </div>
    );
  }

  return (
    <div>
      <div style={{ padding: "var(--space-4)", borderBottom: "1px solid var(--border-soft)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <h3 style={{ margin: "0 0 3px", fontSize: "var(--text-md)", fontWeight: 700 }}>
            Audit Run History
          </h3>
          <p style={{ margin: 0, fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
            Historical audit runs. Each audit is read-only and does not change intelligence content.
          </p>
        </div>
        <button
          className="btn primary"
          onClick={onRunAudit}
          disabled={loading}
          style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 14px", flexShrink: 0, fontSize: "var(--text-sm)" }}
        >
          <PlayCircle size={15} />
          Run Audit Only
        </button>
      </div>

      {runs.length === 0 ? (
        <div className="auditEmptyState">
          <Clock size={40} style={{ color: "var(--text-soft)", marginBottom: 8 }} />
          <h3>No Audit Runs Yet</h3>
          <p>
            Audit Only is safe and read-only — it inspects leads, companies, messages, and briefs
            without changing any content. Click &ldquo;Run Audit Only&rdquo; to get started.
          </p>
          <button
            className="btn primary"
            onClick={onRunAudit}
            disabled={loading}
            style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 36, padding: "0 18px", fontSize: "var(--text-sm)" }}
          >
            <PlayCircle size={15} />
            Run Audit Only
          </button>
        </div>
      ) : (
        <div className="auditRunList">
          {runs.map((run) => {
            const s = run.summary;
            const dur = duration(run);
            return (
              <button
                key={run.id}
                className={`auditRunCard${activeRunId === run.id ? " active" : ""}`}
                style={{ width: "100%", textAlign: "start", cursor: "pointer", border: "1px solid var(--border-soft)" }}
                onClick={() => onSelect(run)}
              >
                <div className="auditRunCardHeader">
                  <span className="auditRunCardId">Run #{run.id}</span>
                  <AuditStatusChip status={run.status} />
                </div>
                <div className="auditRunCardMeta">
                  <span className="auditRunCardTime">
                    {run.started_at ? new Date(run.started_at).toLocaleString() : "—"}
                  </span>
                  {dur && (
                    <span className="auditRunCardTime">· {dur}</span>
                  )}
                  <span className="auditRunCardTime">· scope: {run.scope}</span>
                </div>
                {(s.total != null) && (
                  <div className="auditRunSeverityBar" style={{ marginTop: 6 }}>
                    <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
                      {String(s.total)} finding{Number(s.total) !== 1 ? "s" : ""}
                    </span>
                    {Number(s.critical) > 0 && (
                      <span className="auditRunSeverityItem critical">
                        {String(s.critical)} critical
                      </span>
                    )}
                    {Number(s.high) > 0 && (
                      <span className="auditRunSeverityItem high">
                        {String(s.high)} high
                      </span>
                    )}
                    {Number(s.medium) > 0 && (
                      <span className="auditRunSeverityItem medium">
                        {String(s.medium)} med
                      </span>
                    )}
                    {Number(s.low) > 0 && (
                      <span className="auditRunSeverityItem low">
                        {String(s.low)} low
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
