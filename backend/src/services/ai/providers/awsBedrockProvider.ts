import { BedrockClient, GetFoundationModelCommand, ListInferenceProfilesCommand } from "@aws-sdk/client-bedrock";
import { BedrockRuntimeClient, ConverseCommand, InvokeModelCommand } from "@aws-sdk/client-bedrock-runtime";
import { config } from "../../../config";
import type { AiGenerateInput, AiGenerateOutput, AiProvider, AiProviderAvailability, AiTask } from "../providerTypes";

type AwsTier = "fast" | "strong" | "reviewer";

const resolvedModelIds = new Map<string, string>();
const modelResolutionWarnings = new Map<string, string[]>();
const familyProfileIds = new Map<string, string[]>();

export class AwsBedrockProvider implements AiProvider {
  name = "aws" as const;

  describeAvailability(): AiProviderAvailability {
    const configuredModels = Object.entries(config.aiProviders.aws.models).filter(([, value]) => Boolean(value));
    const missing = [
      !config.aiProviders.aws.region && "AWS_REGION missing",
      !configuredModels.length && "AWS_BEDROCK_MODEL_* missing"
    ].filter(Boolean) as string[];
    return {
      provider: this.name,
      available: missing.length === 0,
      mode: "bedrock_runtime_converse",
      missing,
      modelLabels: configuredModels.map(([tier]) => `aws:${tier}`),
      supports: { text: true, structured: true, search: false }
    };
  }

  async generateText(input: AiGenerateInput): Promise<AiGenerateOutput> {
    if (input.useSearch) throw new Error("AWS Bedrock provider does not support grounded search for this task.");
    const tier = tierForTask(input.task);
    const modelIds = modelCandidatesForTier(tier);
    const missing = baseMissing();
    if (!modelIds.length) missing.push(`AWS_BEDROCK_MODEL_${tier.toUpperCase()} missing`);
    if (missing.length) throw new Error(`AWS Bedrock provider unavailable: ${missing.join("; ")}.`);

    const client = new BedrockRuntimeClient({ region: config.aiProviders.aws.region });
    let lastError: unknown;
    const triedRuntimeModelIds = new Set<string>();
    for (const [index, modelId] of modelIds.entries()) {
      const foundationId = foundationModelIdentifier(modelId);
      const resolvedModelId = await resolveModelId(modelId);
      const runtimeCandidates = await runtimeModelCandidates(modelId, foundationId, resolvedModelId);
      for (const [candidateIndex, candidate] of runtimeCandidates.entries()) {
        if (triedRuntimeModelIds.has(candidate.modelId)) continue;
        triedRuntimeModelIds.add(candidate.modelId);
        const resolutionWarnings = candidateIndex ? ["model_family_profile_fallback"] : modelResolutionWarnings.get(modelId) || [];
        try {
          const result = await generateWithRuntimeModel(client, input, tier, candidate.modelId, foundationId, [
            ...resolutionWarnings,
            ...(index ? ["model_tier_fallback"] : [])
          ]);
          return result;
        } catch (error) {
          lastError = error;
          if (!shouldTryNextAwsModel(error)) break;
        }
      }
    }
    throw normalizeAwsError(lastError);
  }

  generateStructured(input: AiGenerateInput) {
    return this.generateText({
      ...input,
      prompt: `${input.prompt}\n\nReturn valid JSON only. Do not include markdown fences or explanation.`,
      responseMimeType: "application/json"
    });
  }
}

