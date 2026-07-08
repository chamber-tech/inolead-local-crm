import { GoogleGenAI } from "@google/genai";
import { config } from "../../../config";
import type { AiGenerateInput, AiGenerateOutput, AiProvider, AiProviderAvailability } from "../providerTypes";

export class GoogleAiProvider implements AiProvider {
  name = "google" as const;

  describeAvailability(): AiProviderAvailability {
    const mode = config.genai.apiKey && !config.genai.useVertex ? "gemini_api_key" : "vertex_adc";
    const missing = config.genai.useVertex && !config.genai.project ? ["GOOGLE_CLOUD_PROJECT missing"] : [];
    return {
      provider: this.name,
      available: Boolean(config.genai.apiKey || config.genai.useVertex),
      mode,
      missing,
      modelLabels: ["google:default"],
      supports: { text: true, structured: true, search: true }
    };
  }

  async generateText(input: AiGenerateInput): Promise<AiGenerateOutput> {
    const ai = googleClient();
    const requestConfig: any = {};
    if (input.responseMimeType) requestConfig.responseMimeType = input.responseMimeType;
    if (input.temperature !== undefined) requestConfig.temperature = input.temperature;
    if (input.maxTokens !== undefined) requestConfig.maxOutputTokens = input.maxTokens;
    if (input.useSearch) requestConfig.tools = [{ googleSearch: {} }];
    try {
      const response = await generateWithRetry(ai, {
        model: "gemini-2.5-flash",
        contents: [input.system, input.prompt].filter(Boolean).join("\n\n"),
        config: requestConfig
      });
      return { text: (response as any).text || "", provider: this.name, modelLabel: "google:default" };
    } catch (error) {
      if (!input.useSearch || isQuotaError(error)) throw friendlyAiError(error);
      const response = await generateWithRetry(ai, {
        model: "gemini-2.5-flash",
        contents: `${[input.system, input.prompt].filter(Boolean).join("\n\n")}\n\nThe live Google Search tool was unavailable in this environment. Return the same requested output using only the supplied context and include precise search queries or evidence limitations where relevant.`,
        config: { ...requestConfig, tools: undefined }
      });
      return {
        text: (response as any).text || "",
        provider: this.name,
        modelLabel: "google:default",
        warnings: ["Google Search tool unavailable; generated without live search."]
      };
    }
  }

  generateStructured(input: AiGenerateInput) {
    return this.generateText({ ...input, responseMimeType: "application/json" });
  }
}

export function googleClient() {
  if (config.genai.apiKey && !config.genai.useVertex) return new GoogleGenAI({ apiKey: config.genai.apiKey });
  return new GoogleGenAI({
    vertexai: true,
    project: config.genai.project,
    location: config.genai.location
  } as any);
}

async function generateWithRetry(ai: GoogleGenAI, request: any) {
  let lastError: unknown;
  for (const delayMs of [0, 1500, 3500]) {
    if (delayMs) await sleep(delayMs);
    try {
      return await ai.models.generateContent(request as any);
    } catch (error) {
      lastError = error;
      if (!isQuotaError(error)) throw error;
    }
  }
  throw friendlyAiError(lastError);
}

function isQuotaError(error: unknown) {
  const text = error instanceof Error ? error.message : JSON.stringify(error);
  return text.includes('"code":429') || text.includes("RESOURCE_EXHAUSTED") || text.includes("Resource exhausted");
}

function friendlyAiError(error: unknown) {
  const text = error instanceof Error ? error.message : JSON.stringify(error);
  if (text.includes("named parameters")) {
    return new Error("B3 generation could not start because the AI request format was rejected. Please retry after this update.");
  }
  if (isQuotaError(error)) {
    return new Error("Gemini/Vertex quota is temporarily exhausted. Please wait a minute and retry this step; your workflow state is preserved.");
  }
  if (isGoogleCloudReauthError(error)) {
    return new Error("Google Cloud / Vertex AI session expired. Please re-authenticate Google Cloud Application Default Credentials, then retry Create message.");
  }
  return error instanceof Error ? error : new Error(String(error));
}

function isGoogleCloudReauthError(error: unknown) {
  const text = error instanceof Error ? error.message : JSON.stringify(error);
  return text.includes("invalid_grant") || text.includes("invalid_rapt");
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
