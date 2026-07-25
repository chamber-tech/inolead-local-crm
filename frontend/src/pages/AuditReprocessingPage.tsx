import { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { auditApi } from "../api/audit.api";
import { contentQualityApi } from "../api/contentQuality.api";
import { messageOf } from "../utils/errors";
import { SideDrawer } from "../components/ui";
import {
  AuditActionPreview,
  AuditFindingDrawer,
  AuditFindingsWorkspace,
  AuditQueueRail,
  AuditRunHistory,
  ReprocessingJobDrawer,
  ReprocessingJobHistory,
} from "../components/audit";
import type {
  AuditItem,
  AuditQueueKey,
  AuditRun,
  ReprocessingJob,
  ReprocessingMode,
} from "../types/audit";
import { MAX_AUDIT_SELECTION } from "../types/audit";
import type { ContentQualityResult } from "../types/contentQuality";
import "../styles/audit-reprocessing.css";

export function AuditReprocessingPage({
  onOpenLead,
  onOpenCompany,
  onNavigate,
  onOpenConversation,
}: {
  onOpenLead?: (id: number) => void;
  onOpenCompany?: (id: number) => void;
  onNavigate?: (page: string) => void;
  onOpenConversation?: (leadId: number, intent: "reply" | "followUp" | "viewConversation") => void;
}) {
  const [queue, setQueue] = useState<AuditQueueKey>("start_here");
  const [runs, setRuns] = useState<AuditRun[]>([]);
  const [activeRunId, setActiveRunId] = useState<number | null>(null);
  const [items, setItems] = useState<AuditItem[]>([]);
  const [jobs, setJobs] = useState<ReprocessingJob[]>([]);
  const [qualityIssues, setQualityIssues] = useState<ContentQualityResult[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [severityFilter, setSeverityFilter] = useState("");
  const [entityFilter, setEntityFilter] = useState("");
  const [contentFilter, setContentFilter] = useState("");
  const [loadingRuns, setLoadingRuns] = useState(false);
  const [loadingItems, setLoadingItems] = useState(false);
  const [loadingJobs, setLoadingJobs] = useState(false);
  const [runningAudit, setRunningAudit] = useState(false);
  const [creatingJob, setCreatingJob] = useState(false);
  const [runBanner, setRunBanner] = useState<{ kind: "success" | "error" | "warning"; msg: string } | null>(null);

  const [drawerFinding, setDrawerFinding] = useState<AuditItem | null>(null);
  const [drawerJob, setDrawerJob] = useState<ReprocessingJob | null>(null);
  const [runningJobId, setRunningJobId] = useState<number | null>(null);

  /* ── Load on mount ── */
  const loadRuns = useCallback(async () => {
    setLoadingRuns(true);
    try {
      const r = await auditApi.listRuns();
      setRuns(r);
      if (r.length > 0 && activeRunId === null) {
        setActiveRunId(r[0].id);
      }
    } catch (err) {
      setRunBanner({ kind: "warning", msg: messageOf(err, "Could not load audit runs.") });
    } finally {
      setLoadingRuns(false);
    }
  }, [activeRunId]);

  const loadItems = useCallback(async () => {
    setLoadingItems(true);
    try {
      const all = await auditApi.listItems({});
      setItems(all);
    } catch (err) {
      setRunBanner({ kind: "warning", msg: messageOf(err, "Could not load audit findings.") });
    } finally {
      setLoadingItems(false);
    }
  }, []);

  const loadJobs = useCallback(async () => {
    setLoadingJobs(true);
    try {
      const j = await auditApi.listJobs();
      setJobs(j);
    } catch (err) {
      setRunBanner({ kind: "warning", msg: messageOf(err, "Could not load reprocessing jobs.") });
    } finally {
      setLoadingJobs(false);
    }
  }, []);

  const loadQualityIssues = useCallback(async () => {
    try {
      // Read stored checks only. This never runs a quality check or AI on page load.
      const res = await contentQualityApi.issues().catch(() => [] as ContentQualityResult[]);
      setQualityIssues(Array.isArray(res) ? res : []);
    } catch {
      setQualityIssues([]);
    }
  }, []);

  useEffect(() => {
    loadRuns();
    loadItems();
    loadJobs();
    loadQualityIssues();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Actions ── */
  async function handleRunAudit() {
    setRunningAudit(true);
    setRunBanner(null);
    try {
      const result = await auditApi.runAudit({ scope: "all" });
      const summary = result.summary as Record<string, unknown>;
      setRunBanner({ kind: "success", msg: `Audit complete — ${String(summary.total_items ?? summary.total ?? 0)} current finding(s) recorded or refreshed.` });
      await loadRuns();
      await loadItems();
      setQueue("critical");
    } catch (err: unknown) {
      const msg = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "Audit failed.";
      setRunBanner({ kind: "error", msg });
    } finally {
      setRunningAudit(false);
    }
  }

  async function handleResolve(id: number) {
    try {
      const updated = await auditApi.resolveItem(id);
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      if (drawerFinding?.id === id) setDrawerFinding(updated);
    } catch (err) {
      setRunBanner({ kind: "error", msg: messageOf(err, "Resolve action failed.") });
    }
  }

  async function handleIgnore(id: number) {
    try {
      const updated = await auditApi.ignoreItem(id);
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      if (drawerFinding?.id === id) setDrawerFinding(updated);
    } catch (err) {
      setRunBanner({ kind: "error", msg: messageOf(err, "Ignore action failed.") });
    }
  }

  async function handleSkip(id: number) {
    try {
      const updated = await auditApi.skipItem(id, "Skipped for the current audit cycle.");
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      setSelectedIds((prev) => { const next = new Set(prev); next.delete(id); return next; });
      if (drawerFinding?.id === id) setDrawerFinding(updated);
      setRunBanner({ kind: "success", msg: "Finding skipped for this cycle. It may return if a later audit detects it again." });
    } catch (err) {
      setRunBanner({ kind: "error", msg: messageOf(err, "Skip action failed.") });
    }
  }

  async function handleReopen(id: number) {
    try {
      const updated = await auditApi.reopenItem(id);
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)));
      if (drawerFinding?.id === id) setDrawerFinding(updated);
      setRunBanner({ kind: "success", msg: "Finding reopened." });
    } catch (err) {
      setRunBanner({ kind: "error", msg: messageOf(err, "Reopen action failed.") });
    }
  }

  async function handleCreateJob(mode: ReprocessingMode, itemIds: number[], auditRunId: number | null) {
    setCreatingJob(true);
    setRunBanner(null);
    try {
      await auditApi.createJob({
        mode,
        audit_item_ids: itemIds,
        ...(auditRunId ? { audit_run_id: auditRunId } : {}),
        scope: "selected",
      });
      setRunBanner({ kind: "success", msg: `Reprocessing job created. Open the Jobs queue to run it.` });
      setSelectedIds(new Set());
      await loadJobs();
      setQueue("jobs");
    } catch (err: unknown) {
      const msg = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "Failed to create job.";
      setRunBanner({ kind: "error", msg });
    } finally {
      setCreatingJob(false);
    }
  }

  async function handleRunJob(jobId: number) {
    setRunningJobId(jobId);
    try {
      const updated = await auditApi.runJob(jobId, true);
      setJobs((prev) => prev.map((j) => (j.id === jobId ? updated : j)));
      if (drawerJob?.id === jobId) setDrawerJob(updated);
      await loadItems();
      setRunBanner({ kind: "success", msg: `Job #${jobId} finished with status: ${updated.status}.` });
    } catch (err: unknown) {
      const msg = err && typeof err === "object" && "message" in err ? String((err as { message: unknown }).message) : "Job run failed.";
      setRunBanner({ kind: "error", msg });
    } finally {
      setRunningJobId(null);
    }
  }

  async function handleCancelJob(jobId: number) {
    try {
      const updated = await auditApi.cancelJob(jobId);
      setJobs((prev) => prev.map((j) => (j.id === jobId ? updated : j)));
      if (drawerJob?.id === jobId) setDrawerJob(updated);
    } catch (err) {
      setRunBanner({ kind: "error", msg: messageOf(err, "Cancel job failed.") });
    }
  }

  /* ── Selection ── */
  function toggleSelect(id: number, checked: boolean) {
    if (checked && selectedIds.size >= MAX_AUDIT_SELECTION) {
      setRunBanner({ kind: "warning", msg: `Selection is limited to ${MAX_AUDIT_SELECTION} findings per action. Clear the selection to choose different findings.` });
      return;
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked && next.size < MAX_AUDIT_SELECTION) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  function selectAll(ids: number[]) {
    if (ids.length + selectedIds.size > MAX_AUDIT_SELECTION) {
      setRunBanner({ kind: "warning", msg: `Only the first ${MAX_AUDIT_SELECTION} findings were selected. Clear the selection before choosing another batch.` });
    }
    setSelectedIds((prev) => {
      const next = new Set(prev);
      for (const id of ids) { if (next.size >= MAX_AUDIT_SELECTION) break; next.add(id); }
      return next;
    });
  }

  function clearAll() {
    setSelectedIds(new Set());
  }

  function addToSelection(id: number) {
    toggleSelect(id, true);
  }

  const latestRun = runs.length > 0 ? runs[0] : null;
  const selectedItems = items.filter((i) => selectedIds.has(i.id));

  const openCountCritical = items.filter((i) => i.status === "open" && i.severity === "critical").length;
  const openCountHigh = items.filter((i) => i.status === "open" && i.severity === "high").length;

  return (
    <div className="auditPage">
      {/* Hero */}
      <div className="auditHero">
        <div className="auditHeroText">
          <h1>
            <ShieldCheck size={28} style={{ verticalAlign: "middle", marginRight: 10, color: "var(--text-muted)" }} />
            Audit Action Center
          </h1>
          <p>
            Review-first quality and safe-fix command center. Audits run only when you ask.{" "}
            {openCountCritical > 0 && (
              <span style={{ color: "var(--danger)", fontWeight: 700 }}>
                {openCountCritical} critical finding{openCountCritical !== 1 ? "s" : ""}.{" "}
              </span>
            )}
            {openCountHigh > 0 && (
              <span style={{ color: "#915f00", fontWeight: 700 }}>
                {openCountHigh} high finding{openCountHigh !== 1 ? "s" : ""}.{" "}
              </span>
            )}
            {openCountCritical === 0 && openCountHigh === 0 && (
              <span style={{ color: "var(--success)" }}>No critical or high findings.</span>
            )}
          </p>
        </div>
      </div>

      {/* Run banner */}
      {runBanner && (
        <div className={`auditRunBanner ${runBanner.kind}`}>
          {runBanner.msg}
          <button
            style={{ marginLeft: 12, background: "none", border: "none", cursor: "pointer", fontWeight: 700, fontSize: "var(--text-xs)" }}
            onClick={() => setRunBanner(null)}
          >
            ✕
          </button>
        </div>
      )}

      {/* 3-zone workspace */}
      <div className="auditGrid">
        {/* Left rail */}
        <AuditQueueRail
          activeQueue={queue}
          latestRun={latestRun}
          items={items}
          jobs={jobs}
          qualityIssues={qualityIssues}
          onSelect={(k) => {
            setQueue(k);
            setSeverityFilter("");
            setEntityFilter("");
            setContentFilter("");
          }}
        />

        {/* Center */}
        <div className="auditWorkspace">
          {queue === "latest" && (
            <AuditRunHistory
              runs={runs}
              activeRunId={activeRunId}
              loading={loadingRuns || runningAudit}
              onSelect={(run) => setActiveRunId(run.id)}
              onRunAudit={handleRunAudit}
            />
          )}
          {queue === "jobs" && (
            <ReprocessingJobHistory
              jobs={jobs}
              loading={loadingJobs}
              onOpenJob={(job) => setDrawerJob(job)}
            />
          )}
          {queue !== "latest" && queue !== "jobs" && (
            <AuditFindingsWorkspace
              queue={queue}
              items={items}
              qualityIssues={qualityIssues}
              selectedIds={selectedIds}
              severityFilter={severityFilter}
              entityFilter={entityFilter}
              contentFilter={contentFilter}
              loading={loadingItems}
              onSelectItem={toggleSelect}
              onSelectAll={selectAll}
              onClearAll={clearAll}
              onOpenFinding={(item) => setDrawerFinding(item)}
              onResolve={handleResolve}
              onIgnore={handleIgnore}
              onSkip={handleSkip}
              onSeverityFilter={setSeverityFilter}
              onEntityFilter={setEntityFilter}
              onContentFilter={setContentFilter}
              onOpenQuality={(quality) => {
                if ((quality.entityType === "lead" || quality.entityType === "communication_event") && onOpenConversation) {
                  const leadId = quality.entityType === "communication_event" ? Number(quality.metadata?.leadId || 0) : quality.entityId;
                  if (leadId) return onOpenConversation(leadId, "viewConversation");
                }
                if (quality.entityType === "company" && onOpenCompany) return onOpenCompany(quality.entityId);
                if (quality.entityType === "meeting" && onNavigate) return onNavigate("meetings");
                if (quality.entityType === "artifact" && onNavigate) return onNavigate("proposals");
              }}
            />
          )}
        </div>

        {/* Right rail */}
        <AuditActionPreview
          selectedItems={selectedItems}
          latestRunId={latestRun?.id ?? null}
          onCreateJob={handleCreateJob}
          onRunAudit={handleRunAudit}
          onPreview={(mode, ids) => auditApi.previewJob({ mode, audit_item_ids: ids })}
          creating={creatingJob || runningAudit}
        />
      </div>

      {/* Finding detail drawer */}
      <SideDrawer
        open={drawerFinding !== null}
        onClose={() => setDrawerFinding(null)}
        title="Finding Detail"
        summary="Review finding, open related entity, or take action."
      >
        {drawerFinding && (
          <AuditFindingDrawer
            item={drawerFinding}
            onClose={() => setDrawerFinding(null)}
            onResolve={handleResolve}
            onIgnore={handleIgnore}
            onSkip={handleSkip}
            onReopen={handleReopen}
            onAddToSelection={(id) => {
              addToSelection(id);
              setDrawerFinding(null);
            }}
            onOpenEntity={(entityType, entityId) => {
              if (entityType === "lead" && onOpenLead) onOpenLead(entityId);
              if (entityType === "company" && onOpenCompany) onOpenCompany(entityId);
            }}
            onNavigate={onNavigate}
            onOpenConversation={onOpenConversation}
          />
        )}
      </SideDrawer>

      {/* Job detail drawer */}
      <SideDrawer
        open={drawerJob !== null}
        onClose={() => setDrawerJob(null)}
        title="Reprocessing Job"
        summary="Review job status and items before running."
      >
        {drawerJob && (
          <ReprocessingJobDrawer
            job={drawerJob}
            onClose={() => setDrawerJob(null)}
            onRun={handleRunJob}
            onCancel={handleCancelJob}
            running={runningJobId === drawerJob.id}
          />
        )}
      </SideDrawer>
    </div>
  );
}
