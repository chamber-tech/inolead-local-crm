import type Database from "better-sqlite3";

export type SaveArtifactVersionInput = {
  content: Record<string, unknown>;
  markdownContent: string;
  contentFormat: "plain_text" | "structured_blocks" | "rich_text" | "markdown_legacy";
  parentVersionId?: number | null;
  triggerReason: string;
  userInstruction?: string;
  modelUsed?: string;
  createdBy?: string;
  confidence?: Record<string, unknown>;
  latestQualityCheckId?: number | null;
  changeNote?: string;
};

export class DigitalTransformationProposalCompatibilityError extends Error {
  readonly status = 409;
  readonly code = "GOVERNED_TRANSFORMATION_PROPOSAL_REQUIRES_EXPLICIT_ADOPTION";
  constructor() {
    super("A governed Transformation Proposal is active. Create the next reviewed Transformation Proposal Version through the explicit adoption workflow.");
    this.name = "DigitalTransformationProposalCompatibilityError";
  }
}

export function createArtifactVersioningStore(database: Database.Database) {
  function assertGenericVersioningAllowed(artifactId: number) {
    const provenanceTable = database.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='artifact_version_transformation_provenance'").get();
    if (!provenanceTable) return;
    const governedHistory = database.prepare(`SELECT 1
      FROM artifact_version_transformation_provenance p
      LEFT JOIN artifact_versions v ON v.id=p.artifact_version_id
      WHERE p.artifact_id=? OR v.artifact_id=? LIMIT 1`).get(artifactId, artifactId);
    if (!governedHistory) return;
    const current = database.prepare(`SELECT a.current_version_id currentVersionId,
      v.artifact_id versionArtifactId,p.artifact_id provenanceArtifactId
      FROM sales_artifacts a
      LEFT JOIN artifact_versions v ON v.id=a.current_version_id
      LEFT JOIN artifact_version_transformation_provenance p ON p.artifact_version_id=a.current_version_id
      WHERE a.id=?`).get(artifactId) as {
        currentVersionId: number | null;
        versionArtifactId: number | null;
        provenanceArtifactId: number | null;
      } | undefined;
    if (!current || current.currentVersionId === null || Number(current.versionArtifactId) !== artifactId ||
        Number(current.provenanceArtifactId) !== artifactId) {
      throw new DigitalTransformationProposalCompatibilityError();
    }
    throw new DigitalTransformationProposalCompatibilityError();
  }

  function getVersion(id: number) {
    const row = database.prepare(`SELECT id, artifact_id AS artifactId, version_number AS versionNumber,
      content_json AS contentJson, markdown_content AS markdownContent, change_note AS changeNote,
      parent_version_id AS parentVersionId, trigger_reason AS triggerReason,
      user_instruction AS userInstruction, model_used AS modelUsed, created_by AS createdBy,
      content_format AS contentFormat, confidence_json AS confidenceJson,
      latest_quality_check_id AS latestQualityCheckId, created_at AS createdAt
      FROM artifact_versions WHERE id=?`).get(id) as any;
    return row ? { ...row, content: parseObject(row.contentJson), confidence: parseObject(row.confidenceJson) } : null;
  }

  function save(artifactId: number, input: SaveArtifactVersionInput) {
    const artifact = database.prepare("SELECT id, current_version_id AS currentVersionId FROM sales_artifacts WHERE id=?")
      .get(artifactId) as { id: number; currentVersionId: number | null } | undefined;
    if (!artifact) throw new Error("Sales artifact not found.");
    assertGenericVersioningAllowed(artifactId);
    const transaction = database.transaction(() => {
      assertGenericVersioningAllowed(artifactId);
      const next = database.prepare("SELECT COALESCE(MAX(version_number),0)+1 AS value FROM artifact_versions WHERE artifact_id=?")
        .get(artifactId) as { value: number };
      const parentVersionId = input.parentVersionId === undefined ? artifact.currentVersionId : input.parentVersionId;
      const inserted = database.prepare(`INSERT INTO artifact_versions (
        artifact_id, version_number, content_json, markdown_content, change_note,
        parent_version_id, trigger_reason, user_instruction, model_used, created_by,
        content_format, confidence_json, latest_quality_check_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(artifactId, Number(next.value || 1), JSON.stringify(input.content || {}), input.markdownContent || "",
          input.changeNote || "", parentVersionId || null, input.triggerReason, input.userInstruction || "",
          input.modelUsed || "", input.createdBy || "local_user", input.contentFormat,
          JSON.stringify(input.confidence || {}), input.latestQualityCheckId || null);
      const versionId = Number(inserted.lastInsertRowid);
      database.prepare(`UPDATE sales_artifacts SET content_json=?, markdown_content=?, current_version_id=?,
        content_format=?, latest_quality_check_id=NULL, quality_status_cache='not_checked',
        updated_at=CURRENT_TIMESTAMP WHERE id=?`)
        .run(JSON.stringify(input.content || {}), input.markdownContent || "", versionId, input.contentFormat, artifactId);
      return versionId;
    });
    const versionId = transaction();
    return getVersion(versionId);
  }

  function rollback(artifactId: number, sourceVersionId: number, input: { createdBy?: string; instruction?: string } = {}) {
    const source = getVersion(sourceVersionId);
    if (!source || source.artifactId !== artifactId) throw new Error("Artifact Version not found.");
    return save(artifactId, {
      content: source.content,
      markdownContent: source.markdownContent,
      contentFormat: source.contentFormat || "markdown_legacy",
      parentVersionId: source.id,
      triggerReason: "rollback",
      userInstruction: input.instruction || `Rollback from version ${source.versionNumber}`,
      createdBy: input.createdBy || "local_user",
      changeNote: `New version created from historical version ${source.versionNumber}`
    });
  }

  return { getVersion, save, rollback, assertGenericVersioningAllowed };
}

function parseObject(value: unknown): Record<string, unknown> {
  try {
    const parsed = JSON.parse(String(value || "{}"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
  } catch { return {}; }
}