async function generateWithRuntimeModel(
  client: BedrockRuntimeClient,
  input: AiGenerateInput,
  tier: AwsTier,
  modelId: string,
  foundationId: string,
  warnings: string[]
): Promise<AiGenerateOutput> {
  try {
    const response = await client.send(new ConverseCommand({
      modelId,
      system: input.system ? [{ text: input.system }] : undefined,
      messages: [{ role: "user", content: [{ text: input.prompt }] }],
      inferenceConfig: {
        maxTokens: input.maxTokens || 1200,
        temperature: input.temperature ?? 0.2
      }
    }));
    const text = extractConverseText(response.output?.message?.content);
    return {
      text,
      provider: "aws",
      modelLabel: `aws:${tier}`,
      usage: safeUsage(response.usage),
      warnings: [...(response.stopReason ? [`stop:${response.stopReason}`] : []), ...warnings]
    };
  } catch (error) {
    if (shouldFallbackToInvokeModel(error) && supportsInvokeModelFallback(foundationId)) {
      const result = await invokeModelFallback(client, input, tier, modelId, foundationId);
      return { ...result, warnings: [...(result.warnings || []), ...warnings] };
    }
    throw error;
  }
}

async function runtimeModelCandidates(originalModelId: string, foundationId: string, resolvedModelId: string) {
  const familyIds = await familyInferenceProfileIdsForFoundationModel(foundationId);
  return unique([resolvedModelId, ...familyIds, regionalInferenceProfileId(foundationId), originalModelId])
    .filter(Boolean)
    .map((modelId) => ({ modelId }));
}

function baseMissing() {
  return [
    !config.aiProviders.aws.region && "AWS_REGION missing"
  ].filter(Boolean) as string[];
}

function modelForTier(tier: AwsTier) {
  return config.aiProviders.aws.models[tier] || config.aiProviders.aws.models.reviewer || config.aiProviders.aws.models.strong || config.aiProviders.aws.models.fast || "";
}

function modelCandidatesForTier(tier: AwsTier) {
  const models = config.aiProviders.aws.models;
  if (tier === "reviewer") return unique([models.reviewer, models.strong, models.fast]);
  if (tier === "strong") return unique([models.strong, models.reviewer, models.fast]);
  return unique([models.fast, models.reviewer, models.strong]);
}

function unique(values: string[]) {
  return [...new Set(values.filter(Boolean))];
}

async function resolveModelId(modelId: string) {
  if (resolvedModelIds.has(modelId)) return resolvedModelIds.get(modelId) || modelId;
  if (looksLikeInferenceProfile(modelId)) {
    resolvedModelIds.set(modelId, modelId);
    modelResolutionWarnings.set(modelId, []);
    return modelId;
  }

  const client = new BedrockClient({ region: config.aiProviders.aws.region });
  const foundationId = foundationModelIdentifier(modelId);
  try {
    const details = await client.send(new GetFoundationModelCommand({ modelIdentifier: foundationId }));
    const inferenceTypes = (details.modelDetails?.inferenceTypesSupported || []).map(String);
    if (!inferenceTypes.includes("INFERENCE_PROFILE")) {
      resolvedModelIds.set(modelId, modelId);
      modelResolutionWarnings.set(modelId, []);
      return modelId;
    }
    if (inferenceTypes.includes("ON_DEMAND")) {
      resolvedModelIds.set(modelId, modelId);
      modelResolutionWarnings.set(modelId, []);
      return modelId;
    }

    const match = await findInferenceProfileForFoundationModel(client, foundationId, modelId);
    const matchId = profileRuntimeId(match);
    if (matchId) {
      resolvedModelIds.set(modelId, matchId);
      modelResolutionWarnings.set(modelId, []);
      return matchId;
    }
    const familyMatch = await findInferenceProfileForFamily(client, foundationId);
    const familyMatchId = profileRuntimeId(familyMatch);
    if (familyMatchId) {
      resolvedModelIds.set(modelId, familyMatchId);
      modelResolutionWarnings.set(modelId, ["model_family_profile_fallback"]);
      return familyMatchId;
    }
    const regionalProfileId = regionalInferenceProfileId(foundationId);
    if (regionalProfileId) {
      resolvedModelIds.set(modelId, regionalProfileId);
      modelResolutionWarnings.set(modelId, ["regional_inference_profile_fallback"]);
      return regionalProfileId;
    }
  } catch {
    resolvedModelIds.set(modelId, modelId);
    modelResolutionWarnings.set(modelId, []);
    return modelId;
  }

  resolvedModelIds.set(modelId, modelId);
  modelResolutionWarnings.set(modelId, []);
  return modelId;
}

