import { z } from "zod";
import { battlefieldLifecycleStages } from "../services/battlefieldLifecycle.service";
import { battlefieldActorSurfaces, battlefieldActorTypes, battlefieldCommandSources } from "../services/battlefieldActor";
import { battlefieldCommandCapabilities } from "../db/battlefieldsCommandSafetyMigration";

export const battlefieldActorSchema = z.object({
  type: z.enum(battlefieldActorTypes),
  id: z.string().trim().min(1).max(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/),
  label: z.string().trim().min(1).max(120),
  sourceSurface: z.enum(battlefieldActorSurfaces),
  commandSource: z.enum(battlefieldCommandSources),
  correlationId: z.string().trim().min(1).max(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]*$/).optional()
});

const actorInputSchema = z.union([battlefieldActorSchema, z.string().trim().min(1).max(120)]);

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
  actor: actorInputSchema,
  confirmationLevel: z.enum(["one_click", "strong"]).default("one_click"),
  sourceEventId: z.coerce.number().int().positive().nullable().optional(),
  expiresAt: z.string().datetime({ offset: true }).optional()
});

export const actionRequestDecisionSchema = z.object({
  actor: actorInputSchema,
  approvedStage: z.enum(battlefieldLifecycleStages).optional()
});

export const actionRequestResolutionSchema = z.object({
  actor: actorInputSchema
});

const mappingStatusSchema = z.enum(["open", "resolved", "ignored", "deferred"]);
const exactIdentitySchema = z.object({
  leadId: z.coerce.number().int().positive(),
  companyId: z.coerce.number().int().positive(),
  opportunityId: z.coerce.number().int().positive()
});

export const resolveMappingIssueSchema = z.object({
  battlefieldId: z.coerce.number().int().positive().optional(),
  identity: exactIdentitySchema.optional(),
  expectedStatus: mappingStatusSchema,
  expectedUpdatedAt: z.string().trim().min(1).max(80),
  expectedCandidateSetHash: z.string().regex(/^[a-f0-9]{64}$/),
  idempotencyKey: z.string().trim().min(8).max(200),
  actor: battlefieldActorSchema,
  confirmation: z.object({
    confirmed: z.literal(true),
    method: z.literal("strong_local_confirmation")
  }),
  reason: z.string().trim().max(500).optional(),
  reevaluateCandidates: z.boolean().default(false)
}).superRefine((value, context) => {
  if (Boolean(value.battlefieldId) === Boolean(value.identity)) {
    context.addIssue({ code: z.ZodIssueCode.custom,
      message: "Provide either battlefieldId or identity.", path: ["battlefieldId"] });
  }
});

export const mappingIssueDispositionSchema = z.object({
  expectedStatus: mappingStatusSchema,
  expectedUpdatedAt: z.string().trim().min(1).max(80),
  idempotencyKey: z.string().trim().min(8).max(200),
  actor: battlefieldActorSchema,
  reason: z.string().trim().min(1).max(500)
});

export const changeBattlefieldActivationSchema = z.object({
  enabled: z.boolean(),
  expectedEnabled: z.boolean(),
  expectedVersion: z.coerce.number().int().nonnegative(),
  idempotencyKey: z.string().trim().min(8).max(200),
  confirmed: z.literal(true),
  actor: battlefieldActorSchema,
  reason: z.string().trim().min(1).max(500)
});

export const battlefieldCapabilitySchema = z.enum(battlefieldCommandCapabilities);
