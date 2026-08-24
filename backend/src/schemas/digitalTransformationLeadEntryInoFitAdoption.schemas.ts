import { z } from "zod";
import { battlefieldActorSurfaces, battlefieldActorTypes, battlefieldCommandSources } from "../services/battlefieldActor";

const text = (max: number) => z.string().trim().min(1).max(max);
const id = z.coerce.number().int().positive();
const nonnegative = z.coerce.number().int().nonnegative();

const actor = z.object({
  type: z.enum(battlefieldActorTypes),
  id: text(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,119}$/),
  label: text(120),
  sourceSurface: z.enum(battlefieldActorSurfaces),
  commandSource: z.enum(battlefieldCommandSources),
  correlationId: text(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,119}$/).optional()
}).strict();

const absentParent = z.object({
  exists: z.literal(false),
  inofitOfferId: z.null(),
  currentVersionId: z.null(),
  versionRowVersion: z.literal(0),
  status: z.null()
}).strict();

const existingParent = z.object({
  exists: z.literal(true),
  inofitOfferId: id,
  currentVersionId: id.nullable(),
  versionRowVersion: nonnegative,
  status: z.literal("active")
}).strict();

export const leadEntryInoFitAdoptionCommandSchema = z.object({
  idempotencyKey: text(160).regex(/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,159}$/),
  actor,
  confirmation: z.object({ confirmed: z.boolean(), level: z.enum(["one_click", "strong"]) }).strict(),
  expectedState: z.object({
    strategyCurrentVersionId: id,
    strategyRowVersion: nonnegative,
    opportunityInoFit: z.object({
      inofitOfferId: id,
      currentVersionId: id,
      versionRowVersion: id,
      status: z.literal("active")
    }).strict(),
    proposal: z.object({ artifactId: id, artifactVersionId: id }).strict(),
    parent: z.discriminatedUnion("exists", [absentParent, existingParent])
  }).strict(),
  payload: z.object({
    offer: text(12000),
    confidence: z.string().trim().max(1000).optional()
  }).strict(),
  reason: text(500)
}).strict().superRefine((value, context) => {
  const parent = value.expectedState.parent;
  if (parent.exists && ((parent.currentVersionId === null && parent.versionRowVersion !== 0) ||
      (parent.currentVersionId !== null && parent.versionRowVersion < 1))) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "parent", "versionRowVersion"],
      message: "Parent pointer and row version must describe an exact legacy or governed state." });
  }
});

export type LeadEntryInoFitAdoptionCommand = z.output<typeof leadEntryInoFitAdoptionCommandSchema>;