async function findInferenceProfileForFoundationModel(client: BedrockClient, foundationId: string, originalModelId: string) {
  let nextToken: string | undefined;
  do {
    const profiles = await client.send(new ListInferenceProfilesCommand({ typeEquals: "SYSTEM_DEFINED", nextToken }));
    const match = (profiles.inferenceProfileSummaries || []).find((profile) =>
      (profile.models || []).some((model) => {
        const arn = typeof model.modelArn === "string" ? model.modelArn : "";
        return arn === originalModelId || arn.endsWith(`/foundation-model/${foundationId}`) || arn.includes(`/foundation-model/${foundationId}`);
      })
    );
    if (match) return match;
    nextToken = profiles.nextToken;
  } while (nextToken);
  return null;
}

async function findInferenceProfileForFamily(client: BedrockClient, foundationId: string) {
  const ids = await familyInferenceProfileIdsForFoundationModel(foundationId);
  return ids.length ? { inferenceProfileId: ids[0] } : null;
}

async function familyInferenceProfileIdsForFoundationModel(foundationId: string) {
  const family = familyForFoundationModel(foundationId);
  if (!family) return [];
  if (familyProfileIds.has(family)) return familyProfileIds.get(family) || [];
  const client = new BedrockClient({ region: config.aiProviders.aws.region });
  let nextToken: string | undefined;
  const ids: string[] = [];
  do {
    const profiles = await client.send(new ListInferenceProfilesCommand({ typeEquals: "SYSTEM_DEFINED", nextToken }));
    for (const profile of profiles.inferenceProfileSummaries || []) {
      const matchesFamily = (profile.models || []).some((model) => {
        const arn = typeof model.modelArn === "string" ? model.modelArn : "";
        return familyForFoundationModel(arn) === family;
      });
      if (matchesFamily) ids.push(...profileRuntimeIds(profile));
    }
    nextToken = profiles.nextToken;
  } while (nextToken);
  const limited = unique(ids).slice(0, 6);
  familyProfileIds.set(family, limited);
  return limited;
}

function profileRuntimeId(profile: Awaited<ReturnType<typeof findInferenceProfileForFoundationModel>> | { inferenceProfileId?: string; inferenceProfileArn?: string } | null) {
  if (!profile) return "";
  if (typeof profile.inferenceProfileId === "string" && profile.inferenceProfileId) return profile.inferenceProfileId;
  if (typeof profile.inferenceProfileArn === "string" && profile.inferenceProfileArn) return profile.inferenceProfileArn;
  return "";
}

function profileRuntimeIds(profile: Awaited<ReturnType<typeof findInferenceProfileForFoundationModel>> | { inferenceProfileId?: string; inferenceProfileArn?: string } | null) {
  if (!profile) return [];
  return [profile.inferenceProfileId, profile.inferenceProfileArn].filter((value): value is string => typeof value === "string" && Boolean(value));
}

function familyForFoundationModel(modelId: string) {
  const id = foundationModelIdentifier(modelId);
  if (id.includes("anthropic.")) return "anthropic";
  if (id.includes("amazon.nova")) return "amazon_nova";
  if (id.includes("amazon.")) return "amazon";
  if (id.includes("meta.")) return "meta";
  if (id.includes("mistral.")) return "mistral";
  if (id.includes("cohere.")) return "cohere";
  return "";
}

function foundationModelIdentifier(modelId: string) {
  const marker = "/foundation-model/";
  const index = modelId.indexOf(marker);
  return index >= 0 ? modelId.slice(index + marker.length) : modelId;
}

