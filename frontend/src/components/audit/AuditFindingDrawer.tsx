import { X } from "lucide-react";
import type { AuditItem } from "../../types/audit";
import { AUDIT_ISSUE_TYPE_LABELS } from "../../types/audit";
import { AuditSeverityChip, AuditStatusChip } from "./AuditSeverityChip";

function entityPageKey(entityType: string): string {
  if (entityType === "lead") return "profile";
  if (entityType === "company") return "companyProfile";
  return "";
}

export function AuditFindingDrawer({
  item,
  onClose,
  onResolve,
  onIgnore,
  onAddToSelection,
  onOpenEntity,
}: {
  item: AuditItem;
  onClose: () => void;
  onResolve: (id: number) => void;
  onIgnore: (id: number) => void;
  onAddToSelection: (id: number) => void;
  onOpenEntity?: (entityType: string, entityId: number) => void;
}) {
  const issueLbl = AUDIT_ISSUE_TYPE_LABELS[item.issue_type] ?? "Uncategorized Finding";
  const pageKey = entityPageKey(item.entity_type);

  return (
    <div className="auditFindingDetail">
      <div className="auditDetailRow" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: 1 }}>
          <h3 style={{ margin: "0 0 6px", fontSize: "var(--text-lg)" }}>{issueLbl}</h3>
          <div className="auditDetailMetaBadges">
            <AuditSeverityChip severity={item.severity} />
            <AuditStatusChip status={item.status} />
            {item.safe_auto_fix_available && (
              <span className="auditMetaBadge safe">Safe Fix Available</span>
            )}
            {item.requires_ai && (
              <span className="auditMetaBadge ai">Requires AI</span>
            )}
            {item.requires_user_confirmation && (
              <span className="auditMetaBadge confirm">Confirmation Required</span>
            )}
          </div>
        </div>
        <button
          onClick={onClose}
          style={{
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: "4px",
            color: "var(--text-muted)",
            flexShrink: 0,
          }}
        >
          <X size={18} />
        </button>
      </div>

      <div className="auditDetailSection">
        <span className="auditDetailLabel">Entity</span>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <span className="auditDetailValue">
            <strong>{item.entity_name || "—"}</strong>
            {item.entity_type && (
              <span style={{ color: "var(--text-muted)", marginLeft: 6, fontSize: "var(--text-xs)" }}>
                ({item.entity_type})
              </span>
            )}
          </span>
          {pageKey && item.entity_id && onOpenEntity && (
            <button
              className="auditFindingAction"
              onClick={() => onOpenEntity(item.entity_type, item.entity_id!)}
            >
              Open {item.entity_type === "lead" ? "Lead" : "Company"}
            </button>
          )}
        </div>
      </div>

      <div className="auditDetailSection">
        <span className="auditDetailLabel">Finding</span>
        <p className="auditDetailValue" style={{ margin: 0 }}>{item.reason || "—"}</p>
      </div>

      <div className="auditDetailSection">
        <span className="auditDetailLabel">Recommended Action</span>
        <p className="auditDetailValue" style={{ margin: 0 }}>{item.recommended_action || "—"}</p>
      </div>

      <div className="auditDetailSection">
        <span className="auditDetailLabel">Source</span>
        <span className="auditDetailValue">{item.source || "deterministic_audit"}</span>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Category</span>
          <span className="auditDetailValue">{issueLbl}</span>
        </div>
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Audit Run</span>
          <span className="auditDetailValue">#{item.run_id}</span>
        </div>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Created</span>
          <span className="auditDetailValue" style={{ fontSize: "var(--text-xs)" }}>
            {item.created_at ? new Date(item.created_at).toLocaleString() : "—"}
          </span>
        </div>
        <div className="auditDetailSection">
          <span className="auditDetailLabel">Updated</span>
          <span className="auditDetailValue" style={{ fontSize: "var(--text-xs)" }}>
            {item.updated_at ? new Date(item.updated_at).toLocaleString() : "—"}
          </span>
        </div>
      </div>

      <div style={{ height: 1, background: "var(--border-soft)" }} />

      <div style={{ display: "grid", gap: 8 }}>
        {item.status === "open" && (
          <>
            <button
              className="auditFindingAction"
              style={{ height: 34, fontSize: "var(--text-sm)", borderRadius: "var(--radius-xs)" }}
              onClick={() => onAddToSelection(item.id)}
            >
              Add to Reprocessing Selection
            </button>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                className="auditFindingAction"
                style={{ flex: 1, height: 32, fontSize: "var(--text-sm)" }}
                onClick={() => onResolve(item.id)}
              >
                Mark Resolved
              </button>
              <button
                className="auditFindingAction"
                style={{ flex: 1, height: 32, fontSize: "var(--text-sm)" }}
                onClick={() => onIgnore(item.id)}
              >
                Ignore Finding
              </button>
            </div>
          </>
        )}
        {item.status !== "open" && (
          <div className="auditRunBanner success">
            This finding is {item.status}. No further action needed.
          </div>
        )}
      </div>
    </div>
  );
}
