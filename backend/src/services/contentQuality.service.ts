import { db } from "../db";
import { communicationEventsRepo } from "../db/repositories/communicationEvents.repo";
import { contentQualityChecksRepo, type ContentQualityRecordInput } from "../db/repositories/contentQualityChecks.repo";
import { getLead } from "./leads.service";
import { hashContent, runDeterministicContentQuality, type ContentQualityInput } from "./contentQualityDeterministic.service";
import { runAiContentQualityReview } from "./contentQualityAiReview.service";

export type ContentQualityRequest = Omit<ContentQualityInput, "content"> & { content?: string };

export function checkContentQuality(request: ContentQualityRequest) {
  const input = resolveInput(request);
  const result = runDeterministicContentQuality(input);
  return contentQualityChecksRepo.create(result);
}

export async function reviewContentQualityWithAi(request: ContentQualityRequest) {
  const input = resolveInput(request);
  const deterministic = runDeterministicContentQuality(input);
  const result = await runAiContentQualityReview(input, deterministic);
  return contentQualityChecksRepo.create(result);
}

export function listContentQuality(entityType: string, entityId: number) {
  return contentQualityChecksRepo.listForEntity(entityType, entityId);
}

export function getContentQuality(id: number) {
  const result = contentQualityChecksRepo.get(id);
  if (!result) throw new Error("Content quality check not found.");
  return result;
}

export function latestCommunicationQuality(eventId: number, content?: string) {
  const quality = contentQualityChecksRepo.latestForEntity("communication_event", eventId, content === undefined ? undefined : hashContent(content)) as any;
  if (quality?.contentType === "outreach_message" && !String(quality.metadata?.ruleVersion || "").startsWith("quality-gate-v3")) return null;
  return quality;
}

export function checkCommunicationEventQuality(eventId: number) {
  const event = communicationEventsRepo.get(eventId) as any;
  if (!event) throw new Error("Communication event not found.");
  return checkContentQuality({ contentType: contentTypeForEvent(event.type), entityType: "communication_event",
    entityId: event.id, relatedContentId: event.id, channel: event.channel });
}

function resolveInput(request: ContentQualityRequest): ContentQualityInput {
  if (request.entityType !== "communication_event") {
    return { ...request, content: String(request.content || "") };
  }
  const event = communicationEventsRepo.get(request.entityId) as any;
  if (!event) throw new Error("Communication event not found.");
  const lead = getLead(event.leadId) as any;
  if (!lead) throw new Error("Related lead not found.");
  const evidenceCount = Number((db.prepare("SELECT COUNT(*) AS count FROM source_evidence WHERE lead_id=? OR company_id=?")
    .get(lead.id, lead.primaryCompanyId || -1) as any)?.count || 0);
  const priorRelationship = Boolean(db.prepare(`SELECT id FROM communication_events
    WHERE lead_id=? AND id!=? AND type IN ('outreach_sent','lead_reply','follow_up_sent','meeting_scheduled')
      AND COALESCE(json_extract(metadata_json, '$.isRemovedFromActiveThread'), 0) != 1 LIMIT 1`).get(lead.id, event.id));
  const meetingConfirmed = Boolean(db.prepare("SELECT id FROM meetings WHERE lead_id=? LIMIT 1").get(lead.id));
  const channel = String(event.channel || request.channel || "").toLowerCase();
  return {
    contentType: contentTypeForEvent(event.type, request.contentType), entityType: "communication_event",
    entityId: event.id, relatedContentId: event.id, content: event.body || event.summary || "", channel,
    sourceFacts: { leadName: lead.name || "", companyName: lead.accountName || lead.company || "", role: lead.jobTitle || "",
      knownEmails: [lead.email].filter(Boolean), knownPhones: [lead.phone].filter(Boolean), pricingSupplied: false,
      priorRelationship, meetingConfirmed, sourceText: event.type === "lead_reply" ? event.body : "",
      hasSourceEvidence: evidenceCount > 0, confidence: lead.confidence || "",
      relationshipType: event.metadata?.relationshipType || lead.relationshipType || "" },
    controls: { autoSend: false, sendConfirmed: false,
      deliveryMode: channel === "email" ? "confirmation_only" : ["linkedin", "whatsapp"].includes(channel) ? "copy_only" : "internal" }
  };
}

function contentTypeForEvent(type: string, fallback = "generic_note") {
  if (type === "outreach_draft" || type === "outreach_sent") return "outreach_message";
  if (type === "response_draft") return "suggested_reply";
  if (type === "follow_up_draft" || type === "follow_up_sent") return "follow_up_message";
  if (type === "lead_reply") return "captured_reply_summary";
  return fallback;
}

export function toStoredQuality(result: ReturnType<typeof runDeterministicContentQuality>): ContentQualityRecordInput { return result; }
