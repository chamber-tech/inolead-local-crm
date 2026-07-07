export type ContentQualityStatus = "passed" | "warning" | "blocked" | "not_checked";
export type ContentQualityCheckedBy = "deterministic" | "ai" | "mixed";

export type ContentQualityResult = {
  id: number;
  contentType: string;
  entityType: string;
  entityId: number;
  relatedContentId?: number;
  contentHash: string;
  status: ContentQualityStatus;
  score?: number | null;
  issues: string[];
  warnings: string[];
  suggestions: string[];
  blockedReasons: string[];
  confidence?: string;
  checkedBy: ContentQualityCheckedBy;
  checkedAt: string;
  metadata?: Record<string, unknown>;
};

export type ContentQualityContentType = "p3_profile" | "b3_profile" | "lead_inofit" | "company_inofit" |
  "outreach_message" | "suggested_reply" | "follow_up_message" | "captured_reply_summary" |
  "meeting_brief" | "meeting_summary" | "proposal" | "presentation_deck" | "sales_artifact" | "generic_note";
