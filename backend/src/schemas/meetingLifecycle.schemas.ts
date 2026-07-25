import { z } from "zod";

const attendeeSchema = z.object({
  name: z.string().trim().max(160).optional(),
  email: z.string().trim().email().optional()
});

const scheduleBase = z.object({
  confirm: z.literal(true),
  leadId: z.coerce.number().int().positive(),
  companyId: z.coerce.number().int().positive().nullable().optional(),
  sourceCommunicationEventId: z.coerce.number().int().positive().nullable().optional(),
  title: z.string().trim().min(1).max(300),
  objective: z.string().trim().min(1).max(3000),
  startsAt: z.string().trim().min(1),
  durationMinutes: z.coerce.number().int().positive().max(480).default(30),
  timezone: z.string().trim().min(1).max(100),
  meetingType: z.enum(["online", "offline", "phone", "other"]),
  location: z.string().trim().max(1000).optional(),
  attendees: z.array(attendeeSchema).max(50).default([]),
  description: z.string().trim().max(10000).optional(),
  internalNotes: z.string().trim().max(10000).optional()
});

export const manualMeetingSchema = scheduleBase;
export const calendarMeetingSchema = scheduleBase.extend({
  addMeet: z.boolean().default(false),
  invitationsConfirmed: z.literal(true).optional(),
  meetConfirmed: z.literal(true).optional()
}).superRefine((value, context) => {
  if (value.attendees.some((item) => item.email) && !value.invitationsConfirmed) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Confirm that Google Calendar may email invitations." });
  }
  if (value.addMeet && !value.meetConfirmed) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: "Confirm Google Meet creation." });
  }
});

export const meetingProposalSchema = z.object({
  confirm: z.literal(true),
  objective: z.string().trim().min(1).max(3000),
  proposedTimes: z.array(z.string().trim().min(1).max(100)).max(8).default([]),
  note: z.string().trim().max(3000).optional()
});

export const meetingBriefGenerateSchema = z.object({
  confirm: z.literal(true),
  force: z.boolean().default(false),
  limitedContextConfirmed: z.boolean().default(false)
});

export const meetingBriefReviewSchema = z.object({
  confirm: z.literal(true),
  briefId: z.coerce.number().int().positive().nullable().optional(),
  userNotes: z.string().trim().max(5000).optional()
});

export const meetingBriefUpdateSchema = z.object({
  confirm: z.literal(true),
  briefId: z.coerce.number().int().positive(),
  payload: z.record(z.unknown()),
  changeNote: z.string().trim().max(1000).optional()
});

export const meetingBriefSectionSchema = z.object({
  confirm: z.literal(true),
  briefId: z.coerce.number().int().positive(),
  sectionKey: z.string().trim().min(1).max(120),
  instruction: z.string().trim().min(1).max(1000)
});

export const meetingHeldSchema = z.object({
  confirm: z.literal(true),
  heldAt: z.string().trim().optional(),
  note: z.string().trim().max(3000).optional()
});

export const transcriptSchema = z.object({
  confirm: z.literal(true),
  source: z.enum(["manual", "google_meet", "notes", "other"]).default("manual"),
  transcriptText: z.string().trim().min(1).max(100000),
  storeRawConfirmed: z.boolean().default(false),
  selectedExcerpts: z.array(z.string().trim().max(3000)).max(30).default([]),
  metadata: z.record(z.unknown()).optional()
});

const textList = z.array(z.string().trim().max(3000)).max(100).default([]);
export const meetingSummarySchema = z.object({
  confirm: z.literal(true),
  result: z.string().trim().max(1000).default(""),
  summary: z.string().trim().min(1).max(30000),
  needs: textList,
  painPoints: textList,
  objections: textList,
  questionsAsked: textList,
  answersGiven: textList,
  promisedActions: textList,
  documentsRequested: textList,
  buyingSignals: textList,
  proposalRequested: z.boolean().default(false),
  presentationRequested: z.boolean().default(false),
  nextFollowUpDate: z.string().trim().max(80).optional(),
  opportunityStage: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(10000).optional(),
  nextRecommendedAction: z.string().trim().max(1000).optional(),
  sourceTranscriptId: z.coerce.number().int().positive().nullable().optional(),
  supersedesSummaryId: z.coerce.number().int().positive().nullable().optional(),
  status: z.enum(["draft", "saved"]).default("saved")
});

export const summaryGenerateSchema = z.object({
  confirm: z.literal(true),
  transcriptId: z.coerce.number().int().positive().nullable().optional(),
  notes: z.string().trim().max(100000).optional()
}).refine((value) => Boolean(value.transcriptId || value.notes), { message: "Provide meeting notes or select an imported transcript." });

export const postMeetingFollowUpSchema = z.object({
  confirm: z.literal(true),
  channel: z.enum(["linkedin", "email", "whatsapp"]),
  kind: z.enum(["thank_you", "document_sharing", "proposal_follow_up", "presentation_sharing", "clarification", "next_meeting", "gentle_reminder"])
});

export const meetingHandoffSchema = z.object({
  confirm: z.literal(true),
  kind: z.enum(["proposal_opportunity", "presentation_needed", "scope_required", "executive_deck_needed", "follow_up_proposal_requested"]),
  note: z.string().trim().max(3000).optional()
});
