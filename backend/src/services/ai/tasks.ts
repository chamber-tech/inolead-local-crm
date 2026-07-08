import type { AiProviderName, AiTask } from "./providerTypes";

export const aiTasks: AiTask[] = [
  "lead_discovery",
  "content_quality_review",
  "message_draft",
  "improve_message",
  "reply_analyzer",
  "next_best_action",
  "b3_synthesis",
  "b3_critique",
  "proposal_draft",
  "proposal_review",
  "meeting_prep",
  "long_form_review",
  "generic_completion"
];

const defaultPolicy: Record<AiTask, AiProviderName[]> = {
  lead_discovery: ["google"],
  content_quality_review: ["azure", "google"],
  message_draft: ["azure", "google"],
  improve_message: ["azure", "google"],
  reply_analyzer: ["azure", "google"],
  next_best_action: ["google"],
  b3_synthesis: ["azure", "google"],
  b3_critique: ["aws", "azure", "google"],
  proposal_draft: ["azure", "google"],
  proposal_review: ["aws", "azure", "google"],
  meeting_prep: ["google"],
  long_form_review: ["aws", "google"],
  generic_completion: ["google"]
};

export function preferredProvidersForTask(task: AiTask) {
  return defaultPolicy[task] || defaultPolicy.generic_completion;
}
