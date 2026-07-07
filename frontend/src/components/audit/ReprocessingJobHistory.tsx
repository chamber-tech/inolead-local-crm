import { Zap } from "lucide-react";
import type { ReprocessingJob } from "../../types/audit";
import { REPROCESSING_MODE_LABELS } from "../../types/audit";
import { AuditStatusChip } from "./AuditSeverityChip";

export function ReprocessingJobHistory({
  jobs,
  loading,
  onOpenJob,
}: {
  jobs: ReprocessingJob[];
  loading: boolean;
  onOpenJob: (job: ReprocessingJob) => void;
}) {
  if (loading) {
    return (
      <div className="auditLoadingState">
        <span className="auditSpinner" />
        Loading job history…
      </div>
    );
  }

  if (jobs.length === 0) {
    return (
      <div className="auditEmptyState">
        <Zap size={36} style={{ color: "var(--text-soft)", marginBottom: 8 }} />
        <h3>No Reprocessing Jobs</h3>
        <p>
          Select findings and choose a reprocessing mode to create a job. All jobs require
          explicit confirmation before running.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div style={{ padding: "var(--space-4)", borderBottom: "1px solid var(--border-soft)" }}>
        <h3 style={{ margin: "0 0 3px", fontSize: "var(--text-md)", fontWeight: 700 }}>
          Reprocessing Job History
        </h3>
        <p style={{ margin: 0, fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
          All jobs. Each job requires explicit selection and confirmation before running.
        </p>
      </div>
      <div className="auditRunList">
        {jobs.map((job) => {
          const modeLabel = REPROCESSING_MODE_LABELS[job.mode] ?? job.mode;
          return (
            <button
              key={job.id}
              className="auditRunCard"
              style={{ width: "100%", textAlign: "start", border: "1px solid var(--border-soft)" }}
              onClick={() => onOpenJob(job)}
            >
              <div className="auditRunCardHeader">
                <span className="auditRunCardId">Job #{job.id}</span>
                <AuditStatusChip status={job.status} />
              </div>
              <div className="auditRunCardMeta">
                <span style={{ fontSize: 11, fontWeight: 700 }}>{modeLabel}</span>
                <span className="auditRunCardTime">
                  · {job.created_at ? new Date(job.created_at).toLocaleString() : "—"}
                </span>
                <span className="auditRunCardTime">
                  · {job.selection.length} item{job.selection.length !== 1 ? "s" : ""}
                </span>
              </div>
              {job.errors.length > 0 && (
                <div style={{ marginTop: 5, fontSize: 11, color: "var(--danger)" }}>
                  {job.errors[0]}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
