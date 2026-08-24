import { db } from "../../db";
import { decisionBriefsRepo } from "../../db/repositories/decisionBriefs.repo";
import { generateCompanyEntryBrief } from "./companyEntryBrief.service";
import { generateLeadDecisionBrief } from "./leadDecisionBrief.service";
import { compact, sourceHash } from "./briefUtils";

export function generateMeetingPrepBrief(meetingId: number, options: { force?: boolean } = {}) {
  const meeting = db.prepare("SELECT * FROM meetings WHERE id=?").get(meetingId) as any;
  if (!meeting) throw new Error("Meeting not found.");
  const lead = meeting.lead_id ? db.prepare(`SELECT l.*, c.id AS company_id, c.name AS company_name
    FROM leads l LEFT JOIN companies c ON c.id=l.primary_company_id WHERE l.id=?`).get(meeting.lead_id) as any : null;
  const leadBrief = lead ? generateLeadDecisionBrief(lead.id) : null;
  const companyBrief = lead?.company_id ? generateCompanyEntryBrief(lead.company_id) : null;
  const outreach = lead ? db.prepare("SELECT channel, message, event_type, sent_at FROM outreach_events WHERE lead_id=? ORDER BY created_at DESC LIMIT 5").all(lead.id) as any[] : [];
  const communications = lead ? db.prepare(`SELECT type, channel, body, summary, created_at FROM communication_events
    WHERE lead_id=? ORDER BY created_at DESC, id DESC LIMIT 12`).all(lead.id) as any[] : [];
  const p3 = lead ? db.prepare("SELECT snapshot, card, confidence FROM p3_analysis WHERE lead_id=?").get(lead.id) as any : null;
  const b3 = lead?.company_id ? db.prepare("SELECT snapshot, card, confidence FROM b3_profiles WHERE company_id=?").get(lead.company_id) as any : null;
  const companyInofit = lead?.company_id ? db.prepare("SELECT offer, confidence FROM inofit_offers WHERE scope_type='company' AND company_id=? ORDER BY id DESC LIMIT 1").get(lead.company_id) as any : null;
  const leadInofit = lead && meeting.company_id ? db.prepare(`SELECT offer, confidence FROM inofit_offers
    WHERE scope_type='lead_entry' AND lead_id=? AND company_id=? AND status='active'`).get(lead.id, meeting.company_id) as any : null;
  const latestReply = communications.find((event) => event.type === "lead_reply");
  const latestOutreach = communications.find((event) => ["outreach_sent", "follow_up_sent", "outreach_draft"].includes(event.type));
  const objective = compact(meeting.objective || meeting.title, 240);
  const context = compact(meeting.description || meeting.notes || leadBrief?.payload.why_this_matters || `Meeting titled ${meeting.title}.`, 260);
  const bestAngle = compact(leadInofit?.offer || companyInofit?.offer || leadBrief?.payload.best_angle || companyBrief?.payload.main_opportunity || "Clarify the business priority before discussing a solution.", 240);
  const payload = {
    lead_name: lead?.name || "Unlinked meeting",
    company_name: lead?.company_name || lead?.company || "",
    meeting_objective: objective,
    attendees_and_context: compact(`${lead?.name || "Unlinked attendee"} · ${lead?.job_title || "Role not set"}${lead?.company_name || lead?.company ? ` · ${lead?.company_name || lead?.company}` : ""}`, 260),
    why_this_meeting_matters: context,
    lead_account_summary: compact(`${leadBrief?.summary || "Lead decision context is limited."} ${b3?.snapshot || companyBrief?.summary || ""}`, 420),
    conversation_history_summary: compact(`${latestOutreach?.body || latestOutreach?.summary || "No prior outreach is recorded."} ${latestReply?.body || latestReply?.summary || "No captured reply is attached."}`, 420),
    likely_interest_need: bestAngle,
    recommended_agenda: ["Confirm the meeting objective and desired outcome", "Validate the highest-priority workflow or opportunity", "Agree the owner, evidence, and next validation step"],
    key_talking_points: [objective, bestAngle, compact(companyBrief?.payload.why_this_matters || "Keep the discussion evidence-bound and operational.", 220)].filter(Boolean),
    questions_to_ask: ["What outcome would make this conversation useful?", "Which current workflow or constraint matters most?", "Who else should validate the next step?"],
    risks_avoid: compact(leadBrief?.payload.avoid_this || "Avoid a broad product presentation before validating the meeting goal.", 240),
    assets_to_prepare: "A concise relevant proof point or one-page capability summary.",
    suggested_next_step: "Agree on one validated need, owner, and dated follow-up action.",
    internal_notes: "Use P3 silently for tone and depth. Do not repeat profile analysis or unsupported company facts.",
    attendee_context: compact(`${lead?.job_title || "Role not set"}${lead?.contact_category ? ` · ${lead.contact_category}` : ""}`, 180),
    account_context: compact(b3?.snapshot || companyBrief?.summary || lead?.company || "Company context is limited.", 360),
    previous_outreach_summary: compact(latestOutreach?.body || latestOutreach?.summary || outreach[0]?.message || "No prior outreach is recorded.", 260),
    latest_reply_summary: compact(latestReply?.body || latestReply?.summary || "No captured reply is attached to this meeting.", 260),
    context,
    why_this_matters: context,
    best_angle: bestAngle,
    recommended_talking_points: [objective, bestAngle, compact(companyBrief?.payload.why_this_matters || p3?.snapshot || "Validate the operational priority and decision process.", 220)].filter(Boolean),
    say_this: compact(leadBrief?.payload.say_this || `Open by confirming this objective: ${objective}`, 220),
    avoid_this: compact(leadBrief?.payload.avoid_this || "Avoid a broad product presentation before validating the meeting goal.", 220),
    key_questions: [
      "What outcome would make this conversation useful?",
      "Which current workflow or constraint matters most?",
      "Who else should validate the next step?"
    ],
    likely_objections: ["The priority or timing may not yet be confirmed.", "The right internal owner may not be in the meeting."],
    inofamily_positioning: compact(bestAngle, 240),
    desired_outcome: "Agree on one validated need, owner, and next step.",
    next_step_after_meeting: "Record decisions, relationship state, and a dated follow-up before the end of the day.",
    next_action: "Review the brief and prepare the three key questions.",
    asset_needed: "A concise relevant proof point or one-page capability summary.",
    risk: lead ? "Do not contradict prior outreach or contact another account stakeholder without context." : "Meeting is not linked to a lead.",
    confidence: leadBrief?.payload.confidence || p3?.confidence || b3?.confidence || "Medium"
  };
  return decisionBriefsRepo.upsert({
    brief_type: "meeting_prep", entity_type: "meeting", entity_id: meetingId, meeting_id: meetingId,
    title: `Meeting Prep: ${meeting.title}`, summary: `${context} Goal: ${payload.desired_outcome}`,
    payload, priority: startsWithinHours(meeting.starts_at, 24) ? "critical" : "high",
    severity: lead ? "info" : "warning", expires_at: meeting.starts_at,
    source_hash: sourceHash({ meeting, lead, leadBrief: leadBrief?.source_hash, companyBrief: companyBrief?.source_hash,
      outreach, communications, p3, b3, companyInofit, leadInofit }),
    model: "deterministic", prompt_version: "meeting-prep-v1"
  }, options);
}

function startsWithinHours(value: string, hours: number) {
  const delta = new Date(value).getTime() - Date.now();
  return delta >= 0 && delta <= hours * 60 * 60 * 1000;
}
