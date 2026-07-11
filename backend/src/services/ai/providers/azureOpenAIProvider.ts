import { config } from "../../../config";
import type { AiGenerateInput, AiGenerateOutput, AiProvider, AiProviderAvailability, AiTask } from "../providerTypes";

type AzureTier = "fast" | "structured" | "strong" | "cheap";

export class AzureOpenAIProvider implements AiProvider {
  name = "azure" as const;

  describeAvailability(): AiProviderAvailability {
    const missing = azureBaseMissing();
    if (!deploymentForTier("fast") && !deploymentForTier("structured") && !deploymentForTier("strong")) missing.push("AZURE_OPENAI_DEPLOYMENT_* missing");
    return {
      provider: this.name,
      available: missing.length === 0,
      mode: "azure_openai_chat_completions",
      missing,
      modelLabels: availableLabels(),
      supports: { text: true, structured: true, search: false }
    };
  }

  async generateText(input: AiGenerateInput): Promise<AiGenerateOutput> {
    const tier = tierForTask(input.task, input.responseMimeType === "application/json");
    const deployment = deploymentForTier(tier);
    const missing = azureBaseMissing();
    if (!deployment) missing.push(`AZURE_OPENAI_DEPLOYMENT_${tier.toUpperCase()} missing`);
    if (missing.length) throw new Error(`Azure OpenAI provider unavailable: ${missing.join("; ")}.`);
    if (input.useSearch) throw new Error("Azure OpenAI provider does not support Google Search grounding for this task.");

    const request = buildAzureRequest(input, deployment);

    let response: Response;
    try {
      response = await fetch(request.url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "api-key": config.aiProviders.azure.apiKey
        },
        body: JSON.stringify(request.body)
      });
    } catch {
      throw new Error("Azure OpenAI request failed before receiving a response. Check endpoint, network, and deployment configuration.");
    }
    const payload = await response.json().catch(() => ({})) as any;
    if (!response.ok) throw normalizeAzureError(response.status, payload);
    const text = extractAzureText(payload, request.kind);
    if (input.responseMimeType === "application/json" && !isJsonLike(text)) {
      throw new Error("Azure OpenAI returned malformed JSON for a structured task.");
    }
    return {
      text,
      provider: this.name,
      modelLabel: `azure:${tier}`,
      usage: safeUsage(payload?.usage)
    };
  }

  generateStructured(input: AiGenerateInput) {
    return this.generateText({ ...input, responseMimeType: "application/json" });
  }
}

function azureBaseMissing() {
  return [
    !config.aiProviders.azure.endpoint && "AZURE_OPENAI_ENDPOINT missing",
    !config.aiProviders.azure.apiKey && "AZURE_OPENAI_API_KEY missing",
    !config.aiProviders.azure.apiVersion && "AZURE_OPENAI_API_VERSION missing"
  ].filter(Boolean) as string[];
}

function deploymentForTier(tier: AzureTier) {
  return config.aiProviders.azure.deployments[tier] || config.aiProviders.azure.deployments.fast || "";
}

function availableLabels() {
  return (Object.entries(config.aiProviders.azure.deployments) as [AzureTier, string][])
    .filter(([, value]) => Boolean(value))
    .map(([tier]) => `azure:${tier}`);
}

function tierForTask(task: AiTask, structured: boolean): AzureTier {
  if (task === "reply_analyzer" || task === "classification_tagging" || task === "content_quality_review") return "structured";
  if (["b3_synthesis", "b3_critique", "company_inofit", "lead_entry_inofit", "proposal_draft", "proposal_review", "meeting_prep", "long_form_review"].includes(task)) return "strong";
  if (task === "proposal_outline" || task === "message_draft" || task === "improve_message" || task === "follow_up_message" || task === "suggested_reply") return "fast";
  if (structured || task === "next_best_action" || task === "generic_completion") return "cheap";
  return "fast";
}

function buildAzureRequest(input: AiGenerateInput, deployment: string) {
  const endpoint = config.aiProviders.azure.endpoint.replace(/\/+$/, "");
  if (isResponsesEndpoint(endpoint)) {
    const body: Record<string, unknown> = {
      model: deployment,
      input: [
        ...(input.system ? [{ role: "system", content: input.system }] : []),
        { role: "user", content: input.prompt }
      ]
    };
    if (input.maxTokens) body.max_output_tokens = input.maxTokens;
    if (input.responseMimeType === "application/json") body.text = { format: { type: "json_object" } };
    return { kind: "responses" as const, url: endpoint, body };
  }

  const url = `${endpoint}/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=${encodeURIComponent(config.aiProviders.azure.apiVersion)}`;
  const body: Record<string, unknown> = {
    messages: [
      ...(input.system ? [{ role: "system", content: input.system }] : []),
      { role: "user", content: input.prompt }
    ],
    temperature: input.temperature ?? 0.2
  };
  if (input.maxTokens) body.max_tokens = input.maxTokens;
  if (input.responseMimeType === "application/json") body.response_format = { type: "json_object" };
  return { kind: "chat_completions" as const, url, body };
}

function isResponsesEndpoint(endpoint: string) {
  return /\/openai\/v1\/responses$/i.test(endpoint);
}

function extractAzureText(payload: any, kind: "chat_completions" | "responses") {
  if (kind === "chat_completions") return String(payload?.choices?.[0]?.message?.content || "");
  if (typeof payload?.output_text === "string") return payload.output_text;
  const output = Array.isArray(payload?.output) ? payload.output : [];
  const textParts = output.flatMap((item: any) => {
    const content = Array.isArray(item?.content) ? item.content : [];
    return content
      .map((part: any) => part?.text || part?.content || "")
      .filter((part: unknown) => typeof part === "string" && part);
  });
  return textParts.join("\n");
}

function normalizeAzureError(status: number, payload: any) {
  const raw = payload?.error?.message || payload?.message || `Azure OpenAI request failed (${status})`;
  const sanitized = sanitizeProviderMessage(String(raw));
  return new Error(sanitized);
}

function sanitizeProviderMessage(message: string) {
  return message
    .replace(/https?:\/\/[^\s,)]+/gi, "endpoint hidden")
    .replace(/(api[-_ ]?key|token|secret|credential)[^,\n]*/gi, "$1 hidden");
}

function isJsonLike(text: string) {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return Boolean(text.match(/\{[\s\S]*\}/));
  }
}

function safeUsage(value: unknown) {
  if (!value || typeof value !== "object") return undefined;
  const usage = value as Record<string, unknown>;
  return {
    promptTokens: usage.prompt_tokens,
    completionTokens: usage.completion_tokens,
    totalTokens: usage.total_tokens
  };
}
