import { z } from "zod";

export const companyMatchSchema = z.object({
  leadId: z.coerce.number().int().positive().optional(),
  companyName: z.string().trim().max(180).optional().default(""),
  website: z.string().trim().max(500).optional().default(""),
  email: z.string().trim().max(320).optional().default(""),
  companyLinkedinUrl: z.string().trim().max(500).optional().default(""),
  country: z.string().trim().max(120).optional().default(""),
  city: z.string().trim().max(120).optional().default(""),
  industry: z.string().trim().max(180).optional().default(""),
  manualCompanyId: z.coerce.number().int().positive().optional()
});

export const rejectCompanyMatchSchema = z.object({
  createNewCompany: z.boolean().optional().default(false)
});
