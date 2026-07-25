import { db } from "../../db";
import { companiesRepo } from "../../db/repositories/companies.repo";
import { intelligenceAuditRepo } from "../../db/repositories/intelligenceAudit.repo";
import { reprocessingJobsRepo } from "../../db/repositories/reprocessingJobs.repo";
import type { ReprocessingMode } from "../../types/audit";
import { refreshCompanyBriefSet, refreshLeadBriefSet, refreshMeetingBriefSet, refreshRequestedBrief } from "../briefs/briefRefresh.service";
import { refreshMessageClassification } from "./messageAudit.service";
import { companyMatchingService } from "../companyMatching.service";
import { MAX_AUDIT_SELECTION } from "../../schemas/audit.schema";

export function createReprocessingJob(input: { auditRunId?: number; scope: "selected" | "all"; mode: ReprocessingMode; auditItemIds: number[] }) {
  assertSelection(input.auditItemIds);
  if (input.mode === "audit_only") throw new Error("Use the intelligence audit endpoint for audit_only mode.");
  if (["ai_refresh_selected", "full_refresh_selected"].includes(input.mode) && (!input.auditItemIds.length || input.scope !== "selected")) {
    throw new Error("AI and full refresh modes require explicit selected audit items.");
  }
  if (!input.auditItemIds.length) throw new Error("Select at least one audit item.");
  const selected = input.auditItemIds.map((id) => intelligenceAuditRepo.getItem(id)).filter(Boolean) as any[];
  if (selected.length !== input.auditItemIds.length) throw new Error("One or more selected audit items could not be found.");
  if (selected.some((item) => item.status !== "open")) throw new Error("Only open audit findings can be added to a reprocessing job.");
  const ineligible = selected.filter((item) => !isEligible(item, input.mode));
  if (ineligible.length) throw new Error(`${ineligible.length} selected finding(s) are not eligible for ${input.mode}. Preview the selection and submit only eligible findings.`);
  return reprocessingJobsRepo.create(input.auditRunId || null, input.scope, input.mode, input.auditItemIds);
}

export function previewReprocessing(input: { mode: ReprocessingMode; auditItemIds: number[] }) {
  assertSelection(input.auditItemIds, true);
  if (input.mode === "audit_only") return { mode: input.mode, summary: "Audit-only is read-only and creates no fix job.", selectedCount: 0, eligibleCount: 0, ineligibleCount: 0, eligibleItemIds: [], requiresAi: false, requiresConfirmation: false, riskLevel: "safe", expectedChanges: ["Refresh deterministic findings from current local CRM data."], notHappen: ["No AI call", "No content overwrite", "No message send", "No external mutation"], items: [] };
  const items = input.auditItemIds.map((id) => intelligenceAuditRepo.getItem(id)).filter(Boolean) as any[];
  const previews = items.map((item) => {
    const eligible = isEligible(item, input.mode);
    return { auditItemId: item.id, entityType: item.entity_type, entityId: item.entity_id,
      entityName: item.entity_name, issueType: item.issue_type, availability: eligible ? actionAvailability(item, input.mode) : "ineligible",
      eligible, ineligibleReason: eligible ? "" : ineligibleReason(item, input.mode),
      preview: previewForItem(item, input.mode), workflow: workflowForItem(item), safeToApply: input.mode === "safe_auto_fix" && Boolean(item.safe_auto_fix_available) && !item.requires_ai };
  });
  const eligible = previews.filter((item) => item.eligible);
  return {
    mode: input.mode,
    summary: previewSummary(input.mode, items),
    selectedCount: items.length,
    eligibleCount: eligible.length,
    ineligibleCount: previews.length - eligible.length,
    eligibleItemIds: eligible.map((item) => item.auditItemId),
    requiresAi: ["ai_refresh_selected", "full_refresh_selected"].includes(input.mode),
    requiresConfirmation: true,
    riskLevel: input.mode === "safe_auto_fix" ? "moderate" : ["ai_refresh_selected", "full_refresh_selected"].includes(input.mode) ? "high" : "safe",
    expectedChanges: expectedChanges(input.mode),
    notHappen: ["No automatic AI call from Audit", "No silent content overwrite", "No message send", "No Calendar, Meet, Drive, Docs, Slides, or Sheets mutation"],
    items: previews,
  };
}

