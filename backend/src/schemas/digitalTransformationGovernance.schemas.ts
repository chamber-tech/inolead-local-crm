import { z } from "zod";
import { battlefieldActorSurfaces, battlefieldActorTypes, battlefieldCommandSources } from "../services/battlefieldActor";

const boundedText = (max: number) => z.string().trim().min(1).max(max);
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

const confirmation = z.object({
  confirmed: z.boolean(),
  level: z.enum(["one_click", "strong"])
}).strict();

function envelope<TExpected extends z.ZodTypeAny, TPayload extends z.ZodTypeAny>(expectedState: TExpected, payload: TPayload) {
  return z.object({
    idempotencyKey: boundedText(160).regex(/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,159}$/),
    actor,
    confirmation,
    expectedState,
    payload,
    reason: boundedText(500)
  }).strict();
}

export const strategyReviewCommandSchema = envelope(z.object({
  rowVersion,
  currentVersionId: positiveId.nullable()
}).strict(), z.object({
  strategy: z.enum(["unknown", "direct_customer", "partner_reseller", "investor", "strategic_relationship"])
}).strict());

export const classificationReviewCommandSchema = envelope(z.object({
  rowVersion,
  currentReviewedVersionId: positiveId.nullable()
}).strict(), z.object({
  industryId: positiveId.nullable(),
  confidenceContext: z.string().trim().max(500).optional()
}).strict());

export const publishCommandSchema = envelope(z.object({
  rowVersion,
  lifecycle: z.literal("draft"),
  activeVersionId: positiveId.nullable()
}).strict(), z.object({
  replaceActiveVersionId: positiveId.nullable()
}).strict());

export const deprecateCommandSchema = envelope(z.object({
  rowVersion,
  lifecycle: z.literal("active"),
  activeVersionId: positiveId
}).strict(), z.object({}).strict());

export const mapReviewCommandSchema = envelope(z.object({
  aggregateRowVersion: rowVersion,
  currentReviewedVersionId: positiveId.nullable(),
  draftRowVersion: rowVersion,
  draftLifecycle: z.literal("draft")
}).strict(), z.object({}).strict());

export const mapArchiveCommandSchema = envelope(z.object({
  aggregateRowVersion: rowVersion,
  currentReviewedVersionId: positiveId.nullable(),
  targetRowVersion: rowVersion,
  targetLifecycle: z.enum(["draft", "superseded"])
}).strict(), z.object({}).strict());

export type StrategyReviewCommand = z.output<typeof strategyReviewCommandSchema>;
export type ClassificationReviewCommand = z.output<typeof classificationReviewCommandSchema>;
export type PublishCommand = z.output<typeof publishCommandSchema>;
export type DeprecateCommand = z.output<typeof deprecateCommandSchema>;
export type MapReviewCommand = z.output<typeof mapReviewCommandSchema>;
export type MapArchiveCommand = z.output<typeof mapArchiveCommandSchema>;
