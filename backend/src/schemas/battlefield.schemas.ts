import { z } from "zod";
import { battlefieldLifecycleStages } from "../services/battlefieldLifecycle.service";

export const createBattlefieldSchema = z.object({
  leadId: z.coerce.number().int().positive(),
  companyId: z.coerce.number().int().positive(),
  opportunityId: z.coerce.number().int().positive(),
  language: z.enum(["English", "Persian", "Arabic", "Bilingual"]).default("English")
});

export const createStageActionRequestSchema = z.object({
  requestType: z.literal("stage_change"),
  proposedStage: z.enum(battlefieldLifecycleStages),
  reason: z.string().trim().min(1).max(2000),
  idempotencyKey: z.string().trim().min(8).max(200),
  actor: z.string().trim().min(1).max(200).default("local_user"),
  confirmationLevel: z.enum(["one_click", "strong"]).default("one_click"),
  sourceEventId: z.coerce.number().int().positive().nullable().optional(),
  expiresAt: z.string().datetime({ offset: true }).optional()
});

export const actionRequestDecisionSchema = z.object({
  actor: z.string().trim().min(1).max(200).default("local_user"),
  approvedStage: z.enum(battlefieldLifecycleStages).optional()
});

export const actionRequestResolutionSchema = z.object({
  actor: z.string().trim().min(1).max(200).default("local_user")
});
