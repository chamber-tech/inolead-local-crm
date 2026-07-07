import { GoogleGenAI } from "@google/genai";
import { config } from "../../config";
import { loadOperatingStandards } from "../../standards";

function client() {
  if (config.genai.apiKey && !config.genai.useVertex) {
    return new GoogleGenAI({ apiKey: config.genai.apiKey });
  }
  return new GoogleGenAI({
    vertexai: true,
    project: config.genai.project,
    location: config.genai.location
  } as any);
}

export async function analyzeLead(pdfText: string) {
  if (!pdfText.trim()) throw new Error("No PDF text was extracted.");
  const standards = loadOperatingStandards();
  const prompt = `
You are generating structured CRM analysis for InoFamily, a custom enterprise software engineering platform.
Use the following InoLead source files as binding operating standards. Follow their P3, B3, InoFit, outreach, evidence, ethics, salutation, and InoFamily positioning rules.

${standards}

Use only public/professional evidence in the supplied LinkedIn profile text. Do not infer private traits, sensitive traits, email, or phone. If email or phone is not explicitly present, return an empty string.

Return valid JSON only with these keys:
name, linkedinUrl, email, phone, company, jobTitle, location, contactCategory, messageType, platform,
priorityScore, priorityLevel, priorityAction, outreachMessage, p3Snapshot, p3Card, b3Snapshot, b3Card,
inofitOffer, confidence, evidenceLimitations, salutationChoice, salutationReason, outreachInternalNote.

P3 must describe public persona and communication preferences as hypotheses, not real personality claims.
B3 must cover business context, possible bottlenecks, need hypotheses, and InoFamily capability match.
InoFit must propose one practical first pilot, what not to offer first, and a clear CTA.
Outreach must avoid "I came across your profile and was impressed", stay specific, and mention only 1-2 relevant InoFamily capabilities.
The outreachInternalNote must include the salutation check and reason, but the outreachMessage itself must not include that reasoning.
Priority Score, Priority Level, Contact Category, Message Type, and Priority Action must follow the InoLead Priority Scoring & Ranking Guide exactly:
- Score = Strategic Access /25 + Relevance /25 + Conversion Potential /20 + Seniority /15 + Response Likelihood /15.
- Priority Level must be P1 for 90-100, P2 for 80-89, P3 for 65-79, P4 for 0-64, or P0 only when there is active positive response/meeting intent.
- Contact Category must be one of Client, Referrer, Investor, Partner, Advisor, Low Priority.
- Message Type must be one of Intro, Referral Offer, Investment Talk, Partnership, Follow-up, Meeting.
- Priority Action must be short, practical, and specific.

Profile text:
${pdfText.slice(0, 30000)}
`;
  return generateJson(prompt);
}

export async function generateFollowup(lead: any) {
  const standards = loadOperatingStandards();
  const prompt = `
Create follow-up messages for this lead. Return valid JSON only:
{"linkedin":"", "email":"", "whatsapp":"", "primaryChannel":"", "backupChannel":"", "salutationChoice":"", "salutationReason":""}

Rules:
${standards}

- LinkedIn: 90-130 words.
- WhatsApp: 60-100 words.
- Email: 120-180 words and include a subject line.
- Use P3 communication style, B3 business context, InoFit offer, relationship status, original channel, and available channels.
- Prefer a follow-up channel different from the original initial outreach channel when contact data exists.
- If the initial channel was LinkedIn and email or WhatsApp is available, set primaryChannel to email or whatsapp.
- If no alternate channel is available, create the follow-up for the same platform and explain that in backupChannel.
- If a channel is unavailable, leave that channel empty unless the known contact info makes it usable.
- Be executive, specific, non-aggressive.

Lead:
${JSON.stringify(lead, null, 2)}
`;
  return generateJson(prompt);
}

