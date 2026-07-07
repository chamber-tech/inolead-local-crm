import { z } from "zod";

const stringish = z.preprocess(
  (value) => value === undefined || value === null ? undefined : String(value),
  z.string().optional()
);

export const leadInputSchema = z.object({
  name: stringish,
  priorityRank: stringish,
  priorityScore: z.coerce.number().optional(),
  priorityLevel: stringish,
  contactCategory: stringish,
  webAddress: stringish,
  phone: stringish,
  email: stringish,
  messageType: stringish,
  msg: stringish,
  platform: stringish,
  dateMsgSent: stringish,
  dateToFollowup: stringish,
  answer: stringish,
  priorityAction: stringish,
  company: stringish,
  jobTitle: stringish,
  location: stringish,
  linkedinUrl: stringish,
  status: stringish,
  p3Snapshot: stringish,
  p3Card: stringish,
  b3Snapshot: stringish,
  b3Card: stringish,
  inofitOffer: stringish,
  confidence: stringish,
  evidenceLimitations: stringish,
  salutationChoice: stringish,
  salutationReason: stringish,
  outreachInternalNote: stringish
}).passthrough();

export const markRepliedSchema = z.object({
  answer: z.string().trim().optional()
}).passthrough();

export const sheetSettingsSchema = z.object({
  spreadsheetId: z.string().trim().optional(),
  sheetName: z.string().trim().optional(),
  syncMode: z.enum(["manual", "auto"]).optional()
}).passthrough();

export const pdfBatchSchema = z.object({
  dirs: z.array(z.string().trim().min(1)).optional()
}).passthrough();

export const meetingSchema = z.object({
  leadId: z.coerce.number().optional(),
  title: z.string().trim().default("InoLead Meeting"),
  email: z.string().trim().optional(),
  startsAt: z.string().trim().min(1),
  durationMinutes: z.coerce.number().int().positive().max(480).default(30),
  notes: z.string().optional(),
  addMeet: z.coerce.boolean().optional()
}).passthrough();

export const gmailSendSchema = z.object({
  to: z.string().trim().min(1),
  cc: z.string().trim().optional(),
  bcc: z.string().trim().optional(),
  subject: z.string().trim().min(1),
  body: z.string().min(1)
}).passthrough();

export const leadIdSchema = z.object({
  leadId: z.coerce.number().int().positive().optional(),
  lead: leadInputSchema.optional()
}).passthrough();

export function parseBody<T extends z.ZodTypeAny>(schema: T, body: unknown): z.output<T> {
  return schema.parse(body);
}
