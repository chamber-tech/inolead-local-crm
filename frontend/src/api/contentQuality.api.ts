import { api } from "./client";
import type { ContentQualityContentType, ContentQualityResult } from "../types/contentQuality";

type QualityRequest = {
  contentType: ContentQualityContentType;
  entityType: "lead" | "company" | "meeting" | "artifact" | "communication_event" | "system";
  entityId: number;
  relatedContentId?: number;
  content?: string;
  channel?: string;
  sourceFacts?: Record<string, unknown>;
  controls?: Record<string, unknown>;
};

export const contentQualityApi = {
  issues: () => api<ContentQualityResult[]>("/content-quality/issues"),
  check: (input: QualityRequest) => api<ContentQualityResult>("/content-quality/check", { method: "POST", body: input }),
  aiReview: (input: QualityRequest) => api<ContentQualityResult>("/content-quality/ai-review", { method: "POST", body: { ...input, confirm: true } }),
  forEntity: (entityType: string, entityId: number) => api<ContentQualityResult[]>(`/content-quality/entity/${encodeURIComponent(entityType)}/${entityId}`),
  get: (id: number) => api<ContentQualityResult>(`/content-quality/${id}`)
};