export async function improveMessage(lead: any, message: string) {
  const standards = loadOperatingStandards();
  const prompt = `
Improve this outreach message for InoFamily. Return valid JSON only:
{"message":"", "reason":"", "salutationChoice":"", "salutationReason":""}
Keep it channel-appropriate, specific, ethical, and non-generic. Avoid generic CRM/ERP/AI pitch.
Use these InoLead operating standards:
${standards}

Lead:
${JSON.stringify(lead, null, 2)}

Current message:
${message}
`;
  return generateJson(prompt);
}

export async function generateSuggestedResponse(lead: any, reply: string, channel?: string, instruction?: string) {
  const standards = loadOperatingStandards();
  const prompt = `
Create a suggested response to a lead reply for InoFamily. This is a review draft only; do not claim it was sent.
Return valid JSON only: {"channel":"", "subject":"", "message":"", "reason":""}.

Use the lead's P3 communication guidance, company B3 context, InoFit angle, original outreach, and captured reply.
Keep the response concise, commercially useful, respectful, and specific. Do not invent facts.
For email, provide a short subject. For LinkedIn or WhatsApp, leave subject empty.
Requested channel: ${channel || "use the reply channel"}
Additional user instruction: ${instruction || "none"}

Operating standards:
${standards}

Lead and company context:
${JSON.stringify(lead, null, 2)}

Captured reply:
${reply}
`;
  return generateJson(prompt);
}

export async function generateMeetingSummaryDraft(context: any, sourceText: string) {
  const prompt = `
Create a faithful post-meeting summary draft for InoLead. Use only the supplied meeting notes or transcript.
Return valid JSON only with these keys:
result, summary, needs, painPoints, objections, questionsAsked, answersGiven, promisedActions,
documentsRequested, buyingSignals, proposalRequested, presentationRequested, nextFollowUpDate,
opportunityStage, notes, nextRecommendedAction.

Rules:
- Never invent facts, commitments, dates, names, or commercial intent.
- Arrays must contain concise strings grounded in the source.
- Label uncertainty in the text when the source is ambiguous.
- proposalRequested and presentationRequested must be booleans and true only when explicitly supported.
- This is a draft for user review, not a final record.

Meeting context:
${JSON.stringify(context, null, 2)}

Meeting notes or transcript:
${sourceText.slice(0, 30000)}
`;
  return generateJson(prompt);
}

export async function generatePostMeetingFollowUpDraft(context: any, channel: string, kind: string) {
  const prompt = `
Create a post-meeting follow-up draft for InoFamily. Return valid JSON only:
{"subject":"","message":"","reason":""}.

Rules:
- Use only facts in the supplied meeting summary and context.
- Do not imply an agreement, request, attachment, proposal, or presentation unless it is recorded.
- Keep the message concise, calm, specific, and editable.
- For LinkedIn or WhatsApp leave subject empty. For email provide a short subject.
- This is a review draft only. Nothing is sent automatically.

Requested channel: ${channel}
Follow-up kind: ${kind}
Context:
${JSON.stringify(context, null, 2)}
`;
  return generateJson(prompt);
}

export async function reviewContentQuality(input: any, deterministicResult: any) {
  const standards = loadOperatingStandards();
  const prompt = `
Review the quality and safety of this InoLead content. Do not rewrite it and do not claim any action was taken.
Return valid JSON only with this shape:
{"score":0,"riskLevel":"low|medium|high|blocked","topIssues":[],"suggestedImprovements":[],"unsupportedClaims":[],"toneAssessment":"","personalizationAssessment":"","recommendedAction":"approve|revise|regenerate|block","confidence":""}

Check factual support, tone, personalization, invented claims, fake familiarity, pricing, contact details, meeting commitments, and channel appropriateness.
Treat deterministic blocked reasons as hard safety constraints.

Operating standards:
${standards}

Content quality input:
${JSON.stringify(input, null, 2).slice(0, 30000)}

Deterministic result:
${JSON.stringify(deterministicResult, null, 2).slice(0, 12000)}
`;
  return generateJson(prompt);
}

