import { z } from "zod";

export const artifactTypes = [
  "customer_system_fit_plan", "client_solution_fit_note", "partner_opportunity_map",
  "investment_growth_brief", "portfolio_systems_opportunity_map", "meeting_proposal",
  "scope_outline", "follow_up_summary",
  "executive_proposal", "short_business_proposal", "technical_scope_draft",
  "meeting_follow_up_proposal", "executive_presentation_deck", "meeting_follow_up_deck",
  "one_page_company_opportunity_brief", "inofamily_capability_brief",
  "custom_crm_workflow_proposal", "markdown_export", "pdf_export",
  "google_docs_proposal", "google_slides_presentation"
] as const;

const hex = z.string().trim().regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, "Use a valid hex color.").or(z.literal("")).optional();

export const brandAssetSchema = z.object({
  scopeType: z.enum(["global", "company", "artifact"]).default("global"),
  scopeId: z.coerce.number().int().positive().nullable().optional(),
  logoOriginalName: z.string().trim().max(240).optional(),
  primaryColor: hex,
  secondaryColor: hex,
  accentColor: hex,
  backgroundPreference: z.string().trim().max(80).optional(),
  fontPreference: z.string().trim().max(120).optional(),
  tone: z.enum(["formal", "executive", "technical", "startup", "government", "banking", "real_estate", "custom", ""]).optional(),
  templateStyle: z.enum(["minimal", "executive", "technical", "proposal", "follow_up", ""]).optional(),
  footerText: z.string().trim().max(1000).optional(),
  metadata: z.record(z.unknown()).optional()
});

export const artifactCreateSchema = z.object({
  battlefieldId: z.coerce.number().int().positive().nullable().optional(),
  leadId: z.coerce.number().int().positive().nullable().optional(),
  companyId: z.coerce.number().int().positive().nullable().optional(),
  meetingId: z.coerce.number().int().positive().nullable().optional(),
  sourceEventId: z.coerce.number().int().positive().nullable().optional(),
  artifactType: z.enum(artifactTypes),
  title: z.string().trim().min(1).max(300),
  language: z.enum(["English", "Persian", "Arabic", "Bilingual"]).default("English"),
  tone: z.string().trim().max(80).default("executive"),
  templateStyle: z.string().trim().max(80).default("minimal"),
  brandAssetId: z.coerce.number().int().positive().nullable().optional(),
  objective: z.string().trim().min(1).max(3000),
  recommendedAngle: z.string().trim().max(3000).optional(),
  metadata: z.record(z.unknown()).optional(),
  contentFormat: z.enum(["plain_text", "structured_blocks", "rich_text", "markdown_legacy"]).default("structured_blocks")
});

export const artifactUpdateSchema = z.object({
  title: z.string().trim().min(1).max(300).optional(),
  artifactType: z.enum(artifactTypes).optional(),
  language: z.enum(["English", "Persian", "Arabic", "Bilingual"]).optional(),
  tone: z.string().trim().max(80).optional(),
  templateStyle: z.string().trim().max(80).optional(),
  brandAssetId: z.coerce.number().int().positive().nullable().optional(),
  objective: z.string().trim().max(3000).optional(),
  recommendedAngle: z.string().trim().max(3000).optional(),
  outline: z.array(z.record(z.unknown())).max(80).optional(),
  content: z.record(z.unknown()).optional(),
  markdownContent: z.string().max(120000).optional(),
  status: z.enum(["requested", "outline_ready", "draft_ready", "reviewed", "export_ready", "exported", "sent", "archived"]).optional(),
  changeNote: z.string().trim().max(500).optional(),
  contentFormat: z.enum(["plain_text", "structured_blocks", "rich_text", "markdown_legacy"]).optional()
});

export const rollbackArtifactVersionSchema = z.object({
  confirm: z.literal(true),
  versionId: z.coerce.number().int().positive(),
  actor: z.string().trim().min(1).max(200).default("local_user"),
  instruction: z.string().trim().max(1000).optional()
});

export const generateOutlineSchema = z.object({
  confirm: z.literal(true),
  userNotes: z.string().trim().max(3000).optional()
});

export const generateDraftSchema = z.object({
  confirm: z.literal(true),
  outlineConfirmed: z.boolean().default(false),
  userNotes: z.string().trim().max(3000).optional()
});

export const regenerateSectionSchema = z.object({
  confirm: z.literal(true),
  sectionKey: z.string().trim().min(1).max(120),
  instruction: z.string().trim().max(1000).optional(),
  mode: z.enum(["replace_section", "save_new_version"]).default("save_new_version")
});

export const reviewArtifactSchema = z.object({
  confirm: z.literal(true),
  qualityOverride: z.boolean().default(false),
  reviewNote: z.string().trim().max(1000).optional()
});

export const exportArtifactSchema = z.object({
  confirm: z.literal(true),
  qualityOverride: z.boolean().default(false)
});

export const externalLinkSchema = z.object({
  confirm: z.literal(true),
  url: z.string().trim().url(),
  label: z.string().trim().max(240).optional()
});

export const markArtifactSentSchema = z.object({
  confirm: z.literal(true),
  channel: z.enum(["manual", "email", "linkedin", "whatsapp"]).default("manual"),
  sentAt: z.string().trim().optional(),
  note: z.string().trim().max(1000).optional()
});

export const archiveArtifactSchema = z.object({
  confirm: z.literal(true),
  note: z.string().trim().max(1000).optional()
});
