export type AiProviderName = "google" | "azure" | "aws";

export type AiProviderMode = "google_only" | "azure_first" | "aws_first" | "multi_provider";

export type AiTask =
  | "lead_discovery"
  | "pdf_research"
  | "company_grounding"
  | "content_quality_review"
  | "message_draft"
  | "improve_message"
  | "follow_up_message"
  | "suggested_reply"
  | "reply_analyzer"
  | "classification_tagging"
  | "next_best_action"
  | "b3_synthesis"
  | "company_inofit"
  | "lead_entry_inofit"
  | "b3_critique"
  | "proposal_draft"
  | "proposal_outline"
  | "proposal_review"
  | "meeting_prep"
  | "long_form_review"
  | "generic_completion";

export type AiGenerateInput = {
  task: AiTask;
  prompt: string;
  system?: string;
  responseMimeType?: "application/json" | "text/plain";
  useSearch?: boolean;
  temperature?: number;
  maxTokens?: number;
  traceId?: string;
};

export type AiGenerateOutput = {
  text: string;
  provider: AiProviderName;
  modelLabel: string;
  warnings?: string[];
  usage?: Record<string, unknown>;
};

export type AiProviderAvailability = {
  provider: AiProviderName;
  available: boolean;
  mode: string;
  missing: string[];
  modelLabels: string[];
  supports: {
    text: boolean;
    structured: boolean;
    search: boolean;
  };
};

export interface AiProvider {
  name: AiProviderName;
  describeAvailability(): AiProviderAvailability;
  generateText(input: AiGenerateInput): Promise<AiGenerateOutput>;
  generateStructured?(input: AiGenerateInput): Promise<AiGenerateOutput>;
}