function assertSelection(ids: number[], allowEmpty = false) {
  if (ids.length > MAX_AUDIT_SELECTION) throw new Error(`Selection is limited to ${MAX_AUDIT_SELECTION} findings per action.`);
  if (new Set(ids).size !== ids.length) throw new Error("Selection contains duplicate finding IDs.");
  if (!allowEmpty && !ids.length) throw new Error("Select at least one audit item.");
}

function isEligible(item: any, mode: ReprocessingMode) {
  if (!item || item.status !== "open") return false;
  if (mode === "safe_auto_fix") return Boolean(item.safe_auto_fix_available) && !item.requires_ai;
  if (mode === "review_required") return true;
  if (mode === "ai_refresh_selected") return Boolean(item.requires_ai);
  if (mode === "full_refresh_selected") return Boolean(item.requires_ai || item.requires_user_confirmation);
  return false;
}

function ineligibleReason(item: any, mode: ReprocessingMode) {
  if (item.status !== "open") return "Finding is not open.";
  if (mode === "safe_auto_fix") return "No existing deterministic safe fix is available.";
  if (mode === "ai_refresh_selected") return "This finding does not require an AI-assisted workflow.";
  if (mode === "full_refresh_selected") return "This finding has no guarded refresh or confirmation workflow.";
  return "This finding is not eligible for the selected mode.";
}

function expectedChanges(mode: ReprocessingMode) {
  if (mode === "safe_auto_fix") return ["Only existing deterministic handlers run for eligible findings.", "Successful safe fixes mark their finding resolved."];
  if (mode === "review_required") return ["Eligible findings are grouped in a human-review job.", "Source content remains unchanged."];
  return ["A guarded review job records the selected eligible findings.", "Generation remains inside the existing interactive workflow and requires explicit user action."];
}

export function runReprocessingJob(id: number, confirm = false) {
  const job = reprocessingJobsRepo.get(id) as any;
  if (!job) throw new Error("Reprocessing job not found.");
  if (job.status !== "pending") throw new Error("Only pending jobs can run.");
  if (["ai_refresh_selected", "full_refresh_selected"].includes(job.mode) && !confirm) throw new Error("Explicit confirmation is required for AI or full refresh.");
  reprocessingJobsRepo.start(id);
  const warnings: string[] = [], errors: string[] = [];
  let completed = 0, reviewRequired = 0, skipped = 0;
  for (const jobItem of job.items) {
    const auditItem = intelligenceAuditRepo.getItem(jobItem.audit_item_id) as any;
    if (!auditItem) { reprocessingJobsRepo.updateItem(jobItem.id, "failed", "Audit item no longer exists.", [], ["Missing audit item"]); errors.push(`Item ${jobItem.id}: missing audit item`); continue; }
    try {
      if (job.mode === "review_required") {
        reprocessingJobsRepo.updateItem(jobItem.id, "review_required", "Queued for explicit human review."); reviewRequired++; continue;
      }
      if (["ai_refresh_selected", "full_refresh_selected"].includes(job.mode)) {
        reprocessingJobsRepo.updateItem(jobItem.id, "review_required", "Selection and confirmation recorded; AI content overwrite is delegated to the existing interactive intelligence workflow.");
        reviewRequired++; continue;
      }
      const result = applySafeFix(auditItem);
      reprocessingJobsRepo.updateItem(jobItem.id, result.applied ? "completed" : "skipped", result.summary, result.warning ? [result.warning] : []);
      if (result.applied) { completed++; intelligenceAuditRepo.setItemStatus(auditItem.id, "resolved"); } else skipped++;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      reprocessingJobsRepo.updateItem(jobItem.id, "failed", "Safe fix failed.", [], [message]); errors.push(`Item ${jobItem.id}: ${message}`);
    }
  }
  return reprocessingJobsRepo.finish(id, { total: job.items.length, completed, review_required: reviewRequired, skipped, failed: errors.length }, warnings, errors);
}

