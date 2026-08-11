import { z } from "zod";

const existingIdentity = z.object({ mode: z.literal("existing"), id: z.coerce.number().int().positive() });
const manualLead = z.object({
  mode: z.literal("create"),
  name: z.string().trim().min(1).max(180),
  jobTitle: z.string().trim().max(180).default(""),
  email: z.string().trim().max(255).default(""),
  phone: z.string().trim().max(120).default(""),
  linkedinUrl: z.string().trim().max(500).default(""),
  location: z.string().trim().max(180).default(""),
  duplicateResolution: z.literal("create_separate").optional()
});
const manualCompany = z.object({
  mode: z.literal("create"),
  name: z.string().trim().min(2).max(180),
  website: z.string().trim().max(500).default(""),
  domain: z.string().trim().max(255).default(""),
  country: z.string().trim().max(120).default(""),
  industry: z.string().trim().max(180).default("")
});
const newOpportunity = z.object({
  mode: z.literal("create"),
  title: z.string().trim().min(2).max(240),
  description: z.string().trim().max(4000).default("")
});

export const newBattlefieldIntakeInputSchema = z.object({
  lead: z.union([existingIdentity, manualLead]),
  company: z.union([existingIdentity, manualCompany]),
  opportunity: z.union([existingIdentity, newOpportunity]),
  language: z.enum(["English", "Persian", "Arabic", "Bilingual"]).default("English")
});

export const newBattlefieldCommitSchema = newBattlefieldIntakeInputSchema.extend({
  idempotencyKey: z.string().trim().min(12).max(200),
  confirmation: z.object({ confirmed: z.literal(true), method: z.literal("strong_local_confirmation") })
});

export type NewBattlefieldIntakeInput = z.output<typeof newBattlefieldIntakeInputSchema>;
export type NewBattlefieldCommitInput = z.output<typeof newBattlefieldCommitSchema>;
