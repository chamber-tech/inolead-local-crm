import { z } from "zod";
import { battlefieldActorSurfaces, battlefieldActorTypes, battlefieldCommandSources } from "../services/battlefieldActor";

const boundedText = (max: number) => z.string().trim().min(1).max(max);
const optionalText = (max: number) => z.string().trim().max(max).optional();
const positiveId = z.coerce.number().int().positive();
const rowVersion = z.coerce.number().int().nonnegative();

const actor = z.object({
  type: z.enum(battlefieldActorTypes),
  id: boundedText(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,119}$/),
  label: boundedText(120),
  sourceSurface: z.enum(battlefieldActorSurfaces),
  commandSource: z.enum(battlefieldCommandSources),
  correlationId: boundedText(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,119}$/).optional()
}).strict();

const leadLink = z.object({
  leadId: positiveId,
  relationshipRole: optionalText(120),
  isPrimary: z.boolean().optional()
}).strict();

const target = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("existing_opportunity"), opportunityId: positiveId }).strict(),
  z.object({
    mode: z.literal("create_opportunity"),
    title: boundedText(240),
    description: optionalText(4000),
    strategy: z.object({ value: z.literal("direct_customer") }).strict()
  }).strict()
]);

export const initiativePromotionCommandSchema = z.object({
  idempotencyKey: boundedText(160).regex(/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,159}$/),
  actor,
  confirmation: z.object({ confirmed: z.boolean(), level: z.enum(["one_click", "strong"]) }).strict(),
  expectedState: z.object({
    mapVersionId: positiveId,
    mapAggregateRowVersion: rowVersion,
    mapCurrentReviewedVersionId: positiveId,
    strategyVersionId: positiveId.nullable(),
    strategyRowVersion: rowVersion,
    existingPromotionId: z.null(),
    opportunityCompanyId: positiveId.optional(),
    opportunityStatus: boundedText(80).optional(),
    leadOpportunityLinked: z.boolean().optional(),
    newOpportunityStrategyAuthorityAbsent: z.literal(true).optional()
  }).strict(),
  payload: z.object({ target, leadLink: leadLink.optional() }).strict(),
  reason: boundedText(500)
}).strict().superRefine((value, context) => {
  const expected = value.expectedState;
  const leadExpected = expected.leadOpportunityLinked;
  if (Boolean(value.payload.leadLink) !== (leadExpected !== undefined)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "leadOpportunityLinked"], message: "Lead-link expected state is required exactly when a Lead link is requested." });
  }
  if (value.payload.target.mode === "existing_opportunity") {
    if (expected.strategyVersionId === null || expected.opportunityCompanyId === undefined || expected.opportunityStatus === undefined) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState"], message: "Existing Opportunity promotion requires exact Opportunity and Strategy expected state." });
    }
    if (expected.newOpportunityStrategyAuthorityAbsent !== undefined) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "newOpportunityStrategyAuthorityAbsent"], message: "New-Opportunity Strategy absence is not valid for an existing Opportunity." });
    }
  } else {
    if (expected.strategyVersionId !== null || expected.strategyRowVersion !== 0 || expected.newOpportunityStrategyAuthorityAbsent !== true) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState"], message: "New Opportunity promotion must assert absent Strategy authority before deterministic Version 1 creation." });
    }
    if (expected.opportunityCompanyId !== undefined || expected.opportunityStatus !== undefined) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState"], message: "Existing Opportunity expected state is not valid for a new Opportunity." });
    }
  }
});

export type InitiativePromotionCommand = z.output<typeof initiativePromotionCommandSchema>;
