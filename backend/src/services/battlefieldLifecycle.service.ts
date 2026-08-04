import { deriveEngagementLifecycle, type ConversationLifecycleState } from "./engagementLifecycle.service";

export const battlefieldLifecycleStages = [
  "Preparing",
  "Ready for Outreach",
  "Outreach Drafted",
  "Sent",
  "Awaiting Reply",
  "Reply Received",
  "Meeting Proposed",
  "Meeting Scheduled",
  "Meeting Held",
  "Follow-up",
  "Proposal Drafted",
  "Proposal Sent",
  "Negotiation",
  "Won",
  "Lost",
  "Nurture"
] as const;

export type BattleFieldLifecycleStage = typeof battlefieldLifecycleStages[number];

export type InitialStageSeed = {
  stage: BattleFieldLifecycleStage;
  source: "migration_derived";
  reason: string;
  evidenceEventIds: number[];
  requiresReview: boolean;
};

export type StageSuggestion = {
  battlefieldId: number;
  currentStage: BattleFieldLifecycleStage;
  suggestedStage: BattleFieldLifecycleStage;
  reason: string;
  evidenceEventIds: number[];
  source: "engagement_lifecycle";
  requiresConfirmation: true;
};

type LifecycleInput = Parameters<typeof deriveEngagementLifecycle>;

export function isBattleFieldLifecycleStage(value: unknown): value is BattleFieldLifecycleStage {
  return (battlefieldLifecycleStages as readonly unknown[]).includes(value);
}

export function deriveInitialStageSeed(
  lead: LifecycleInput[0],
  events: LifecycleInput[1],
  now?: Date
): InitialStageSeed {
  const lifecycle = deriveEngagementLifecycle(lead, events, now);
  const mapping = seedForConversationState(lifecycle.state);
  return {
    ...mapping,
    source: "migration_derived",
    reason: `${mapping.reason} Derived from ${lifecycle.state}.`,
    evidenceEventIds: lifecycle.basisEventId ? [lifecycle.basisEventId] : []
  };
}

export function deriveStageSuggestion(
  battlefieldId: number,
  currentStage: BattleFieldLifecycleStage,
  lead: LifecycleInput[0],
  events: LifecycleInput[1],
  now?: Date
): StageSuggestion | null {
  const lifecycle = deriveEngagementLifecycle(lead, events, now);
  const mapping = seedForConversationState(lifecycle.state);
  if (mapping.requiresReview || mapping.stage === currentStage) return null;
  return {
    battlefieldId,
    currentStage,
    suggestedStage: mapping.stage,
    reason: `${mapping.reason} Current communication evidence derives ${lifecycle.state}.`,
    evidenceEventIds: lifecycle.basisEventId ? [lifecycle.basisEventId] : [],
    source: "engagement_lifecycle",
    requiresConfirmation: true
  };
}

function seedForConversationState(state: ConversationLifecycleState): Omit<InitialStageSeed, "source" | "evidenceEventIds"> {
  switch (state) {
    case "draft_not_sent":
      return { stage: "Outreach Drafted", reason: "A current unsent draft exists.", requiresReview: false };
    case "sent_waiting_reply":
      return { stage: "Awaiting Reply", reason: "The latest meaningful activity is sent outreach without a later reply.", requiresReview: false };
    case "follow_up_due":
      return { stage: "Follow-up", reason: "Sent outreach has reached its deterministic follow-up due state.", requiresReview: false };
    case "needs_response":
      return { stage: "Reply Received", reason: "A reply exists after the latest outbound activity.", requiresReview: false };
    case "meeting_opportunity":
      return { stage: "Meeting Proposed", reason: "Meeting evidence exists, but its exact meeting lifecycle meaning requires review.", requiresReview: true };
    case "proposal_handoff":
      return { stage: "Follow-up", reason: "A proposal handoff exists but does not prove that a proposal was drafted.", requiresReview: true };
    case "needs_first_message":
    default:
      return { stage: "Preparing", reason: "No conclusive outreach lifecycle evidence exists.", requiresReview: true };
  }
}
