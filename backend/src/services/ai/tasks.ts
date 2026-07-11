import type { AiProviderName, AiTask } from "./providerTypes";

export const aiTasks: AiTask[] = [
  "lead_discovery",
  "pdf_research",
  "company_grounding",
  "content_quality_review",
  "message_draft",
  "improve_message",
  "follow_up_message",
  "suggested_reply",
  "reply_analyzer",
  "classification_tagging",
  "next_best_action",
  "b3_synthesis",
  "company_inofit",
  "lead_entry_inofit",
  "b3_critique",
  "proposal_draft",
  "proposal_outline",
  "proposal_review",
  "meeting_prep",
  "long_form_review",
  "generic_completion"
];

const defaultPolicy: Record<AiTask, AiProviderName[]> = {
  lead_discovery: ["google"],
  pdf_research: ["google"],
  company_grounding: ["google"],
  content_quality_review: ["azure", "google"],
  message_draft: ["azure", "google"],
  improve_message: ["azure", "google"],
  follow_up_message: ["azure", "google"],
  suggested_reply: ["azure", "google"],
  reply_analyzer: ["azure", "google"],
  classification_tagging: ["azure", "google"],
  next_best_action: ["azure", "google"],
  b3_synthesis: ["azure", "google"],
  company_inofit: ["azure", "google"],
  lead_entry_inofit: ["azure", "google"],
  b3_critique: ["azure", "google"],
  proposal_draft: ["azure", "google"],
  proposal_outline: ["azure", "google"],
  proposal_review: ["azure", "google"],
  meeting_prep: ["azure", "google"],
  long_form_review: ["azure", "google"],
  generic_completion: ["azure", "google"]
};

export function preferredProvidersForTask(task: AiTask) {
  return defaultPolicy[task] || defaultPolicy.generic_completion;
}
