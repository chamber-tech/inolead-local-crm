import type { AuditSeverity } from "../../types/audit";

const LABELS: Record<AuditSeverity | "ok", string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  info: "Info",
  ok: "OK",
};

export function AuditSeverityChip({ severity }: { severity: AuditSeverity | "ok" }) {
  return (
    <span className={`auditSeverityChip ${severity}`}>{LABELS[severity] ?? severity}</span>
  );
}

export function AuditStatusChip({ status }: { status: string }) {
  const label =
    status === "open"
      ? "Open"
      : status === "resolved"
      ? "Resolved"
      : status === "ignored"
      ? "Ignored"
      : status === "running"
      ? "Running"
      : status === "pending"
      ? "Pending"
      : status === "completed"
      ? "Completed"
      : status === "completed_with_errors"
      ? "Completed w/ Errors"
      : status === "failed"
      ? "Failed"
      : status === "cancelled"
      ? "Cancelled"
      : status;
  return <span className={`auditStatusChip ${status}`}>{label}</span>;
}