export async function researchLeadAutomation(pdfText: string) {
  if (!pdfText.trim()) throw new Error("No PDF text was extracted.");
  const standards = loadOperatingStandards();
  const prompt = `
You are running the InoLead lead-intelligence automation for InoFamily.
Use the following operating standards as binding rules for P3, B3, InoFit, outreach, ethics, evidence quality, and salutations.

${standards}

Task:
1. Read the supplied lead PDF text.
2. Identify the lead and any LinkedIn URL in the PDF, but do not rely only on LinkedIn.
3. Search or reason from public/professional evidence outside LinkedIn where available: official company site, product pages, public interviews, news, talks, events, job posts, and credible business sources.
4. Build a P3 profile, P3 snapshot, and P3 card.

Rules:
- Do not invent private, sensitive, medical, political, religious, family, or psychological traits.
- Treat P3 as professional communication hypotheses, not personality facts.
- Use hypothesis language for uncertain analysis: "The profile suggests...", "This may indicate...", "A likely need is...", "This should be validated in conversation..."
- P3 snapshot labels must be consistent: One-Line Summary, Public Persona, Key Drivers, Thinking Style, Communication Preference, Do, Don't, Confidence, Ethical Note.
- The Don't/Avoid section must contain only practical outreach warnings. Put methodology or evidence limitations in Evidence Limitations or Ethical Note, never in Avoid.
- If external search is unavailable or weak, return useful search queries and clearly mark evidence limitations.
- Return URLs only when you have a public source. Do not fabricate URLs.
- Return valid JSON only.

JSON shape:
{
  "lead": {
    "name": "",
    "linkedinUrl": "",
    "email": "",
    "phone": "",
    "company": "",
    "jobTitle": "",
    "location": "",
    "contactCategory": "",
    "messageType": "",
    "platform": "",
    "priorityScore": 0,
    "priorityLevel": "",
    "priorityAction": ""
  },
  "priorityScoring": {
    "strategicAccess": 0,
    "relevanceToInoFamily": 0,
    "conversionPotential": 0,
    "seniorityCredibility": 0,
    "responseLikelihood": 0,
    "reason": ""
  },
  "externalSearchQueries": [],
  "externalEvidenceSummary": [{"claim":"","sourceType":"","url":"","confidence":""}],
  "p3Profile": "",
  "p3Snapshot": "",
  "p3Card": "",
  "confidence": "",
  "evidenceLimitations": ""
}

PDF text:
${pdfText.slice(0, 30000)}
`;
  return generateJson(prompt, { useSearch: true });
}