function applySafeFix(item: any): { applied: boolean; summary: string; warning?: string } {
  if (item.issue_type === "Needs Company Match" && item.entity_type === "lead") {
    let candidate = db.prepare(`SELECT * FROM company_match_candidates WHERE lead_id=? AND status='pending'
      AND confidence>=80 ORDER BY confidence DESC LIMIT 1`).get(item.entity_id) as any;
    if (!candidate) {
      const lead = db.prepare("SELECT company, web_address, email, location FROM leads WHERE id=?").get(item.entity_id) as any;
      const match = lead ? companyMatchingService.match({ companyName: lead.company, website: lead.web_address, email: lead.email, country: lead.location }) : null;
      if (match?.decision === "auto_link" && match.company) candidate = { candidate_company_id: match.company.id, id: null };
    }
    if (!candidate?.candidate_company_id) return no("No high-confidence pending company match was available; manual review is required.");
    const lead = db.prepare("SELECT job_title FROM leads WHERE id=?").get(item.entity_id) as any;
    companiesRepo.linkLead(item.entity_id, candidate.candidate_company_id, lead?.job_title || "", "phase9_safe_auto_fix");
    if (candidate.id) db.prepare("UPDATE company_match_candidates SET status='accepted', resolved_at=CURRENT_TIMESTAMP WHERE id=?").run(candidate.id);
    db.prepare("UPDATE leads SET company_match_status='matched' WHERE id=?").run(item.entity_id);
    return yes("Applied a previously scored high-confidence company match.");
  }
  if (item.issue_type === "Missing Data" && item.metadata?.subtype === "missing_source_evidence" && item.entity_type === "lead") {
    const source = db.prepare("SELECT * FROM lead_pdf_sources WHERE lead_id=?").get(item.entity_id) as any;
    if (!source) return no("No existing PDF source was available; nothing was fabricated.");
    const exists = db.prepare("SELECT id FROM source_evidence WHERE lead_id=? AND source_type='pdf_profile' LIMIT 1").get(item.entity_id);
    if (!exists) db.prepare(`INSERT INTO source_evidence (scope_type, lead_id, company_id, source_type, title, url, excerpt, confidence, metadata_json, observed_at)
      SELECT 'lead', l.id, l.primary_company_id, 'pdf_profile', 'Imported lead profile PDF', ?, substr(?,1,2000), ?, '{"phase":"phase9_safe_fix"}', ? FROM leads l WHERE l.id=?`)
      .run(source.file_path || "", source.pdf_text || "", source.pdf_text ? "high" : "low", source.imported_at || "", item.entity_id);
    return yes("Created source evidence only from the lead's existing PDF source.");
  }
  if (["Needs Refresh", "Stale Brief"].includes(item.issue_type)) {
    if (item.entity_type === "lead") refreshLeadBriefSet(item.entity_id, { force: true });
    else if (item.entity_type === "company") refreshCompanyBriefSet(item.entity_id, { force: true });
    else if (item.entity_type === "meeting") refreshMeetingBriefSet(item.entity_id, { force: true });
    else if (item.entity_type === "opportunity") refreshRequestedBrief({ briefType: "next_best_action", entityType: "opportunity", entityId: item.entity_id, force: true });
    else return no("This entity type has no deterministic brief refresh.");
    return yes("Refreshed deterministic decision briefs without AI.");
  }
  if (item.issue_type === "Weak Message" && item.entity_type === "message") {
    const findings = refreshMessageClassification(item.entity_id);
    return yes(`Refreshed deterministic message classification (${findings.length} issue group(s)); message text was not changed.`);
  }
  if (item.issue_type === "Needs Human Review" && item.entity_type === "lead") {
    const lead = db.prepare("SELECT date_msg_sent, date_to_followup FROM leads WHERE id=?").get(item.entity_id) as any;
    if (lead?.date_msg_sent && !lead.date_to_followup) {
      db.prepare("UPDATE leads SET date_to_followup=date(date_msg_sent, '+3 day'), updated_at=CURRENT_TIMESTAMP WHERE id=?").run(item.entity_id);
      return yes("Restored the deterministic three-day follow-up date from the recorded sent date.");
    }
  }
  return no("This issue requires AI or human confirmation; no content was changed.");
}
function yes(summary: string) { return { applied: true, summary }; }
function no(summary: string) { return { applied: false, summary }; }

