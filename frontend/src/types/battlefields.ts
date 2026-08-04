export type BattleFieldLifecycleStage =
  | "Preparing" | "Ready for Outreach" | "Outreach Drafted" | "Sent" | "Awaiting Reply"
  | "Reply Received" | "Meeting Proposed" | "Meeting Scheduled" | "Meeting Held" | "Follow-up"
  | "Proposal Drafted" | "Proposal Sent" | "Negotiation" | "Won" | "Lost" | "Nurture";

export type MappingStatus = "open" | "resolved" | "ignored" | "deferred";
export type BattleFieldCapability = "reads" | "stage_commands" | "mapping_resolution" | "compatibility_adapters" | "external_executors";

export type LocalBattleFieldActor = {
  type: "local_user";
  id: string;
  label: string;
  sourceSurface: "battlefields_operator";
  commandSource: "mapping_review";
  correlationId: string;
};

export type OperatorSummary = {
  battlefields: { total: number; pinned: number; reviewRequired: number };
  mappingIssues: { open: number; deferred: number; ignored: number; resolved: number; stageReview: number };
  actionRequests: { proposed: number; edited: number; confirmed: number; failed: number; unresolved: number };
  disabledCapabilities: BattleFieldCapability[];
};

export type BattleFieldListItem = {
  id: number;
  leadId: number;
  leadLabel: string;
  companyId: number;
  companyLabel: string;
  opportunityId: number;
  opportunityLabel: string;
  lifecycleStage: BattleFieldLifecycleStage;
  language: string;
  pinned: boolean;
  reviewRequired: boolean;
  lastActivityAt: string;
  openMappingIssueCount: number;
  unresolvedActionRequestCount: number;
  createdAt: string;
  updatedAt: string;
};

export type MappingCandidate = {
  battlefieldId: number | null;
  leadId: number;
  leadLabel: string;
  companyId: number;
  companyLabel: string;
  opportunityId: number;
  opportunityLabel: string;
  valid: boolean;
  invalidReason?: string;
};

export type RelatedOperatorLink = { kind: "lead" | "company" | "conversation" | "meeting" | "artifact" | "battlefield"; id: number; label: string; available: boolean };

export type MappingIssuePresentation = {
  id: number;
  entityType: string;
  entityId: number;
  entityLabel: string;
  reasonCode: string;
  reasonLabel: string;
  sourceContext: string;
  status: MappingStatus;
  candidateCount: number;
  candidates: MappingCandidate[];
  currentAssignment?: { battlefieldId: number; label: string };
  createdAt: string;
  updatedAt: string;
  expectedStatus: MappingStatus;
  expectedUpdatedAt: string;
  candidateSetHash: string;
  canResolve: boolean;
  stale: boolean;
  conflictReason?: string;
  relatedLinks: RelatedOperatorLink[];
};

export type ActorPresentation = { id: string; label: string; source: string };
export type AttemptPresentation = {
  attemptNumber: number;
  commandType: string;
  status: string;
  actor: ActorPresentation;
  startedAt: string;
  completedAt: string | null;
  resultCode: string;
  failureCode: string;
  failureMessage: string;
  retryPossible: boolean;
};

export type ActionRequestPresentation = {
  id: number;
  battlefieldId: number;
  battlefieldLabel: string;
  requestType: string;
  category: string;
  target: string;
  confirmationLevel: string;
  status: string;
  payloadSummary: string;
  reason: string;
  actor: ActorPresentation;
  createdAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  failureCode: string;
  failureMessage: string;
  expiresAt: string | null;
  canRetry: boolean;
  attempts: AttemptPresentation[];
};

export type ActivationPresentation = {
  capability: BattleFieldCapability;
  label: string;
  explanation: string;
  enabled: boolean;
  version: number;
  editable: boolean;
  availability: "required" | "local_controlled" | "hard_disabled";
  updatedAt: string;
  actor: ActorPresentation;
  reason: string;
};

export type CommandAuditPresentation = {
  id: number;
  commandType: string;
  target: string;
  status: string;
  resultCode: string;
  summary: string;
  actor: ActorPresentation;
  createdAt: string;
};

export type TimelinePresentation = {
  id: number;
  type: string;
  channel: string;
  direction: string;
  status: string;
  subject: string;
  body: string;
  summary: string;
  source: string;
  createdAt: string;
  sentAt: string;
};

export type BattleFieldDetail = {
  battlefield: BattleFieldListItem & {
    leadName?: string;
    companyName?: string;
    opportunityTitle?: string;
    initialStageSeedReason: string;
    initialStageSeedSource: string;
    meetingReadiness: string;
    postMeetingReadiness: string;
  };
  lead: Record<string, string | number | null> | null;
  company: Record<string, string | number | null> | null;
  opportunity: Record<string, string | number | null> | null;
  stageSuggestion: { suggestedStage: BattleFieldLifecycleStage; reason: string; requiresConfirmation: true } | null;
  timeline: TimelinePresentation[];
  mappingIssues: MappingIssuePresentation[];
  actionRequests: ActionRequestPresentation[];
  relatedBattlefields: BattleFieldListItem[];
};

export type Paged<T> = { items: T[]; page: { total: number; limit: number; offset: number; hasMore: boolean } };

export type OperatorConflict = {
  kind: "invalid" | "missing" | "stale" | "disabled" | "business" | "network";
  title: string;
  message: string;
  reloadAvailable: boolean;
  focusActivation?: boolean;
};
