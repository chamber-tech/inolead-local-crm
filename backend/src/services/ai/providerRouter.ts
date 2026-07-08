import { config } from "../../config";
import { preferredProvidersForTask } from "./tasks";
import type { AiGenerateInput, AiGenerateOutput, AiProvider, AiProviderMode, AiProviderName } from "./providerTypes";
import { AwsBedrockProvider } from "./providers/awsBedrockProvider";
import { AzureOpenAIProvider } from "./providers/azureOpenAIProvider";
import { GoogleAiProvider } from "./providers/googleProvider";

const providers: Record<AiProviderName, AiProvider> = {
  google: new GoogleAiProvider(),
  azure: new AzureOpenAIProvider(),
  aws: new AwsBedrockProvider()
};

export function describeAiProviders() {
  const mode = providerMode();
  const availability = Object.values(providers).map((provider) => provider.describeAvailability());
  const taskPolicy = Object.fromEntries([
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
  ].map((task) => [task, routedCandidates(task as any, mode)]));
  return { mode, providers: availability, taskPolicy };
}

export async function runAiTask(input: AiGenerateInput, options: { provider?: AiProviderName } = {}): Promise<AiGenerateOutput> {
  const candidates = options.provider ? [options.provider] : routedCandidates(input.task, providerMode());
  const unavailable: string[] = [];
  for (const name of candidates) {
    const provider = providers[name];
    const availability = provider.describeAvailability();
    if (!availability.available) {
      unavailable.push(`${name}: ${availability.missing.join("; ") || "unavailable"}`);
      continue;
    }
    try {
      if (input.responseMimeType === "application/json" && provider.generateStructured) return provider.generateStructured(input);
      return provider.generateText(input);
    } catch (error) {
      if (options.provider) throw normalizeProviderError(name, error);
      unavailable.push(`${name}: ${safeErrorMessage(error)}`);
    }
  }
  throw new Error(`No AI provider is available for ${input.task}. ${unavailable.join(" | ")}`);
}

function routedCandidates(task: AiGenerateInput["task"], mode: AiProviderMode): AiProviderName[] {
  if (mode === "google_only") return ["google"];
  const preferred = preferredProvidersForTask(task);
  if (mode === "azure_first") return ordered([...preferred, "google"]);
  if (mode === "aws_first") return ordered([...preferred, "google"]);
  return ordered([...preferred, "google"]);
}

function providerMode(): AiProviderMode {
  const value = config.aiProviders.mode;
  return value === "azure_first" || value === "aws_first" || value === "multi_provider" || value === "google_only" ? value : "google_only";
}

function ordered(values: AiProviderName[]) {
  return [...new Set(values)];
}

function normalizeProviderError(provider: AiProviderName, error: unknown) {
  return new Error(`${provider} provider failed: ${safeErrorMessage(error)}`);
}

function safeErrorMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return message
    .replace(/https?:\/\/[^\s,)]+/gi, "endpoint hidden")
    .replace(/\b\d{12}\b/g, "account hidden")
    .replace(/\bA[KS]IA[0-9A-Z]{16}\b/g, "credential hidden")
    .replace(/\/Users\/[^\s,)]+/g, "path hidden")
    .replace(/(api[-_ ]?key|token|secret|credential|access[-_ ]?key|secret[-_ ]?key|session[-_ ]?token)[^,\n]*/gi, "$1 hidden");
}