function previewSummary(mode: ReprocessingMode, items: any[]) {
  if (!items.length) return "Select at least one finding to preview an action.";
  if (mode === "safe_auto_fix") return "Preview deterministic changes only. Applying requires confirmation and never calls AI.";
  if (mode === "review_required") return "Selected findings will be grouped for human review. No source content changes.";
  if (mode === "ai_refresh_selected") return "Selected findings require explicit generation in the existing review-first workflow. No AI runs from preview.";
  if (mode === "full_refresh_selected") return "Full refresh is recorded as a guarded review job only; interactive workflows remain the place where content is generated and approved.";
  return "Review selected findings.";
}

function actionAvailability(item: any, mode: ReprocessingMode) {
  if (mode === "safe_auto_fix") return item.safe_auto_fix_available ? "available" : "not_safe";
  if (mode === "review_required") return "available";
  if (["ai_refresh_selected", "full_refresh_selected"].includes(mode)) return item.requires_ai ? "ai_required" : "review_first";
  return "read_only";
}

function previewForItem(item: any, mode: ReprocessingMode) {
  if (mode === "safe_auto_fix") {
    if (!item.safe_auto_fix_available) return "No deterministic fix is available; use the routed workflow or human review.";
    if (item.issue_type === "Needs Company Match") return "Apply an existing high-confidence company match only if one is available; otherwise skip with a readable reason.";
    if (item.issue_type === "Missing Data" && item.metadata?.subtype === "missing_source_evidence") return "Create source evidence only from an already imported local PDF source.";
    if (["Needs Refresh", "Stale Brief"].includes(item.issue_type)) return "Refresh deterministic decision brief cache from existing stored data.";
    if (item.issue_type === "Weak Message") return "Refresh deterministic message classification only; message text is not changed.";
    if (item.issue_type === "Needs Human Review") return "Repair a missing follow-up date from an existing sent date when safe.";
  }
  if (item.requires_ai) return "AI generation is not run here. Open the target workflow and explicitly generate reviewable content.";
  return "No content will be overwritten automatically. Use the recommended workflow for the selected finding.";
}

function workflowForItem(item: any) {
  const subtype = item.metadata?.subtype;
  if (item.issue_type === "Weak Message" || item.issue_type === "Missing Message") return workflow("conversations", item.entity_id, "Open Conversation workflow for review/improvement.");
  if (item.issue_type === "Needs Refresh" && item.entity_type === "meeting") return workflow("meetings", item.entity_id, "Open Meetings workflow and generate/review the meeting brief.");
  if (item.issue_type.includes("B3") || item.issue_type === "Needs Company InoFit") return workflow("companyProfile", item.entity_id, "Open Company Profile generation workflow.");
  if (subtype === "missing_p3" || item.issue_type === "Needs Lead Entry InoFit") return workflow("automation", item.entity_id, "Open Lead Automation / Lead Profile review-first workflow.");
  if (/proposal|deck|artifact/i.test(`${item.issue_type} ${item.reason} ${item.recommended_action}`)) return workflow("proposals", item.entity_id, "Open Proposal Studio.");
  if (item.entity_type === "lead") return workflow("profile", item.entity_id, "Open Lead Profile.");
  if (item.entity_type === "company") return workflow("companyProfile", item.entity_id, "Open Company Profile.");
  return workflow("", item.entity_id, "No direct workflow is implemented for this item yet.");
}

function workflow(page: string, entityId: number | null, label: string) {
  return { page, entityId, label, available: Boolean(page) };
}
