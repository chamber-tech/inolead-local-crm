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
  onSkip,
  onReopen,
  onAddToSelection,
  onOpenEntity,
  onNavigate,
  onOpenConversation,
}: {
  item: AuditItem;
  onClose: () => void;
  onResolve: (id: number) => void;
  onIgnore: (id: number) => void;
  onSkip: (id: number) => void;
  onReopen: (id: number) => void;
  onAddToSelection: (id: number) => void;
  onOpenEntity?: (entityType: string, entityId: number) => void;
  onNavigate?: (page: string) => void;
  onOpenConversation?: (leadId: number, intent: "reply" | "followUp" | "viewConversation") => void;
}) {
  const issueLbl = item.actionability?.issueTitle || AUDIT_ISSUE_TYPE_LABELS[item.issue_type] || "Uncategorized Finding";
  const pageKey = entityPageKey(item.entity_type);
  const workflow = workflowForFinding(item);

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
        <span className="auditDetailLabel">What was detected</span>
        <p className="auditDetailValue" style={{ margin: 0 }}>{item.actionability?.explanation || item.reason || "—"}</p>
      </div>

      <div className="auditDetailSection">
        <span className="auditDetailLabel">Why it matters</span>
        <p className="auditDetailValue" style={{ margin: 0 }}>{item.actionability?.impact || "This issue reduces confidence in the affected workflow."}</p>
      </div>

      <div className="auditDetailSection">
        <span className="auditDetailLabel">Recommended Action</span>
        <p className="auditDetailValue" style={{ margin: 0 }}>{item.actionability?.recommendedAction || item.recommended_action || "—"}</p>
      </div>

      <div className="auditDetailSection">
        <span className="auditDetailLabel">Fix Workflow</span>
        <p className="auditDetailValue" style={{ margin: "0 0 8px" }}>{workflow.label}</p>
        {workflow.available && (onNavigate || onOpenEntity) ? (
          <button className="auditFindingAction" onClick={() => {
            if (workflow.page === "conversations" && item.entity_id && onOpenConversation) return onOpenConversation(item.entity_id, "viewConversation");
            if ((workflow.page === "profile" || workflow.page === "companyProfile") && item.entity_id && onOpenEntity) return onOpenEntity(item.entity_type, item.entity_id);
            if (onNavigate) onNavigate(workflow.page);
          }}>
            Open {workflow.title}
          </button>
        ) : (
          <span className="auditMetaBadge confirm">Workflow deferred or unavailable</span>
        )}
      </div>

      <div className="auditDetailSection">
        <span className="auditDetailLabel">Fixability</span>
        <span className="auditDetailValue">{fixabilityLabel(item.actionability?.fixability)}</span>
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
            {item.last_detected_at ? new Date(item.last_detected_at).toLocaleString() : "—"}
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
                onClick={() => onSkip(item.id)}
                title="Hide for this audit cycle; a later audit may reopen it."
              >
                Skip for now
              </button>
              <button
                className="auditFindingAction"
                style={{ flex: 1, height: 32, fontSize: "var(--text-sm)" }}
                onClick={() => onIgnore(item.id)}
              >
                Ignore permanently
              </button>
            </div>
          </>
        )}
        {item.status !== "open" && (
          <>
            <div className="auditRunBanner success">
              This finding is {item.triage_disposition === "skipped" ? "skipped for the prior audit cycle" : item.triage_disposition}. {item.triage_reason || "Reopen it only if the issue still needs action."}
            </div>
            <button
              className="auditFindingAction"
              style={{ height: 34, fontSize: "var(--text-sm)", borderRadius: "var(--radius-xs)" }}
              onClick={() => onReopen(item.id)}
            >
              Reopen Finding
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function fixabilityLabel(value?: string) {
  if (value === "deterministic_safe_fix") return "Existing deterministic safe fix";
  if (value === "interactive_ai_workflow") return "Interactive AI workflow — explicit action required";
  return "Human review / manual workflow";
}

function workflowForFinding(item: AuditItem) {
  const subtype = String(item.metadata?.subtype || "");
  if (item.issue_type === "Weak Message" || item.issue_type === "Missing Message") return { page: "conversations", title: "Conversations", label: "Open Conversation workflow to review, improve, or generate message content explicitly.", available: true };
  if (item.entity_type === "meeting" || /meeting brief/i.test(`${item.reason} ${item.recommended_action}`)) return { page: "meetings", title: "Meetings", label: "Open Meetings workflow to generate and review the meeting brief explicitly.", available: true };
  if (/proposal|deck|artifact|slides/i.test(`${item.issue_type} ${item.reason} ${item.recommended_action}`)) return { page: "proposals", title: "Proposal Studio", label: "Open Proposal Studio. File creation/export remains explicit and review-gated.", available: true };
  if (item.issue_type === "Needs B3" || item.issue_type === "Needs Company InoFit") return { page: "companyProfile", title: "Company Profile", label: "Open Company Profile to generate/review company intelligence explicitly.", available: item.entity_type === "company" };
  if (subtype === "missing_p3" || item.issue_type === "Needs Lead Entry InoFit") return { page: "automation", title: "Lead Automation", label: "Open Lead Automation / Lead Profile workflow. AI generation requires explicit action.", available: true };
  if (item.entity_type === "lead") return { page: "profile", title: "Lead Profile", label: "Open Lead Profile for manual review and related actions.", available: false };
  if (item.entity_type === "company") return { page: "companyProfile", title: "Company Profile", label: "Open Company Profile for manual review and related actions.", available: false };
  return { page: "", title: "Deferred Workflow", label: "No exact fix workflow is implemented for this finding yet.", available: false };
}
