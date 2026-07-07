import { generateFollowup } from "./ai/aiClient";

export async function buildFollowUpDraft(lead: any, preferredChannel?: string) {
  const result = await generateFollowup({ ...lead, preferredFollowUpChannel: preferredChannel || "" }) as any;
  const channel = preferredChannel && result[preferredChannel] ? preferredChannel : result.primaryChannel || firstAvailable(result);
  return { ...result, channel, body: result[channel] || "" };
}

function firstAvailable(result: any) {
  return ["email", "whatsapp", "linkedin"].find((key) => String(result?.[key] || "").trim()) || "linkedin";
}
