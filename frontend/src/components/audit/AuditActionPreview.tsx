import { AlertTriangle, Bot, CheckCircle2, Shield, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import type { AuditItem, ReprocessingMode, ReprocessingPreview } from "../../types/audit";
import {
  REPROCESSING_MODE_DESCRIPTIONS,
  REPROCESSING_MODE_LABELS,
} from "../../types/audit";

const MODES: ReprocessingMode[] = [
  "audit_only",
  "safe_auto_fix",
  "review_required",
  "ai_refresh_selected",
  "full_refresh_selected",
];

function modeRisk(mode: ReprocessingMode): "safe" | "moderate" | "high" {
  if (mode === "audit_only" || mode === "review_required") return "safe";
  if (mode === "safe_auto_fix") return "moderate";
  return "high";
}

export function AuditActionPreview({
  selectedItems,
  latestRunId,
  onCreateJob,
  onRunAudit,
  onPreview,
  creating,
}: {
  selectedItems: AuditItem[];
  latestRunId: number | null;
  onCreateJob: (mode: ReprocessingMode, itemIds: number[], auditRunId: number | null) => void;
  onRunAudit: () => void;
  onPreview?: (mode: ReprocessingMode, itemIds: number[]) => Promise<ReprocessingPreview>;
  creating?: boolean;
}) {
  const [mode, setMode] = useState<ReprocessingMode>("audit_only");
  const [showConfirm, setShowConfirm] = useState(false);
  const [typedConfirm, setTypedConfirm] = useState("");
  const [preview, setPreview] = useState<ReprocessingPreview | null>(null);
  const [previewError, setPreviewError] = useState("");

  const count = selectedItems.length;
  const risk = modeRisk(mode);
  const requiresAi = mode === "ai_refresh_selected" || mode === "full_refresh_selected";
  const requiresTyped = mode === "full_refresh_selected";
  const description = REPROCESSING_MODE_DESCRIPTIONS[mode];
  const modeLabel = REPROCESSING_MODE_LABELS[mode];
  const eligibleCount = mode === "audit_only" ? 0 : preview?.eligibleCount ?? 0;
  const ineligibleCount = mode === "audit_only" ? 0 : preview?.ineligibleCount ?? 0;
  const selectedKey = selectedItems.map((item) => item.id).join(",");

  useEffect(() => {
    let cancelled = false;
    setPreview(null);
    setPreviewError("");
    if (!onPreview || mode === "audit_only" || !selectedItems.length) return;
    onPreview(mode, selectedItems.map((item) => item.id))
      .then((result) => { if (!cancelled) setPreview(result); })
      .catch((error) => { if (!cancelled) setPreviewError(error instanceof Error ? error.message : String(error)); });
    return () => { cancelled = true; };
  }, [mode, selectedKey, onPreview]);

  const canSubmit =
    mode === "audit_only"
      ? true
      : eligibleCount > 0 && (!requiresTyped || typedConfirm.toLowerCase() === "confirm");

  function handleAction() {
    if (mode === "audit_only") {
      onRunAudit();
      return;
    }
    if (count === 0) return;
    setShowConfirm(true);
  }

  function handleConfirm() {
    setShowConfirm(false);
    setTypedConfirm("");
    onCreateJob(mode, preview?.eligibleItemIds || [], latestRunId);
  }

  return (
    <>
      <div className="auditActionPanel">
        <div className="auditActionHeader">
          <h3>Action & Preview</h3>
          <p>Select findings, choose a mode, and confirm before any change runs.</p>
        </div>

        <div className="auditActionBody">
          <div className="auditActionStat">
            <span>Selected findings</span>
            <strong
              style={{
                color: count > 0 ? "var(--accent-secondary)" : "var(--text-muted)",
              }}
            >
              {count}
            </strong>
          </div>

          <div>
            <label
              style={{
                display: "block",
                fontSize: "var(--text-xs)",
                fontWeight: 700,
                textTransform: "uppercase",
                letterSpacing: "0.06em",
                color: "var(--text-muted)",
                marginBottom: 6,
              }}
            >
              Mode
            </label>
            <div className="auditModeCards">
              {MODES.map((candidate) => (
                <button key={candidate} className={`auditModeCard${mode === candidate ? " active" : ""}`} onClick={() => setMode(candidate)}>
                  <strong>{REPROCESSING_MODE_LABELS[candidate]}</strong>
                  <span>{candidate === "audit_only" ? "Read only" : candidate === "safe_auto_fix" ? "Deterministic only" : candidate === "review_required" ? "No content change" : "Interactive workflow"}</span>
                </button>
              ))}
            </div>
          </div>

          <div
            className={`auditActionModeInfo${risk === "moderate" ? " warning" : risk === "high" ? " danger" : ""}`}
          >
            {description}
          </div>

          <div className="auditActionDivider" />

          <div className="auditActionStat">
            <span>Eligible</span>
            <strong style={{ color: eligibleCount ? "var(--success)" : "var(--text-muted)" }}>{eligibleCount}</strong>
          </div>
          <div className="auditActionStat">
            <span>Ineligible</span>
            <strong style={{ color: ineligibleCount ? "#915f00" : "var(--text-muted)" }}>{ineligibleCount}</strong>
          </div>
          <div className="auditActionStat">
            <span>Requires AI</span>
            <strong style={{ color: requiresAi ? "#005a99" : "var(--text-soft)" }}>
              {requiresAi ? "Yes" : "No"}
            </strong>
          </div>
          <div className="auditActionStat">
            <span>Risk level</span>
            <strong
              style={{
                color:
                  risk === "safe"
                    ? "var(--success)"
                    : risk === "moderate"
                    ? "#915f00"
                    : "var(--danger)",
              }}
            >
              {risk === "safe" ? "Safe" : risk === "moderate" ? "Moderate" : "High"}
            </strong>
          </div>
          <div className="auditActionStat">
            <span>Confirmation needed</span>
            <strong>{mode !== "audit_only" ? "Yes" : "No"}</strong>
          </div>

          {selectedItems.length > 0 && mode !== "audit_only" && (
            <>
              <div className="auditActionDivider" />
              <div className={`auditActionModeInfo${previewError ? " danger" : " warning"}`}>
                {previewError || preview?.summary || "Loading selected-action preview…"}
              </div>
              {preview?.items?.length ? (
                <ul style={{ margin: 0, paddingLeft: 16, display: "grid", gap: 5, fontSize: "var(--text-xs)", color: "var(--text-muted)" }}>
                  {preview.items.slice(0, 5).map((item) => (
                    <li key={item.auditItemId}>
                      <strong style={{ color: "var(--text-main)" }}>{item.entityName || item.entityType}</strong>: {item.eligible ? item.preview : `Ineligible — ${item.ineligibleReason}`}
                      {item.workflow?.available ? ` Next: ${item.workflow.label}` : ` ${item.workflow?.label || ""}`}
                    </li>
                  ))}
                  {preview.items.length > 5 && <li>…and {preview.items.length - 5} more previewed item(s)</li>}
                </ul>
              ) : null}
              {preview && (
                <div className="auditPreviewContract">
                  <div><strong>Expected changes</strong>{preview.expectedChanges.map((line) => <span key={line}>✓ {line}</span>)}</div>
                  <div><strong>What will not happen</strong>{preview.notHappen.map((line) => <span key={line}>— {line}</span>)}</div>
                </div>
              )}
              <div className="auditActionDivider" />
              <div
                style={{
                  fontSize: "var(--text-xs)",
                  color: "var(--text-muted)",
                  lineHeight: 1.5,
                }}
              >
                <strong style={{ color: "var(--text-main)" }}>Affected entities:</strong>
                <ul
                  style={{
                    margin: "4px 0 0",
                    paddingLeft: 14,
                    display: "grid",
                    gap: 2,
                  }}
                >
                  {[
                    ...new Set(
                      selectedItems.map(
                        (i) =>
                          `${i.entity_type}: ${i.entity_name || `#${i.entity_id}`}`,
                      ),
                    ),
                  ]
                    .slice(0, 6)
                    .map((label) => (
                      <li key={label}>{label}</li>
                    ))}
                  {selectedItems.length > 6 && (
                    <li>…and {selectedItems.length - 6} more</li>
                  )}
                </ul>
              </div>
            </>
          )}
        </div>

        <div className="auditActionFooter">
          {mode === "audit_only" ? (
            <button
              className="btn primary"
              onClick={handleAction}
              disabled={creating}
              style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", height: 36, justifyContent: "center", fontSize: "var(--text-sm)" }}
            >
              <CheckCircle2 size={15} />
              {creating ? "Running audit…" : "Run Audit Only"}
            </button>
          ) : (
            <button
              className="btn primary"
              onClick={handleAction}
              disabled={count === 0 || eligibleCount === 0 || creating || Boolean(previewError)}
              title={count === 0 ? "Select findings first" : eligibleCount === 0 ? "No selected findings are eligible for this mode" : undefined}
              style={{ display: "flex", alignItems: "center", gap: 6, width: "100%", height: 36, justifyContent: "center", fontSize: "var(--text-sm)" }}
            >
              <Zap size={15} />
              {creating
                ? "Creating job…"
                : count === 0
                ? "Select findings first"
                : eligibleCount === 0
                ? "No eligible findings"
                : `Create job for ${eligibleCount} eligible`}
            </button>
          )}
        </div>
      </div>

      {/* Confirmation modal */}
      {showConfirm && (
        <div className="auditConfirmOverlay" onClick={() => setShowConfirm(false)}>
          <div className="auditConfirmBox" onClick={(e) => e.stopPropagation()}>
            <div className="auditConfirmHeader">
              <h3>
                {risk === "high" ? (
                  <span style={{ color: "var(--danger)", display: "flex", alignItems: "center", gap: 7 }}>
                    <AlertTriangle size={18} /> Confirm {modeLabel}
                  </span>
                ) : requiresAi ? (
                  <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <Bot size={18} /> Confirm AI Refresh
                  </span>
                ) : (
                  <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                    <Shield size={18} /> Confirm {modeLabel}
                  </span>
                )}
              </h3>
              <p>{description}</p>
            </div>
            <div className="auditConfirmBody">
              <div className="auditActionStat">
                <span>Selected items</span>
                <strong>{eligibleCount} eligible of {count}</strong>
              </div>
              <div className="auditActionStat">
                <span>Mode</span>
                <strong>{modeLabel}</strong>
              </div>
              {requiresAi && (
                <div
                  className="auditActionModeInfo warning"
                  style={{ fontSize: "var(--text-xs)" }}
                >
                  Audit will create a guarded review job for {eligibleCount} eligible finding
                  {eligibleCount !== 1 ? "s" : ""}. No AI call or content overwrite happens here. Generation remains an explicit action inside the routed workflow.
                </div>
              )}
              {requiresTyped && (
                <div>
                  <label
                    style={{
                      display: "block",
                      fontSize: "var(--text-xs)",
                      fontWeight: 700,
                      marginBottom: 6,
                      color: "var(--danger)",
                    }}
                  >
                    Type <strong>confirm</strong> to proceed with full refresh:
                  </label>
                  <input
                    type="text"
                    value={typedConfirm}
                    onChange={(e) => setTypedConfirm(e.target.value)}
                    placeholder="confirm"
                    style={{
                      width: "100%",
                      height: 36,
                      padding: "0 10px",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "var(--radius-xs)",
                      fontSize: "var(--text-sm)",
                    }}
                  />
                </div>
              )}
            </div>
            <div className="auditConfirmFooter">
              <button
                className="btn"
                onClick={() => {
                  setShowConfirm(false);
                  setTypedConfirm("");
                }}
              >
                Cancel
              </button>
              <button
                className="btn primary"
                disabled={!canSubmit}
                onClick={handleConfirm}
              >
                Confirm & Create Job
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