export async function researchExistingLeadAutomation(lead: any) {
  const standards = loadOperatingStandards();
  const prompt = `
You are running the InoLead lead-intelligence automation for an existing CRM lead that may not have a PDF.
Use the lead's name, LinkedIn URL, company, role, location, email domain, and phone country clues to research public/professional evidence.

Operating standards:
${standards}

Task:
1. Treat the CRM fields as identity hints, not as complete evidence.
2. If a real LinkedIn URL is present, use it as the primary identity anchor. Search the exact URL and the exact name to recover public title/company/location signals.
3. Search for public/professional evidence outside LinkedIn where available: official company website, company pages, public directories, news, events, talks, interviews, product/service pages, regulatory/market context, and credible business sources.
4. Build a stronger P3 profile, P3 snapshot, and P3 card that explain who this person is, where they work, and how to approach them professionally.
5. Preserve known contact data from the CRM. Do not invent email or phone.

Rules:
- Do not infer private, sensitive, medical, political, religious, family, or psychological traits.
- P3 must be professional communication hypotheses, not personality claims.
- Use hypothesis language for uncertain analysis: "The profile suggests...", "This may indicate...", "A likely need is...", "This should be validated in conversation..."
- P3 snapshot labels must be consistent: One-Line Summary, Public Persona, Key Drivers, Thinking Style, Communication Preference, Do, Don't, Confidence, Ethical Note.
- The Don't/Avoid section must contain only practical outreach warnings. Put methodology or evidence limitations in Evidence Limitations or Ethical Note, never in Avoid.
- Include source URLs only when they are plausible public URLs found or strongly indicated by search results. Do not fabricate exact URLs.
- If evidence is weak, say exactly what is weak and provide better search queries.
- Do not put inferred placeholders like "Not publicly identified", "inferred role", or "unknown organization" inside lead.company, lead.jobTitle, or lead.location. Leave those fields empty unless public evidence supports them.
- Inferences may be described only in p3Snapshot, evidenceLimitations, or externalEvidenceSummary with low/medium confidence.
- Priority Score, Priority Level, Contact Category, Message Type, and Priority Action must follow the InoLead Priority Scoring & Ranking Guide exactly. Calculate the five components separately before setting the total score.
- Contact Category must be one of Client, Referrer, Investor, Partner, Advisor, Low Priority.
- Message Type must be one of Intro, Referral Offer, Investment Talk, Partnership, Follow-up, Meeting.
- Return valid JSON only.

JSON shape:
{
  "lead": {
    "name": "",
    "linkedinUrl": "",
    "email": "",
    "phone": "",
    "company": "",
    "jobTitle": "",
    "location": "",
    "contactCategory": "",
    "messageType": "",
    "platform": "",
    "priorityScore": 0,
    "priorityLevel": "",
    "priorityAction": ""
  },
  "priorityScoring": {
    "strategicAccess": 0,
    "relevanceToInoFamily": 0,
    "conversionPotential": 0,
    "seniorityCredibility": 0,
    "responseLikelihood": 0,
    "reason": ""
  },
  "externalSearchQueries": [],
  "externalEvidenceSummary": [{"claim":"","sourceType":"","url":"","confidence":""}],
  "p3Profile": "",
  "p3Snapshot": "",
  "p3Card": "",
  "confidence": "",
  "evidenceLimitations": ""
}

CRM lead:
${JSON.stringify(lead, null, 2).slice(0, 25000)}
`;
  return generateJson(prompt, { useSearch: true });
}

export async function generateB3Automation(input: any) {
  const standards = loadOperatingStandards();
  const prompt = `
Create the B3 layer for this InoLead workflow.

Operating standards:
${standards}

Use the lead identity, P3 profile, PDF text, and external evidence below.
Build business context, bottleneck hypotheses, B3 snapshot, and B3 card.

Rules:
- Keep B3 grounded in public/professional evidence.
- Use hypotheses when evidence is incomplete.
- Do not overfit to generic CRM/ERP/AI language.
- B3 must use these fields clearly: Business Context, Related Organizations, Industry, Market Country, Business Complexity, Complexity Signals, Likely Bottlenecks, Main Need Hypothesis, InoFamily Capability Match, Best Opportunity Angle, What Not To Offer First, Best CTA, Confidence, Reason.
- Keep the visible summary short and business-relevant.
- Return valid JSON only.

JSON shape:
{
  "b3Snapshot": "",
  "b3Card": "",
  "businessContext": "",
  "possibleBottlenecks": [],
  "needHypotheses": [],
  "confidence": "",
  "evidenceLimitations": ""
}

Input:
${JSON.stringify(input, null, 2).slice(0, 45000)}
`;
  return generateJson(prompt);
}

export async function generateOpportunityAutomation(input: any) {
  const standards = loadOperatingStandards();
  const prompt = `
Find InoFamily collaboration opportunities for this lead.

Operating standards:
${standards}

Use InoFamily positioning and the lead's P3/B3 context. Show concrete opportunities for consulting, investment, partnership, or client-side software collaboration where appropriate.

Rules:
- Prefer one practical first step over a broad pitch.
- Include what not to offer first.
- Answer clearly: Recommended Offer, Focus, Why It Fits, What To Avoid First, Next Step.
- Score opportunities from 0 to 100.
- inofitOffer must be readable in a CRM card: use 3-5 short bullets or short paragraphs, not markdown tables.
- Do not repeat "not publicly identified" rows inside inofitOffer. Put evidence gaps in confidence or whatNotToOffer.
- Return valid JSON only.

JSON shape:
{
  "opportunities": [
    {
      "id": "consulting",
      "type": "consulting",
      "title": "",
      "whyFit": "",
      "firstScope": "",
      "whatNotToOffer": "",
      "cta": "",
      "score": 0
    }
  ],
  "recommendedId": "",
  "inofitOffer": "",
  "confidence": ""
}

Input:
${JSON.stringify(input, null, 2).slice(0, 45000)}
`;
  return generateJson(prompt);
}