function looksLikeInferenceProfile(modelId: string) {
  return modelId.includes("inference-profile/") || /^(us|eu|apac|global)\./i.test(modelId);
}

function regionalInferenceProfileId(foundationId: string) {
  const region = config.aiProviders.aws.region;
  const prefix = region.startsWith("us-") ? "us" : region.startsWith("eu-") ? "eu" : region.startsWith("ap-") ? "apac" : "";
  return prefix ? `${prefix}.${foundationId}` : "";
}

function tierForTask(task: AiTask): AwsTier {
  if (task === "proposal_review" || task === "long_form_review" || task === "b3_critique") return "reviewer";
  if (task === "proposal_draft" || task === "b3_synthesis") return "strong";
  return "fast";
}

function extractConverseText(content: unknown) {
  if (!Array.isArray(content)) return "";
  return content
    .map((part: any) => typeof part?.text === "string" ? part.text : "")
    .filter(Boolean)
    .join("\n");
}

async function invokeModelFallback(client: BedrockRuntimeClient, input: AiGenerateInput, tier: AwsTier, modelId: string, foundationId: string): Promise<AiGenerateOutput> {
  const response = await client.send(new InvokeModelCommand({
    modelId,
    contentType: "application/json",
    accept: "application/json",
    body: JSON.stringify(buildInvokeModelBody(input, foundationId))
  })).catch((error) => {
    throw normalizeAwsError(error);
  });
  const payload = parseResponseBody(response.body);
  return {
    text: extractInvokeModelText(payload),
    provider: "aws",
    modelLabel: `aws:${tier}`,
    usage: safeUsage(payload?.usage),
    warnings: ["fallback:invoke_model"]
  };
}

function buildInvokeModelBody(input: AiGenerateInput, foundationId: string) {
  const prompt = input.responseMimeType === "application/json"
    ? `${input.prompt}\n\nReturn valid JSON only. Do not include markdown fences or explanation.`
    : input.prompt;
  if (foundationId.includes("anthropic.")) {
    return {
      anthropic_version: "bedrock-2023-05-31",
      max_tokens: input.maxTokens || 1200,
      temperature: input.temperature ?? 0.2,
      ...(input.system ? { system: input.system } : {}),
      messages: [{ role: "user", content: [{ type: "text", text: prompt }] }]
    };
  }
  if (foundationId.includes("amazon.nova")) {
    return {
      messages: [{ role: "user", content: [{ text: prompt }] }],
      ...(input.system ? { system: [{ text: input.system }] } : {}),
      inferenceConfig: {
        max_new_tokens: input.maxTokens || 1200,
        temperature: input.temperature ?? 0.2
      }
    };
  }
  if (foundationId.includes("meta.")) {
    return {
      prompt,
      max_gen_len: input.maxTokens || 1200,
      temperature: input.temperature ?? 0.2
    };
  }
  if (foundationId.includes("mistral.")) {
    return {
      prompt,
      max_tokens: input.maxTokens || 1200,
      temperature: input.temperature ?? 0.2
    };
  }
  if (foundationId.includes("cohere.")) {
    return {
      message: prompt,
      max_tokens: input.maxTokens || 1200,
      temperature: input.temperature ?? 0.2
    };
  }
  return {
    inputText: prompt,
    textGenerationConfig: {
      maxTokenCount: input.maxTokens || 1200,
      temperature: input.temperature ?? 0.2
    }
  };
}

function parseResponseBody(body: unknown) {
  const text = new TextDecoder().decode(body as Uint8Array);
  try {
    return JSON.parse(text);
  } catch {
    return { outputText: text };
  }
}

