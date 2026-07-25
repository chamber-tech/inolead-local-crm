import { z } from "zod";
import { auditIssueTypes, reprocessingModes } from "../types/audit";

export const MAX_AUDIT_SELECTION = 500;

export const auditRunSchema = z.object({
  scope: z.enum(["all", "selected"]).default("all"), mode: z.literal("audit_only").default("audit_only"),
  entity_type: z.enum(["lead", "company", "opportunity"]).optional(),
  entity_ids: z.array(z.coerce.number().int().positive()).max(MAX_AUDIT_SELECTION, "Selection is limited to 500 records per action.").optional().default([])
}).superRefine((value, ctx) => {
  if (value.scope === "selected" && (!value.entity_type || !value.entity_ids.length)) ctx.addIssue({ code: "custom", message: "Selected audits require entity_type and entity_ids." });
});
export const auditItemsQuerySchema = z.object({
  run_id: z.coerce.number().int().positive().optional(), entity_type: z.string().optional(),
  issue_type: z.enum(auditIssueTypes).optional(), severity: z.enum(["critical", "high", "medium", "low", "info"]).optional(),
  status: z.enum(["open", "resolved", "ignored"]).optional()
});
export const reprocessingJobSchema = z.object({
  audit_run_id: z.coerce.number().int().positive().optional(), scope: z.enum(["selected", "all"]).default("selected"),
  mode: z.enum(reprocessingModes), audit_item_ids: z.array(z.coerce.number().int().positive()).max(MAX_AUDIT_SELECTION, "Selection is limited to 500 findings per action.").default([])
});
export const reprocessingPreviewSchema = z.object({
  mode: z.enum(reprocessingModes), audit_item_ids: z.array(z.coerce.number().int().positive()).max(MAX_AUDIT_SELECTION, "Selection is limited to 500 findings per action.").default([])
});
export const reprocessingRunSchema = z.object({ confirm: z.boolean().optional().default(false) });
export const auditDispositionSchema = z.object({ reason: z.string().trim().max(500).optional().default("") });