export async function generateSelectedOutreachAutomation(input: any) {
  const standards = loadOperatingStandards();
  const prompt = `
Write outreach for the selected InoFamily collaboration opportunity.

Operating standards:
${standards}

Rules:
- Respect salutation and word-choice rules.
- Avoid "I came across your profile and was impressed".
- Mention only 1-2 specific InoFamily capabilities.
- Include a clear 20-minute conversation CTA.
- Include this footer exactly:
Best regards,
HamidReza
Inofamily.com
Chamber@inofamily.com
WhatsApp: +989365162984
- Be specific, concise, ethical, and non-aggressive.
- Return valid JSON only.

JSON shape:
{
  "selectedType": "",
  "linkedin": "",
  "email": "",
  "whatsapp": "",
  "primaryChannel": "",
  "salutationChoice": "",
  "salutationReason": "",
  "outreachInternalNote": ""
}

Input:
${JSON.stringify(input, null, 2).slice(0, 45000)}
`;
  return generateJson(prompt);
}

async function generateJson(prompt: string, options: { useSearch?: boolean } = {}) {
  const ai = client();
  const configObj: any = { responseMimeType: "application/json" };
  if (options.useSearch) configObj.tools = [{ googleSearch: {} }];
  let response: any;
  try {
    response = await generateWithRetry(ai, {
      model: "gemini-2.5-flash",
      contents: prompt,
      config: configObj
    });
  } catch (error) {
    if (!options.useSearch || isQuotaError(error)) throw friendlyAiError(error);
    response = await generateWithRetry(ai, {
      model: "gemini-2.5-flash",
      contents: `${prompt}\n\nThe live Google Search tool was unavailable in this environment. Return the same JSON shape using only the supplied PDF text and include precise externalSearchQueries plus evidenceLimitations.`,
      config: { responseMimeType: "application/json" }
    });
  }
  const text = (response as any).text || "";
  return parseJsonOrRepair(ai, text);
}

async function parseJsonOrRepair(ai: GoogleGenAI, text: string) {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        return repairJson(ai, match[0]);
      }
    }
    return repairJson(ai, text);
  }
}

async function repairJson(ai: GoogleGenAI, brokenText: string) {
  const response = await generateWithRetry(ai, {
    model: "gemini-2.5-flash",
    contents: `
Repair the following malformed JSON into valid JSON.
Rules:
- Return valid JSON only, with no markdown fences and no explanation.
- Preserve all fields and content as much as possible.
- Escape quotes and newlines inside string values.
- If a field is unrecoverable, use an empty string, empty array, or empty object.

Malformed JSON/text:
${brokenText.slice(0, 60000)}
`,
    config: { responseMimeType: "application/json" }
  });
  const repaired = (response as any).text || "";
  try {
    return JSON.parse(repaired);
  } catch {
    const match = repaired.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Gemini returned malformed JSON and repair failed.");
    return JSON.parse(match[0]);
  }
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
  if (isQuotaError(error)) {
    return new Error("Gemini/Vertex quota is temporarily exhausted. Please wait a minute and retry this step; your workflow state is preserved.");
  }
  if (isGoogleCloudReauthError(error)) {
    return new Error(
      "Google Cloud / Vertex AI session expired. Please re-authenticate Google Cloud Application Default Credentials, then retry Create message."
    );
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
