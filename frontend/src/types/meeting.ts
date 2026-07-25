import type { ContentQualityResult } from "./contentQuality";
import type { CommunicationEvent, EngagementLifecycle, EngagementLifecycleState } from "./conversation";

export type MeetingQueueKey = "replied_needs_meeting" | "meeting_opportunity" | "meeting_proposed" |
  "meeting_scheduled" | "prep_needed" | "brief_ready" | "meeting_today" | "summary_needed" |
  "transcript_available" | "post_meeting_follow_up" | "handoff" | "completed";

export type MeetingWorkspaceItem = {
  key:string;kind:"meeting"|"opportunity";id:number;leadId:number;companyId?:number|null;sourceEventId?:number|null;
  title:string;objective:string;leadName:string;role:string;companyName:string;contactCategory:string;
  priorityLevel:string;priorityScore:number;operationalState:MeetingQueueKey;status:string;startsAt:string;
  durationMinutes?:number;timezone:string;meetingType:string;location?:string;meetLink:string;
  reason:string;nextAction:string;briefId?:number|null;briefReviewed?:boolean;transcriptCount?:number;
  summaryCount?:number;savedSummaryCount?:number;followUpDraftCount?:number;followUpSentCount?:number;handoffCount?:number;
  lifecycleState?:EngagementLifecycleState;engagementLifecycle?:EngagementLifecycle;
};

export type MeetingWorkspace = {
  items:MeetingWorkspaceItem[];
  queues:Array<{key:MeetingQueueKey;count:number;reason:string}>;
  google:{connected:boolean;calendarAvailable:boolean;meetAvailable:boolean};
};

export type MeetingBrief = {id:string;title:string;summary:string;payload:Record<string,unknown>;generated_at:string;status:string};
export type MeetingSummary = {id:number;result:string;summary:string;needs:string[];painPoints:string[];objections:string[];
  questionsAsked:string[];answersGiven:string[];promisedActions:string[];documentsRequested:string[];buyingSignals:string[];
  proposalRequested:boolean;presentationRequested:boolean;nextFollowUpDate:string;opportunityStage:string;notes:string;
  nextRecommendedAction:string;status:"draft"|"saved";createdAt:string};
export type MeetingTranscript = {id:number;source:string;status:string;importedAt:string;transcriptText:string;
  selectedExcerpts:string[];rawStorageConfirmed:boolean};

export type MeetingDetail = {
  item:MeetingWorkspaceItem;meeting?:MeetingWorkspaceItem&Record<string,any>;brief?:MeetingBrief|null;
  briefState?:"missing"|"stale"|"ready"|"reviewed"|"blocked";summaries?:MeetingSummary[];transcripts?:MeetingTranscript[];
  reviews?:Array<Record<string,any>>;quality?:ContentQualityResult[];context:{lead:any;company?:any;companyInofit?:any;
    leadInofit?:any;leadBrief?:any;companyBrief?:any;latestOutreach?:CommunicationEvent|null;latestReply?:CommunicationEvent|null};
  sourceEvent?:CommunicationEvent|null;timeline:CommunicationEvent[];previousMeetings?:MeetingWorkspaceItem[];
};

export type ScheduleMeetingInput = {
  leadId:number;companyId?:number|null;sourceCommunicationEventId?:number|null;title:string;objective:string;
  startsAt:string;durationMinutes:number;timezone:string;meetingType:"online"|"offline"|"phone"|"other";
  location?:string;attendees:Array<{name?:string;email?:string}>;description?:string;internalNotes?:string;
};
