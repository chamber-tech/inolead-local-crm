export type TodayDestination =
  | { kind: "battlefield"; battlefieldId: number; focus?: { kind: "event" | "meeting" | "artifact" | "action_request"; id: number } }
  | { kind: "review_center"; reviewKind: "mapping" | "audit"; reviewId: number };

export type TodayItem = {
  id: string;
  category: "reply" | "follow_up" | "meeting_prep" | "artifact_review" | "content_blocked" | "failed_action" | "mapping_review" | "data_quality" | "upcoming_commitment";
  title: string;
  subject: string;
  reason: string;
  nextAction: string;
  urgency: "critical" | "overdue" | "today" | "review" | "upcoming";
  dueAt: string | null;
  occurredAt: string | null;
  source: { kind: string; id: number; label: string };
  battlefield: { id: number; lead: string; company: string; opportunity: string; lifecycleStage: string } | null;
  destination: TodayDestination;
};

export type TodayPresentation = {
  generatedAt: string;
  mode: "deterministic_read_only";
  sections: { needsAttention: TodayItem[]; upcoming: TodayItem[]; review: TodayItem[] };
  counts: { needsAttention: number; upcoming: number; review: number; total: number };
  availability: Record<string, "available" | "unavailable">;
  warnings: string[];
  policy: { followUpAfterDays: 3; upcomingWindowDays: 14; stalledBattlefields: "deferred" };
};
