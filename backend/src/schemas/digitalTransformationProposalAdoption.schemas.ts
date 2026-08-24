import { z } from "zod";
import { battlefieldActorSurfaces, battlefieldActorTypes, battlefieldCommandSources } from "../services/battlefieldActor";

const text = (max: number) => z.string().trim().min(1).max(max);
const id = z.coerce.number().int().positive();
const rowVersion = z.coerce.number().int().nonnegative();

const actor = z.object({
  type: z.enum(battlefieldActorTypes),
  id: text(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,119}$/),
  label: text(120),
  sourceSurface: z.enum(battlefieldActorSurfaces),
  commandSource: z.enum(battlefieldCommandSources),
  correlationId: text(120).regex(/^[A-Za-z0-9][A-Za-z0-9._:@-]{0,119}$/).optional()
}).strict();

const proposalArtifactTypes = [
  "executive_proposal",
  "short_business_proposal",
  "technical_scope_draft",
  "meeting_follow_up_proposal",
  "custom_crm_workflow_proposal",
  "google_docs_proposal"
] as const;

const createTarget = z.object({
  mode: z.literal("create_artifact"),
  battlefieldId: id.optional()
}).strict();

const existingTarget = z.object({
  mode: z.literal("existing_artifact"),
  artifactId: id
}).strict();

const createExpectedArtifact = z.object({ mode: z.literal("create_artifact") }).strict();
const existingExpectedArtifact = z.object({
  mode: z.literal("existing_artifact"),
  artifactId: id,
  currentVersionId: id.nullable(),
  status: text(80)
}).strict();

export const transformationProposalAdoptionCommandSchema = z.object({
  idempotencyKey: text(160).regex(/^[A-Za-z0-9][A-Za-z0-9._:@/-]{0,159}$/),
  actor,
  confirmation: z.object({ confirmed: z.boolean(), level: z.enum(["one_click", "strong"]) }).strict(),
  expectedState: z.object({
    strategyCurrentVersionId: id,
    strategyRowVersion: rowVersion,
    opportunityInoFit: z.object({
      inofitOfferId: id,
      currentVersionId: id,
      versionRowVersion: z.coerce.number().int().positive(),
      status: z.literal("active")
    }).strict(),
    artifact: z.discriminatedUnion("mode", [createExpectedArtifact, existingExpectedArtifact])
  }).strict(),
  payload: z.object({
    target: z.discriminatedUnion("mode", [createTarget, existingTarget]),
    thesisSnapshot: text(2000),
    includedInitiativeIds: z.array(id).min(1).max(100),
    proposal: z.object({
      artifactType: z.enum(proposalArtifactTypes).default("executive_proposal"),
      title: text(300),
      markdownContent: text(50000),
      language: text(80).optional(),
      tone: text(120).optional(),
      templateStyle: text(120).optional()
    }).strict()
  }).strict(),
  reason: text(500)
}).strict().superRefine((value, context) => {
  if (new Set(value.payload.includedInitiativeIds).size !== value.payload.includedInitiativeIds.length) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["payload", "includedInitiativeIds"], message: "Included Initiative IDs must be unique." });
  }
  if (value.payload.target.mode !== value.expectedState.artifact.mode) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "artifact"], message: "Artifact expected state must match the target mode." });
  } else if (value.payload.target.mode === "existing_artifact" && value.expectedState.artifact.mode === "existing_artifact" &&
      value.payload.target.artifactId !== value.expectedState.artifact.artifactId) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ["expectedState", "artifact", "artifactId"], message: "Artifact expected state must match the exact target Artifact." });
  }
});

export type TransformationProposalAdoptionCommand = z.output<typeof transformationProposalAdoptionCommandSchema>;
export { proposalArtifactTypes };
