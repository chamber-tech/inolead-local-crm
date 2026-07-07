import { db } from "../../db";
import { decisionBriefsRepo } from "../../db/repositories/decisionBriefs.repo";
import { getLead } from "../leads.service";
import type { BriefEntityType } from "../../types/brief";
import { compact, priorityFromLevel, sourceHash } from "./briefUtils";

export function generateNextBestActionBrief(entityType: BriefEntityType, entityId: number, options: { force?: boolean } = {}) {
  const context = loadContext(entityType, entityId);
  if (!context) throw new Error(`${entityType} not found.`);
  const action = chooseAction(entityType, context);
  const payload = {
    entity_type: entityType,
    entity_id: entityId,
    recommended_action: action.action,
    reason: action.reason,
    primary_cta: action.primaryCta,
    secondary_cta: action.secondaryCta,
    deadline: action.deadline,
    priority: action.priority
  };
  return decisionBriefsRepo.upsert({
    brief_type: "next_best_action", entity_type: entityType, entity_id: entityId,
    title: `Next Best Action: ${context.name || context.title || entityType}`,
    summary: `${action.action} ${action.reason}`, payload, priority: action.priority,
    severity: action.priority === "critical" ? "critical" : action.priority === "high" ? "warning" : "info",
    expires_at: action.deadline || null, source_hash: sourceHash({ entityType, context }),
    model: "deterministic", prompt_version: "next-best-action-v1",
    meeting_id: entityType === "meeting" ? entityId : null
  }, options);
}

function loadContext(entityType: BriefEntityType, id: number) {
  if (entityType === "lead") return getLead(id) as any;
  if (entityType === "company") return db.prepare("SELECT * FROM companies WHERE id=?").get(id) as any;
  if (entityType === "opportunity") return db.prepare("SELECT * FROM opportunities WHERE id=?").get(id) as any;
  if (entityType === "meeting") return db.prepare("SELECT * FROM meetings WHERE id=?").get(id) as any;
  return null;
}

function chooseAction(entityType: BriefEntityType, item: any) {
  if (entityType === "lead") {
    const priority = priorityFromLevel(item.priorityLevel, item.priorityScore);
    if (item.answer && !hasUpcomingMeeting(item.id)) return { action: "Propose a focused meeting.", reason: "A reply exists but no upcoming meeting is confirmed.", primaryCta: "Offer two meeting times.", secondaryCta: "Ask one qualification question.", deadline: null, priority: "critical" as const };
    if (item.dateToFollowup && item.dateToFollowup <= new Date().toISOString().slice(0, 10)) return { action: "Review and send the due follow-up.", reason: "The response window has elapsed.", primaryCta: "Open follow-up draft.", secondaryCta: "Check another valid channel.", deadline: item.dateToFollowup, priority };
    if (!item.dateMsgSent) return { action: "Review and send the personalized first message.", reason: "The lead is ready but has not been contacted.", primaryCta: "Open message.", secondaryCta: "Confirm company match.", deadline: null, priority };
    return { action: "Monitor the response window.", reason: "Initial outreach is already sent.", primaryCta: "Review relationship history.", secondaryCta: "Prepare follow-up only when due.", deadline: item.dateToFollowup || null, priority };
  }
  if (entityType === "company") return { action: "Review the account entry brief before further outreach.", reason: "Account coordination prevents conflicting contact paths.", primaryCta: "Open company brief.", secondaryCta: "Review known leads.", deadline: null, priority: "high" as const };
  if (entityType === "opportunity") return { action: `Advance the opportunity from ${item.stage || "discovery"}.`, reason: compact(item.description || "The opportunity is active."), primaryCta: "Confirm owner and next milestone.", secondaryCta: "Validate scope.", deadline: null, priority: "high" as const };
  return { action: "Prepare the meeting brief.", reason: `Meeting starts at ${item.starts_at}.`, primaryCta: "Review questions and desired outcome.", secondaryCta: "Open lead context.", deadline: item.starts_at, priority: "high" as const };
}

function hasUpcomingMeeting(leadId: number) {
  return Boolean(db.prepare("SELECT id FROM meetings WHERE lead_id=? AND starts_at>=? LIMIT 1").get(leadId, new Date().toISOString()));
}
