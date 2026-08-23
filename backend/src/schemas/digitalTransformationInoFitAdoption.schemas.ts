import { z } from "zod";
import { battlefieldActorSurfaces, battlefieldActorTypes, battlefieldCommandSources } from "../services/battlefieldActor";

const text = (max: number) => z.string().trim().min(1).max(max);
const id = z.coerce.number().int().positive();
const rowVersion = z.coerce.number().int().nonnegative();

const actor = z.object({
  type: z.enum(battlefieldActorTypes), id: text(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,119}$/),
  label: text(120), sourceSurface: z.enum(battlefieldActorSurfaces), commandSource: z.enum(battlefieldCommandSources),
  correlationId: text(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,119}$/).optional()
}).strict();

export const opportunityInoFitAdoptionCommandSchema = z.object({
  idempotencyKey: text(160).regex(/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,159}$/),
  actor,
  confirmation: z.object({ confirmed: z.boolean(), level: z.enum(["one_click", "strong"]) }).strict(),
  expectedState: z.object({
    promotionId: id,
    strategyCurrentVersionId: id,
    strategyRowVersion: rowVersion,
    parent: z.object({
      exists: z.boolean(), inofitOfferId: id.nullable(), currentVersionId: id.nullable(),
      versionRowVersion: rowVersion, status: z.literal("active").nullable()
    }).strict()
  }).strict(),
  payload: z.object({ promotionId: id, offer: text(12000), confidence: z.string().trim().max(1000).optional() }).strict(),
  reason: text(500)
}).strict().superRefine((value, context) => {
  if (value.payload.promotionId !== value.expectedState.promotionId) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "promotionId"], message: "Promotion expected state must match the exact payload Promotion." });
  }
  const parent = value.expectedState.parent;
  if (!parent.exists && (parent.inofitOfferId !== null || parent.currentVersionId !== null || parent.versionRowVersion !== 0 || parent.status !== null)) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "parent"], message: "Absent parent expected state must use null identifiers/status and row version zero." });
  }
  if (parent.exists && (parent.inofitOfferId === null || parent.status !== "active")) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "parent"], message: "Existing parent expected state requires its exact ID and active status." });
  }
  if (parent.exists && parent.currentVersionId === null && parent.versionRowVersion !== 0) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "parent", "versionRowVersion"], message: "A legacy unversioned parent requires row version zero." });
  }
  if (parent.exists && parent.currentVersionId !== null && parent.versionRowVersion < 1) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "parent", "versionRowVersion"], message: "A governed parent requires a positive row version." });
  }
});

export type OpportunityInoFitAdoptionCommand = z.output<typeof opportunityInoFitAdoptionCommandSchema>;
