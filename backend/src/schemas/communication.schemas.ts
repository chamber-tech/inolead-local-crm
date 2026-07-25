import { z } from "zod";

const clientTimeShape = {
  clientOccurredAt: z.string().datetime({ offset: true }).optional(),
  clientTimeZone: z.string().trim().min(1).max(100).regex(/^[A-Za-z0-9_+\-/]+$/).optional(),
  clientUtcOffsetMinutes: z.coerce.number().int().min(-840).max(840).optional()
};

export const communicationEventTypes = [
  "outreach_draft", "outreach_sent", "message_copied", "lead_reply", "response_draft",
  "follow_up_draft", "follow_up_sent", "meeting_opportunity", "meeting_scheduled",
  "proposal_requested", "proposal_draft_created", "proposal_sent",
  "proposal_reviewed", "proposal_exported",
  "presentation_requested", "presentation_draft_created", "presentation_sent",
  "presentation_outline_created", "presentation_reviewed", "presentation_exported",
  "brand_assets_added", "meeting_transcript_imported", "meeting_summary_draft_created",
  "meeting_summary_saved", "meeting_summary_added", "post_meeting_follow_up_drafted",
  "post_meeting_follow_up_sent", "meeting_proposed", "meeting_brief_created",
  "meeting_brief_refreshed", "meeting_brief_reviewed", "meeting_held",
  "proposal_opportunity", "scope_required", "executive_deck_needed",
  "follow_up_proposal_requested", "artifact_exported", "artifact_updated",
  "artifact_archived", "internal_note"
] as const;

const communicationEventBaseSchema = z.object({
  type: z.enum(communicationEventTypes),
  channel: z.enum(["linkedin", "email", "whatsapp", "phone", "calendar", "manual", "internal", ""]).optional(),
  direction: z.enum(["inbound", "outbound", "internal"]).optional(),
  status: z.string().trim().max(80).optional(),
  subject: z.string().trim().max(300).optional(),
  body: z.string().trim().max(20000).optional(),
  summary: z.string().trim().max(500).optional(),
  source: z.string().trim().max(120).optional(),
  metadata: z.record(z.unknown()).optional(),
  sentAt: z.string().trim().max(80).optional(),
  replyToEventId: z.coerce.number().int().positive().nullable().optional(),
  isCurrentDraft: z.boolean().optional(),
  requiresResponse: z.boolean().optional(),
  nextAction: z.string().trim().max(500).optional(),
  qualityOverride: z.boolean().optional(),
  qualityOverrideAcknowledgement: z.string().trim().max(200).optional(),
  ...clientTimeShape
});

export const communicationEventSchema = communicationEventBaseSchema.refine(
  (value) => Boolean(value.body || value.summary),
  { message: "An event needs body text or a summary." }
);

export const communicationUpdateSchema = communicationEventBaseSchema.partial();

export const replaceCommunicationSchema = z.object({
  confirm: z.literal(true),
  body: z.string().trim().min(1).max(20000),
  subject: z.string().trim().max(300).optional(),
  summary: z.string().trim().max(500).optional(),
  ...clientTimeShape
});

export const markCommunicationSentSchema = z.object({
  confirm: z.literal(true),
  sentAt: z.string().trim().optional(),
  deliveryMethod: z.enum(["manual", "gmail"]).optional(),
  ...clientTimeShape
});

export const editCommunicationEventSchema = z.object({
  body: z.string().trim().max(20000).optional(),
  subject: z.string().trim().max(300).optional(),
  summary: z.string().trim().max(500).optional(),
  channel: z.enum(["linkedin", "email", "whatsapp", "phone", "calendar", "manual", "internal", ""]).optional(),
  editReason: z.string().trim().max(500).optional(),
  ...clientTimeShape
}).refine(value => value.body !== undefined || value.subject !== undefined || value.summary !== undefined || value.channel !== undefined,
  { message: "Provide content or channel metadata to correct." });

export const removeCommunicationEventSchema = z.object({
  confirm: z.literal(true),
  reason: z.string().trim().max(500).optional(),
  ...clientTimeShape
});

export const restoreCommunicationEventSchema = z.object({
  confirm: z.literal(true),
  ...clientTimeShape
});

export const undoCommunicationSentSchema = z.object({
  confirm: z.literal(true),
  reason: z.string().trim().max(500).optional(),
  ...clientTimeShape
});

export const replyCaptureSchema = z.object({
  body: z.string().trim().min(1).max(20000),
  channel: z.enum(["linkedin", "email", "whatsapp", "phone", "manual"]).default("manual"),
  receivedAt: z.string().trim().optional(),
  ...clientTimeShape
});

export const generateResponseSchema = z.object({
  confirm: z.literal(true),
  channel: z.enum(["linkedin", "email", "whatsapp"]).optional(),
  instruction: z.string().trim().max(1000).optional(),
  ...clientTimeShape
});

export const generateFollowUpSchema = z.object({
  confirm: z.literal(true),
  channel: z.enum(["linkedin", "email", "whatsapp"]).optional(),
  ...clientTimeShape
});

export const generateOutreachSchema = z.object({
  confirm: z.literal(true),
  channel: z.enum(["linkedin", "email", "whatsapp"]).optional(),
  ...clientTimeShape
});

export const handoffSchema = z.object({
  kind: z.enum(["meeting_opportunity", "proposal_opportunity", "presentation_needed"]),
  note: z.string().trim().max(1000).optional(),
  ...clientTimeShape
});
