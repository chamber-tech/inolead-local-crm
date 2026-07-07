import { z } from "zod";

export const briefListSchema = z.object({
  brief_type: z.string().trim().optional(),
  entity_type: z.enum(["lead", "company", "opportunity", "meeting", "daily"]).optional(),
  entity_id: z.coerce.number().int().positive().optional(),
  status: z.enum(["active", "dismissed", "snoozed", "expired"]).optional()
});

export const briefRefreshSchema = z.object({
  brief_type: z.enum(["daily_action", "lead_decision", "company_entry", "meeting_prep", "message_improvement", "relationship_risk", "next_best_action"]).optional(),
  entity_type: z.enum(["lead", "company", "opportunity", "meeting", "daily"]).optional(),
  entity_id: z.coerce.number().int().positive().optional(),
  force: z.boolean().optional().default(false)
});

export const briefSnoozeSchema = z.object({
  until: z.string().datetime().optional(),
  hours: z.coerce.number().positive().max(24 * 90).optional().default(24)
});
