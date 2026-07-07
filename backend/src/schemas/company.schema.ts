import { z } from "zod";

export const companyInputSchema = z.object({
  name: z.string().trim().min(2).max(180),
  website: z.string().trim().max(500).optional().default(""),
  domain: z.string().trim().max(255).optional().default(""),
  linkedinUrl: z.string().trim().max(500).optional().default(""),
  country: z.string().trim().max(120).optional().default(""),
  city: z.string().trim().max(120).optional().default(""),
  industry: z.string().trim().max(180).optional().default(""),
  aliases: z.array(z.string().trim().min(1).max(180)).max(50).optional().default([])
});

export const companyPatchSchema = companyInputSchema.partial();
