import { X } from "lucide-react";
import type { ReprocessingJob } from "../../types/audit";
import { REPROCESSING_MODE_LABELS } from "../../types/audit";
import { AuditStatusChip } from "./AuditSeverityChip";

export function ReprocessingJobDrawer({
  job,
  onClose,
  onRun,
  onCancel,
  running,
}: {
  job: ReprocessingJob;
  onClose: () => void;
  onRun: (id: number) => void;
  onCancel: (id: number) => void;
  running?: boolean;
}) {
  const modeLabel = REPROCESSING_MODE_LABELS[job.mode] ?? job.mode;
  const canRun = job.status === "pending";
  const canCancel = job.status === "pending";

  return (
    <div className="auditFindingDetail">
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <h3 style={{ margin: "0 0 6px", fontSize: "var(--text-lg)" }}>
            Job #{job.id} — {modeLabel}
          </h3>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
            <AuditStatusChip status={job.status} />
            <span style={{ fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
              {job.selection.length} item{job.selection.length !== 1 ? "s" : ""} selected
            </span>
          </div>
        </div>
        <button
          onClick={onClose}
          style={{ background: "none", border: "none", cursor: "pointer", padding: 4, color: "var(--text-muted)" }}
        >
          <X size={18} />
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Mode</span>
          <span className="auditDetailValue">{modeLabel}</span>
        </div>
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Scope</span>
          <span className="auditDetailValue">{job.scope}</span>
        </div>
      </div>

      {job.audit_run_id && (
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Audit Run</span>
          <span className="auditDetailValue">#{job.audit_run_id}</span>
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Created</span>
          <span className="auditDetailValue" style={{ fontSize: "var(--text-xs)" }}>
            {job.created_at ? new Date(job.created_at).toLocaleString() : "—"}
          </span>
        </div>
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Completed</span>
          <span className="auditDetailValue" style={{ fontSize: "var(--text-xs)" }}>
            {job.completed_at ? new Date(job.completed_at).toLocaleString() : "—"}
          </span>
        </div>
      </div>

      {job.errors.length > 0 && (
        <div className="auditRunBanner error">
          <strong>Errors:</strong>
          <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>
            {job.errors.map((e, i) => (
              <li key={i} style={{ fontSize: "var(--text-xs)" }}>{e}</li>
            ))}
          </ul>
        </div>
      )}

      {job.warnings.length > 0 && (
        <div className="auditRunBanner warning">
          <strong>Warnings:</strong>
          <ul style={{ margin: "4px 0 0", paddingLeft: 16 }}>
            {job.warnings.map((w, i) => (
              <li key={i} style={{ fontSize: "var(--text-xs)" }}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {job.items && job.items.length > 0 && (
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Items ({job.items.length})</span>
          <div className="auditJobItems">
            {job.items.map((ji) => (
              <div key={ji.id} className="auditJobItem">
                <div className="auditJobItemHeader">
                  <span className="auditJobItemName">
                    {ji.entity_type} {ji.entity_id ? `#${ji.entity_id}` : ""} — {ji.action_type}
                  </span>
                  <AuditStatusChip status={ji.status} />
                </div>
                {ji.result_summary && (
                  <div className="auditJobItemResult">{ji.result_summary}</div>
                )}
                {ji.errors.length > 0 && (
                  <div style={{ color: "var(--danger)", fontSize: 11, marginTop: 3 }}>
                    {ji.errors.join("; ")}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div style={{ height: 1, background: "var(--border-soft)" }} />

      <div style={{ display: "flex", gap: 8 }}>
        {canRun && (
          <button
            className="btn primary"
            disabled={running}
            onClick={() => {
              const msg = job.mode === "safe_auto_fix"
                ? "Apply deterministic safe fixes for this selected job? No AI will run and no content text will be overwritten."
                : "Run this selected reprocessing job? AI-required jobs only record review workflow intent here.";
              if (window.confirm(msg)) onRun(job.id);
            }}
            style={{ flex: 1, height: 36, fontSize: "var(--text-sm)" }}
          >
            {running ? "Running…" : "Run Job"}
          </button>
        )}
        {canCancel && (
          <button
            className="btn"
            disabled={running}
            onClick={() => onCancel(job.id)}
            style={{ flex: 1, height: 36, fontSize: "var(--text-sm)" }}
          >
            Cancel Job
          </button>
        )}
        {!canRun && !canCancel && (
          <div style={{ flex: 1, fontSize: "var(--text-sm)", color: "var(--text-muted)" }}>
            This job is {job.status} and cannot be re-run.
          </div>
        )}
      </div>
    </div>
  );
}
