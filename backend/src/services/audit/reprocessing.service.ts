import { db } from "../../db";
import { companiesRepo } from "../../db/repositories/companies.repo";
import { intelligenceAuditRepo } from "../../db/repositories/intelligenceAudit.repo";
import { reprocessingJobsRepo } from "../../db/repositories/reprocessingJobs.repo";
import type { ReprocessingMode } from "../../types/audit";
import { refreshCompanyBriefSet, refreshLeadBriefSet, refreshMeetingBriefSet, refreshRequestedBrief } from "../briefs/briefRefresh.service";
import { refreshMessageClassification } from "./messageAudit.service";
import { companyMatchingService } from "../companyMatching.service";

export function createReprocessingJob(input: { auditRunId?: number; scope: "selected" | "all"; mode: ReprocessingMode; auditItemIds: number[] }) {
  if (input.mode === "audit_only") throw new Error("Use the intelligence audit endpoint for audit_only mode.");
  if (["ai_refresh_selected", "full_refresh_selected"].includes(input.mode) && (!input.auditItemIds.length || input.scope !== "selected")) {
    throw new Error("AI and full refresh modes require explicit selected audit items.");
  }
  if (!input.auditItemIds.length) throw new Error("Select at least one audit item.");
  return reprocessingJobsRepo.create(input.auditRunId || null, input.scope, input.mode, input.auditItemIds);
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
