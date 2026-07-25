import { reviewContentQuality } from "./ai/aiClient";
import type { ContentQualityInput, ContentQualityResult } from "./contentQualityDeterministic.service";
import type { ContentQualityRecordInput, QualityStatus } from "../db/repositories/contentQualityChecks.repo";

export async function runAiContentQualityReview(input: ContentQualityInput, deterministic: ContentQualityResult): Promise<ContentQualityRecordInput> {
  const ai = await reviewContentQuality(input, deterministic) as any;
  const unsupported = stringArray(ai.unsupportedClaims);
  const aiIssues = [...stringArray(ai.topIssues), ...unsupported.map((item) => `Unsupported claim: ${item}`)];
  const recommended = String(ai.recommendedAction || "revise").toLowerCase();
  const aiBlocked = recommended === "block" || String(ai.riskLevel || "").toLowerCase() === "blocked";
  const reviewFirstOutreach = ["outreach_message", "suggested_reply", "follow_up_message"].includes(input.contentType);
  const hardAiBlock = aiBlocked && !reviewFirstOutreach;
  const status: QualityStatus = deterministic.status === "blocked" || hardAiBlock ? "blocked"
    : deterministic.status === "warning" || aiIssues.length || recommended !== "approve" ? "warning" : "passed";
  const aiScore = clampScore(ai.score);
  return {
    contentType: input.contentType, entityType: input.entityType, entityId: input.entityId,
    relatedContentId: input.relatedContentId, contentHash: deterministic.contentHash,
    status, score: Math.round((deterministic.score + aiScore) / 2),
    issues: [...deterministic.issues, ...aiIssues], warnings: [...deterministic.warnings,
      ...(aiBlocked && reviewFirstOutreach ? ["AI review recommends revision; this outreach remains available for explicit human override."] : [])],
    suggestions: [...deterministic.suggestions, ...stringArray(ai.suggestedImprovements)],
    blockedReasons: [...deterministic.blockedReasons, ...(hardAiBlock ? ["AI review recommends blocking this content for human revision."] : [])],
    confidence: String(ai.confidence || "medium"), checkedBy: "mixed",
    metadata: { riskLevel: String(ai.riskLevel || ""), toneAssessment: String(ai.toneAssessment || ""),
      personalizationAssessment: String(ai.personalizationAssessment || ""), recommendedAction: recommended,
      ruleVersion: "quality-gate-v3-review-first-outreach", hardSafetyBlock: deterministic.status === "blocked" || hardAiBlock,
      overrideable: deterministic.status !== "blocked" && !hardAiBlock && status === "warning" }
  };
}

function stringArray(value: unknown) { return Array.isArray(value) ? value.map(String).filter(Boolean) : []; }
function clampScore(value: unknown) { const score = Number(value); return Number.isFinite(score) ? Math.max(0, Math.min(100, score)) : 70; }
