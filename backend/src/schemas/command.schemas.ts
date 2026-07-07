import { z } from "zod";

export const askQuerySchema = z.object({
  query: z.string().trim().min(1).max(500),
  mode: z.enum(["deterministic", "ai_synthesis"]).default("deterministic"),
  entityContext: z.object({
    type: z.string().trim().max(50).optional(),
    id: z.coerce.number().int().positive().optional()
  }).optional(),
  includeSources: z.coerce.boolean().default(true)
}).passthrough();

export const notificationSnoozeSchema = z.object({
  until: z.string().trim().optional(),
  hours: z.coerce.number().int().positive().max(720).optional()
}).passthrough();
