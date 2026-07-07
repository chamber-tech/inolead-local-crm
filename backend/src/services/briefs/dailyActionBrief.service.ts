import { db } from "../../db";
import { decisionBriefsRepo } from "../../db/repositories/decisionBriefs.repo";
import { sourceHash } from "./briefUtils";

export function generateDailyActionBrief(options: { force?: boolean; now?: Date } = {}) {
  const now = options.now || new Date();
  const today = now.toISOString().slice(0, 10);
  const within48 = new Date(now.getTime() + 48 * 60 * 60 * 1000).toISOString();
  const repliedWithoutMeeting = db.prepare(`SELECT l.id, l.name, l.priority_level AS priorityLevel,
    l.priority_score AS priorityScore, l.answer, l.primary_company_id AS companyId
    FROM leads l WHERE l.status!='archived' AND l.answer!='' AND upper(l.priority_level) IN ('P0','P1')
    AND NOT EXISTS (SELECT 1 FROM meetings m WHERE m.lead_id=l.id AND m.starts_at>=?)
    ORDER BY l.priority_score DESC`).all(now.toISOString()) as any[];
  const followups = db.prepare(`SELECT l.id AS leadId, l.name, l.priority_level AS priorityLevel,
    l.priority_score AS priorityScore, COALESCE(c.name, l.company, '') AS company,
    l.date_msg_sent AS lastMessageSent, l.answer AS lastAnswer,
    f.id AS followupId, f.due_date AS dueDate
    FROM followups f JOIN leads l ON l.id=f.lead_id LEFT JOIN companies c ON c.id=l.primary_company_id
    WHERE f.status='due' AND f.due_date<=? AND l.status!='archived'
    ORDER BY CASE upper(l.priority_level) WHEN 'P0' THEN 0 WHEN 'P1' THEN 1 ELSE 2 END, f.due_date`).all(today) as any[];
  const meetings = db.prepare(`SELECT m.id, m.lead_id AS leadId, m.title, m.starts_at AS startsAt, l.name
    FROM meetings m LEFT JOIN leads l ON l.id=m.lead_id WHERE m.starts_at>=? AND m.starts_at<=?
    ORDER BY m.starts_at`).all(now.toISOString(), within48) as any[];
  const pendingMatches = db.prepare(`SELECT mc.id, mc.lead_id AS leadId, l.name, mc.proposed_company_name AS proposedCompany,
    c.name AS candidateCompany, mc.confidence FROM company_match_candidates mc
    JOIN leads l ON l.id=mc.lead_id LEFT JOIN companies c ON c.id=mc.candidate_company_id
    WHERE mc.status='pending' ORDER BY mc.confidence DESC`).all() as any[];
  const messageBriefs = decisionBriefsRepo.list({ briefType: "message_improvement", visibleOnly: true });
  const riskBriefs = decisionBriefsRepo.list({ briefType: "relationship_risk", visibleOnly: true });
  const prepBriefs = decisionBriefsRepo.list({ briefType: "meeting_prep", visibleOnly: true });
  const criticalActions = repliedWithoutMeeting.map((lead) => ({
    type: "replied_without_meeting", lead_id: lead.id, title: `${lead.name} replied; define the next step.`,
    priority: "critical", next_action: "Review the reply and propose a focused meeting."
  }));
  const overdueActions = followups.map((item) => ({
    type: "followup_due", ...item,
    priority: ["P0", "P1"].includes(String(item.priorityLevel).toUpperCase()) ? "critical" : "high",
    next_action: "Review account history and send the due follow-up."
  }));
  const matchActions = pendingMatches.map((item) => ({
    type: "company_match_pending", ...item, priority: "high",
    next_action: "Accept, reject, or ignore the proposed company match."
  }));
  const hasImportant = criticalActions.length + overdueActions.length + meetings.length + matchActions.length + riskBriefs.length > 0;
  const nextFocus = meetings[0]
    ? `Prepare ${meetings[0].title} with ${meetings[0].name || "the linked lead"}.`
    : overdueActions[0]?.next_action || matchActions[0]?.next_action || "Review the highest-priority unsent lead.";
  const payload = {
    summary: hasImportant ? `${criticalActions.length + overdueActions.length + matchActions.length} actions need attention.` : "No critical action today.",
    critical_actions: [...criticalActions, ...overdueActions.filter((item) => item.priority === "critical")],
    followups_due: overdueActions,
    meetings_to_prepare: meetings.map((meeting) => ({ ...meeting, prep_brief_id: prepBriefs.find((brief) => brief.entity_id === meeting.id)?.id || null })),
    messages_to_improve: messageBriefs,
    company_risks: riskBriefs,
    company_matches_pending: matchActions,
    quiet_state_message: hasImportant ? "" : "No critical action today.",
    next_focus: nextFocus,
    why_this_matters: hasImportant ? "These actions are time-sensitive or affect account relationship quality." : "The pipeline has no urgent exceptions.",
    best_angle: "Handle relationship and timing risks before starting new outreach.",
    say_this: "Use the relevant lead, company, or meeting brief for the exact wording.",
    avoid_this: "Avoid starting lower-priority outreach while a critical reply, follow-up, meeting, or match decision is unresolved.",
    next_action: nextFocus,
    asset_needed: meetings.length ? "Meeting prep brief." : followups.length ? "Reviewed follow-up draft." : "None.",
    risk: riskBriefs.length ? `${riskBriefs.length} account relationship risk(s) need review.` : "No active relationship risk brief.",
    confidence: "High; generated from current CRM dates and statuses."
  };
  return decisionBriefsRepo.upsert({
    brief_type: "daily_action", entity_type: "daily", entity_id: null,
    title: hasImportant ? "Today's Decision Brief" : "No critical action today",
    summary: payload.summary, payload,
    priority: criticalActions.length || overdueActions.some((item) => item.priority === "critical") ? "critical" : hasImportant ? "high" : "low",
    severity: criticalActions.length ? "critical" : hasImportant ? "warning" : "none",
    expires_at: nextDayIso(now),
    source_hash: sourceHash({ today, repliedWithoutMeeting, followups, meetings, pendingMatches, messageHashes: messageBriefs.map((item) => item.source_hash), riskHashes: riskBriefs.map((item) => item.source_hash) }),
    model: "deterministic", prompt_version: "daily-action-v1"
  }, { force: options.force });
}

function nextDayIso(now: Date) {
  const next = new Date(now);
  next.setUTCHours(24, 0, 0, 0);
  return next.toISOString();
}
