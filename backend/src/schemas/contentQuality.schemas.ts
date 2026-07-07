import { z } from "zod";

export const contentTypes = [
  "p3_profile", "b3_profile", "lead_inofit", "company_inofit", "outreach_message",
  "suggested_reply", "follow_up_message", "captured_reply_summary", "meeting_brief",
  "meeting_summary", "proposal", "presentation_deck", "sales_artifact", "generic_note"
] as const;

export const entityTypes = ["lead", "company", "meeting", "artifact", "communication_event", "system"] as const;

const sourceFactsSchema = z.object({
  leadName: z.string().trim().max(300).optional(),
  companyName: z.string().trim().max(300).optional(),
  role: z.string().trim().max(500).optional(),
  knownEmails: z.array(z.string().trim().max(320)).max(20).optional(),
  knownPhones: z.array(z.string().trim().max(80)).max(20).optional(),
  pricingSupplied: z.boolean().optional(),
  priorRelationship: z.boolean().optional(),
  meetingConfirmed: z.boolean().optional(),
  sourceText: z.string().max(30000).optional(),
  hasSourceEvidence: z.boolean().optional(),
  isStale: z.boolean().optional(),
  confidence: z.string().trim().max(80).optional()
}).passthrough();

export const contentQualityCheckSchema = z.object({
  contentType: z.enum(contentTypes),
  entityType: z.enum(entityTypes),
  entityId: z.coerce.number().int().positive(),
  relatedContentId: z.coerce.number().int().positive().nullable().optional(),
  content: z.string().max(60000).optional(),
  channel: z.enum(["linkedin", "email", "whatsapp", "phone", "manual", "internal", ""]).optional(),
  sourceFacts: sourceFactsSchema.optional(),
  controls: z.object({
    autoSend: z.boolean().optional(),
    sendConfirmed: z.boolean().optional(),
    deliveryMode: z.enum(["copy_only", "confirmation_only", "internal", "none"]).optional()
  }).optional()
});

export const contentQualityAiReviewSchema = contentQualityCheckSchema.extend({
  confirm: z.literal(true)
});
