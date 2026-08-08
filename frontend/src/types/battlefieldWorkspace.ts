import type { BattleFieldLifecycleStage } from "./battlefields";

export type WorkspaceTimelineCategory = "all" | "messages" | "outreach" | "reply" | "follow_up" | "meeting" | "artifact" | "stage" | "system" | "mapping_system";
export type ContentQualityStatus = "passed" | "warning" | "blocked" | "not_checked";
export type EntityLinkPresentation = { id: number; label: string; available: boolean; email?: string; phone?: string; linkedinUrl?: string };
export type WorkspacePage = { total: number; limit: number; offset: number; hasMore: boolean };

export type WorkspaceTimelineItem = {
  id: number;
  eventType: string;
  category: Exclude<WorkspaceTimelineCategory, "all" | "mapping_system"> | "mapping" | "system";
  title: string;
  summary: string;
  content: string;
  channel: string;
  state: string;
  direction: string;
  actorLabel: string;
  occurredAt: string;
  provenance: string;
  qualityStatus: ContentQualityStatus;
  relatedMeeting?: { id: number; title: string; status: string };
  relatedArtifact?: { id: number; title: string; artifactType: string; qualityStatus: ContentQualityStatus };
  actionRequest?: { id: number; status: string; type: string; target: string; latestAttemptStatus: string };
  canInspect: boolean;
};

export type BattleFieldWorkspacePresentation = {
  battlefield: {
    id: number;
    lead: EntityLinkPresentation;
    company: EntityLinkPresentation;
    opportunity: EntityLinkPresentation;
    lifecycleStage: BattleFieldLifecycleStage;
    stageSuggestion?: { suggestedStage: BattleFieldLifecycleStage; reasonLabel: string; evidenceEventIds: number[]; reviewOnly: true };
    language: string;
    pinned: boolean;
    reviewRequired: boolean;
    createdAt: string;
    updatedAt: string;
    lastActivityAt: string | null;
  };
  health: { openMappingIssues: number; deferredMappingIssues: number; unresolvedActionRequests: number;
    failedActionRequests: number; controlledWritesAvailable: boolean };
  timeline: { items: WorkspaceTimelineItem[]; page: WorkspacePage; category: WorkspaceTimelineCategory };
  meetings: Array<{ id: number; title: string; status: string; startsAt: string; heldAt: string | null;
    sourceEventId: number | null; briefStatus: string; summaryStatus: string }>;
  artifacts: Array<{ id: number; title: string; artifactType: string; status: string; currentVersion: number | null;
    qualityStatus: ContentQualityStatus; updatedAt: string; sourceEventId: number | null }>;
  relatedBattlefields: BattleFieldHistoryItem[];
  mappingIssues: Array<{ id: number; entityLabel: string; reasonLabel: string; status: string; candidateCount: number }>;
  actionRequests: Array<{ id: number; requestType: string; status: string; target: string; actorLabel: string;
    createdAt: string; failureMessage: string; latestAttemptStatus: string }>;
  capabilities: Array<{ capability: string; label: string; enabled: boolean; availability: string }>;
  workItems: Array<{ kind: string; severity: number; label: string; detail: string; sourceId: number }>;
  availability: Record<string, string>;
  loadedAt: string;
};

export type BattleFieldHistoryItem = {
  battlefieldId: number;
  leadId: number;
  leadLabel: string;
  companyId: number;
  companyLabel: string;
  opportunityId: number;
  opportunityLabel: string;
  lifecycleStage: string;
  pinned: boolean;
  lastActivityAt: string | null;
  needsAction: boolean;
  needsActionReason?: string;
};

export type BattleFieldHistoryPresentation = {
  items: BattleFieldHistoryItem[];
  page: WorkspacePage;
  reviewQueueCount: number;
};