function extractInvokeModelText(payload: any) {
  if (typeof payload?.outputText === "string") return payload.outputText;
  if (typeof payload?.completion === "string") return payload.completion;
  const content = Array.isArray(payload?.content) ? payload.content : [];
  const parts = content.map((part: any) => part?.text || "").filter(Boolean);
  if (parts.length) return parts.join("\n");
  const outputContent = Array.isArray(payload?.output?.message?.content) ? payload.output.message.content : [];
  const outputParts = outputContent.map((part: any) => part?.text || "").filter(Boolean);
  if (outputParts.length) return outputParts.join("\n");
  if (typeof payload?.generation === "string") return payload.generation;
  const results = Array.isArray(payload?.results) ? payload.results : [];
  return results.map((item: any) => item?.outputText || item?.text || "").filter(Boolean).join("\n");
}

function shouldFallbackToInvokeModel(error: unknown) {
  const rawName = typeof error === "object" && error && "name" in error ? String((error as any).name) : "";
  const rawMessage = error instanceof Error ? error.message : String(error);
  return /ValidationException|Operation not allowed|not supported|unsupported/i.test(`${rawName} ${rawMessage}`);
}

function shouldTryNextAwsModel(error: unknown) {
  const rawName = typeof error === "object" && error && "name" in error ? String((error as any).name) : "";
  const rawMessage = error instanceof Error ? error.message : String(error);
  return /ValidationException|Operation not allowed|not supported|unsupported|AccessDenied|not authorized/i.test(`${rawName} ${rawMessage}`);
}

function supportsInvokeModelFallback(foundationId: string) {
  return foundationId.includes("anthropic.") || foundationId.includes("amazon.") || foundationId.includes("meta.") || foundationId.includes("mistral.") || foundationId.includes("cohere.");
}

function normalizeAwsError(error: unknown) {
  const rawName = typeof error === "object" && error && "name" in error ? String((error as any).name) : "";
  const rawMessage = error instanceof Error ? error.message : String(error);
  if (/^AWS Bedrock (provider|model|credentials|network)/i.test(rawMessage)) return new Error(rawMessage);
  const message = sanitizeAwsMessage(rawMessage);
  if (/AccessDenied|Unauthorized|not authorized/i.test(`${rawName} ${rawMessage}`)) {
    return new Error(`AWS Bedrock model access denied or unauthorized. ${message}`);
  }
  if (/ValidationException|validation/i.test(`${rawName} ${rawMessage}`)) {
    return new Error(`AWS Bedrock provider validation error. ${message}`);
  }
  if (/CredentialsProviderError|UnrecognizedClient|InvalidSignature|ExpiredToken|credential/i.test(`${rawName} ${rawMessage}`)) {
    return new Error(`AWS Bedrock credentials unavailable or invalid. ${message}`);
  }
  if (/Timeout|ENOTFOUND|ECONN|network|fetch/i.test(rawMessage)) {
    return new Error(`AWS Bedrock network/provider failure. ${message}`);
  }
  return new Error(`AWS Bedrock provider failure. ${message}`);
}

function sanitizeAwsMessage(message: string) {
  return message
    .replace(/https?:\/\/[^\s,)]+/gi, "endpoint hidden")
    .replace(/\b\d{12}\b/g, "account hidden")
    .replace(/\bA[KS]IA[0-9A-Z]{16}\b/g, "credential hidden")
    .replace(/\/Users\/[^\s,)]+/g, "path hidden")
    .replace(/(model\s*(id|identifier)?\s*[:=]?\s*)[^\s,)]+/gi, "$1hidden")
    .replace(/(inference\s*profile\s*(id|identifier)?\s*[:=]?\s*)[^\s,)]+/gi, "$1hidden")
    .replace(/(api[-_ ]?key|token|secret|credential|access[-_ ]?key|secret[-_ ]?key|session[-_ ]?token)[^,\n]*/gi, "$1 hidden");
}

function safeUsage(value: unknown) {
  if (!value || typeof value !== "object") return undefined;
  const usage = value as Record<string, unknown>;
  return {
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    totalTokens: usage.totalTokens
  };
}
