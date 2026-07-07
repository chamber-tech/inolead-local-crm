import { generateSuggestedResponse } from "./ai/aiClient";

export async function buildSuggestedResponse(lead: any, reply: string, channel?: string, instruction?: string) {
  return generateSuggestedResponse(lead, reply, channel, instruction);
}
