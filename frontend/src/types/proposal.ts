import type { CommunicationEvent, EngagementLifecycle, EngagementLifecycleState } from "./conversation";
import type { ContentQualityResult } from "./contentQuality";

export type ArtifactQueueKey = "proposal_opportunity" | "presentation_needed" | "scope_needed" |
  "draft_needed" | "draft_ready" | "brand_assets_missing" | "export_ready" |
  "exported_shared" | "follow_up_needed" | "archived";

export type SalesArtifactKind = "artifact" | "candidate";

export type BrandAsset = {
  id: number;
  scopeType: "global" | "company" | "artifact";
  scopeId?: number | null;
  logoOriginalName?: string;
  primaryColor?: string;
  secondaryColor?: string;
  accentColor?: string;
  backgroundPreference?: string;
  fontPreference?: string;
  tone?: string;
  templateStyle?: string;
  footerText?: string;
  metadata?: Record<string, unknown>;
};

export type ArtifactQueue = {
  key: ArtifactQueueKey;
  count: number;
  reason: string;
};

export type SalesArtifactItem = {
  kind: SalesArtifactKind;
  id: number;
  key: string;
  queue: ArtifactQueueKey;
  leadId?: number | null;
  companyId?: number | null;
  meetingId?: number | null;
  sourceEventId?: number | null;
  artifactType: string;
  title: string;
  status: string;
  language?: string;
  tone?: string;
  templateStyle?: string;
  brandAssetId?: number | null;
  objective?: string;
  recommendedAngle?: string;
  outline?: Array<Record<string, unknown>>;
  content?: Record<string, unknown>;
  markdownContent?: string;
  exportFormat?: string;
  externalUrl?: string;
  metadata?: Record<string, unknown>;
  leadName?: string;
  leadRole?: string;
  companyName?: string;
  companyIndustry?: string;
  priorityLevel?: string;
  priorityScore?: number;
  brandLogoName?: string;
  brandPrimaryColor?: string;
  brandTemplateStyle?: string;
  brandMissing?: boolean;
  nextAction?: string;
  sourceLabel?: string;
  lifecycleState?: EngagementLifecycleState | "";
  engagementLifecycle?: EngagementLifecycle | null;
  relationshipType?: "CUSTOMER" | "SALES_PARTNER" | "INVESTOR" | "STRATEGIC_ADVISOR" | "";
  relationshipConfidence?: string;
  relationshipEvidence?: string;
  qualityStatus?: "not_checked" | "passed" | "warning" | "blocked";
  qualityScore?: number | null;
  createdAt?: string;
  updatedAt?: string;
};

export type SalesArtifactContext = {
  lead?: Record<string, unknown> | null;
  company?: Record<string, unknown> | null;
  meeting?: Record<string, unknown> | null;
  sourceEvent?: CommunicationEvent | null;
  latestSummary?: Record<string, unknown> | null;
  companyInofit?: Record<string, unknown> | null;
  leadInofit?: Record<string, unknown> | null;
  timeline: CommunicationEvent[];
  evidence: Array<Record<string, unknown>>;
};

export type SalesArtifactDetail = {
  item: SalesArtifactItem;
  context: SalesArtifactContext;
  versions: Array<Record<string, unknown>>;
  exports: Array<Record<string, unknown>>;
  quality: ContentQualityResult[];
};

export type ProposalWorkspace = {
  items: SalesArtifactItem[];
  queues: ArtifactQueue[];
  brandAssets: BrandAsset[];
  google: { docsAvailable: boolean; slidesAvailable: boolean; reason: string };
};
