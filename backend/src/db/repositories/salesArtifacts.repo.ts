import { db } from "../../db";

export type SalesArtifactInput = {
  leadId?: number | null;
  companyId?: number | null;
  meetingId?: number | null;
  sourceEventId?: number | null;
  artifactType: string;
  title: string;
  status?: string;
  language?: string;
  tone?: string;
  templateStyle?: string;
  brandAssetId?: number | null;
  objective?: string;
  recommendedAngle?: string;
  outline?: unknown[];
  content?: Record<string, unknown>;
  markdownContent?: string;
  exportFormat?: string;
  externalUrl?: string;
  metadata?: Record<string, unknown>;
};

const select = `SELECT a.*, l.name AS lead_name, l.job_title AS lead_role,
  COALESCE(c.name, l.company) AS company_name, c.industry AS company_industry,
  b.logo_original_name AS brand_logo_name, b.primary_color AS brand_primary_color,
  b.template_style AS brand_template_style
  FROM sales_artifacts a
  LEFT JOIN leads l ON l.id=a.lead_id
  LEFT JOIN companies c ON c.id=a.company_id
  LEFT JOIN brand_assets b ON b.id=a.brand_asset_id`;

export const salesArtifactsRepo = {
  list() {
    return db.prepare(`${select} ORDER BY a.updated_at DESC, a.id DESC`).all().map(hydrate);
  },
  get(id: number) {
    const row = db.prepare(`${select} WHERE a.id=?`).get(id);
    return row ? hydrate(row) : null;
  },
  create(input: SalesArtifactInput) {
    const result = db.prepare(`INSERT INTO sales_artifacts (
      lead_id, company_id, meeting_id, source_event_id, artifact_type, title, status,
      language, tone, template_style, brand_asset_id, objective, recommended_angle,
      outline_json, content_json, markdown_content, export_format, external_url, metadata_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(input.leadId || null, input.companyId || null, input.meetingId || null, input.sourceEventId || null,
        input.artifactType, input.title, input.status || "requested", input.language || "English",
        input.tone || "executive", input.templateStyle || "minimal", input.brandAssetId || null,
        input.objective || "", input.recommendedAngle || "", JSON.stringify(input.outline || []),
        JSON.stringify(input.content || {}), input.markdownContent || "", input.exportFormat || "",
        input.externalUrl || "", JSON.stringify(input.metadata || {}));
    return this.get(Number(result.lastInsertRowid));
  },
  update(id: number, input: Partial<SalesArtifactInput>) {
    const current = this.get(id) as any;
    if (!current) throw new Error("Sales artifact not found.");
    const merged = { ...current, ...input };
    db.prepare(`UPDATE sales_artifacts SET lead_id=?, company_id=?, meeting_id=?, source_event_id=?,
      artifact_type=?, title=?, status=?, language=?, tone=?, template_style=?, brand_asset_id=?,
      objective=?, recommended_angle=?, outline_json=?, content_json=?, markdown_content=?,
      export_format=?, external_url=?, metadata_json=?, updated_at=CURRENT_TIMESTAMP WHERE id=?`)
      .run(merged.leadId || null, merged.companyId || null, merged.meetingId || null, merged.sourceEventId || null,
        merged.artifactType, merged.title, merged.status || "requested", merged.language || "English",
        merged.tone || "executive", merged.templateStyle || "minimal", merged.brandAssetId || null,
        merged.objective || "", merged.recommendedAngle || "", JSON.stringify(merged.outline || []),
        JSON.stringify(merged.content || {}), merged.markdownContent || "", merged.exportFormat || "",
        merged.externalUrl || "", JSON.stringify(merged.metadata || {}), id);
    return this.get(id);
  },
  createVersion(artifactId: number, content: Record<string, unknown>, markdown: string, note = "") {
    const row = db.prepare("SELECT COALESCE(MAX(version_number),0)+1 AS next FROM artifact_versions WHERE artifact_id=?").get(artifactId) as any;
    const version = Number(row?.next || 1);
    const result = db.prepare(`INSERT INTO artifact_versions
      (artifact_id, version_number, content_json, markdown_content, change_note)
      VALUES (?, ?, ?, ?, ?)`)
      .run(artifactId, version, JSON.stringify(content || {}), markdown || "", note);
    return this.getVersion(Number(result.lastInsertRowid));
  },
  getVersion(id: number) {
    const row = db.prepare(`SELECT id, artifact_id AS artifactId, version_number AS versionNumber,
      content_json AS contentJson, markdown_content AS markdownContent, change_note AS changeNote,
      created_at AS createdAt FROM artifact_versions WHERE id=?`).get(id) as any;
    return row ? { ...row, content: parseJson(row.contentJson, {}) } : null;
  },
  listVersions(artifactId: number) {
    return db.prepare(`SELECT id, artifact_id AS artifactId, version_number AS versionNumber,
      content_json AS contentJson, markdown_content AS markdownContent, change_note AS changeNote,
      created_at AS createdAt FROM artifact_versions WHERE artifact_id=? ORDER BY version_number DESC`)
      .all(artifactId).map((row: any) => ({ ...row, content: parseJson(row.contentJson, {}) }));
  },
  createExport(artifactId: number, exportType: string, metadata: Record<string, unknown>, externalUrl = "") {
    const result = db.prepare(`INSERT INTO artifact_exports (artifact_id, export_type, external_url, metadata_json)
      VALUES (?, ?, ?, ?)`).run(artifactId, exportType, externalUrl, JSON.stringify(metadata || {}));
    return this.getExport(Number(result.lastInsertRowid));
  },
  getExport(id: number) {
    const row = db.prepare(`SELECT id, artifact_id AS artifactId, export_type AS exportType,
      external_url AS externalUrl, metadata_json AS metadataJson, created_at AS createdAt
      FROM artifact_exports WHERE id=?`).get(id) as any;
    return row ? { ...row, metadata: parseJson(row.metadataJson, {}) } : null;
  },
  listExports(artifactId: number) {
    return db.prepare(`SELECT id, artifact_id AS artifactId, export_type AS exportType,
      external_url AS externalUrl, metadata_json AS metadataJson, created_at AS createdAt
      FROM artifact_exports WHERE artifact_id=? ORDER BY created_at DESC, id DESC`)
      .all(artifactId).map((row: any) => ({ ...row, metadata: parseJson(row.metadataJson, {}) }));
  }
};

function hydrate(row: any) {
  return { id: row.id, leadId: row.lead_id, companyId: row.company_id, meetingId: row.meeting_id,
    sourceEventId: row.source_event_id, artifactType: row.artifact_type, title: row.title,
    status: row.status, language: row.language, tone: row.tone, templateStyle: row.template_style,
    brandAssetId: row.brand_asset_id, objective: row.objective, recommendedAngle: row.recommended_angle,
    outline: parseJson(row.outline_json, []), content: parseJson(row.content_json, {}),
    markdownContent: row.markdown_content || "", exportFormat: row.export_format || "",
    externalUrl: row.external_url || "", metadata: parseJson(row.metadata_json, {}),
    createdAt: row.created_at, updatedAt: row.updated_at, leadName: row.lead_name || "",
    leadRole: row.lead_role || "", companyName: row.company_name || "", companyIndustry: row.company_industry || "",
    brandLogoName: row.brand_logo_name || "", brandPrimaryColor: row.brand_primary_color || "",
    brandTemplateStyle: row.brand_template_style || "" };
}

function parseJson(value: string, fallback: any) {
  try { return JSON.parse(value || ""); } catch { return fallback; }
}
