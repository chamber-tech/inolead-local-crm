import { db } from "../../db";
import { companiesRepo } from "../../db/repositories/companies.repo";
import type { BriefEntityType, BriefType } from "../../types/brief";
import { generateCompanyEntryBrief } from "./companyEntryBrief.service";
import { generateDailyActionBrief } from "./dailyActionBrief.service";
import { generateLeadDecisionBrief } from "./leadDecisionBrief.service";
import { generateMeetingPrepBrief } from "./meetingPrepBrief.service";
import { generateMessageImprovementBrief } from "./messageImprovementBrief.service";
import { generateNextBestActionBrief } from "./nextBestActionBrief.service";
import { generateRelationshipRiskBrief } from "./relationshipRiskBrief.service";

export function refreshLeadBriefSet(leadId: number, options: { force?: boolean } = {}) {
  const results: unknown[] = [];
  results.push(generateLeadDecisionBrief(leadId, options));
  results.push(generateMessageImprovementBrief(leadId, options));
  results.push(generateNextBestActionBrief("lead", leadId, options));
  const lead = db.prepare("SELECT primary_company_id AS companyId FROM leads WHERE id=?").get(leadId) as any;
  if (lead?.companyId) results.push(generateRelationshipRiskBrief(lead.companyId, options));
  return results.filter(Boolean);
}

export function refreshCompanyBriefSet(companyId: number, options: { force?: boolean } = {}) {
  return [
    generateCompanyEntryBrief(companyId, options),
    generateRelationshipRiskBrief(companyId, options),
    generateNextBestActionBrief("company", companyId, options)
  ].filter(Boolean);
}

export function refreshMeetingBriefSet(meetingId: number, options: { force?: boolean } = {}) {
  return [generateMeetingPrepBrief(meetingId, options), generateNextBestActionBrief("meeting", meetingId, options)];
}

export function refreshCommandCenterBriefs() {
  const now = new Date();
  const within48 = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();
  const meetings = db.prepare("SELECT id FROM meetings WHERE starts_at>=? AND starts_at<=?").all(now.toISOString(), within48) as Array<{ id: number }>;
  for (const meeting of meetings) safe(() => refreshMeetingBriefSet(meeting.id));

  const leads = db.prepare(`SELECT id FROM leads WHERE status!='archived'
    ORDER BY CASE upper(priority_level) WHEN 'P0' THEN 0 WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 ELSE 3 END,
    priority_score DESC, updated_at DESC LIMIT 30`).all() as Array<{ id: number }>;
  for (const lead of leads) safe(() => refreshLeadBriefSet(lead.id));
  for (const company of companiesRepo.list()) safe(() => generateRelationshipRiskBrief(company.id));
  return generateDailyActionBrief();
}

export function refreshRequestedBrief(input: { briefType?: BriefType; entityType?: BriefEntityType; entityId?: number; force?: boolean }) {
  const { briefType, entityType, entityId, force } = input;
  if (!briefType || briefType === "daily_action") return generateDailyActionBrief({ force });
  if (!entityType || !entityId) throw new Error("entity_type and entity_id are required for this brief type.");
  if (briefType === "lead_decision" && entityType === "lead") return generateLeadDecisionBrief(entityId, { force });
  if (briefType === "company_entry" && entityType === "company") return generateCompanyEntryBrief(entityId, { force });
  if (briefType === "meeting_prep" && entityType === "meeting") return generateMeetingPrepBrief(entityId, { force });
  if (briefType === "message_improvement" && entityType === "lead") return generateMessageImprovementBrief(entityId, { force });
  if (briefType === "relationship_risk" && entityType === "company") return generateRelationshipRiskBrief(entityId, { force });
  if (briefType === "next_best_action") return generateNextBestActionBrief(entityType, entityId, { force });
  throw new Error(`Brief type ${briefType} is not valid for ${entityType}.`);
}

function safe(fn: () => unknown) {
  try { return fn(); } catch { return null; }
}
