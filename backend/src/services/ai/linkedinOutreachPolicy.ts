export type OutreachRelationshipType = "CUSTOMER" | "SALES_PARTNER" | "INVESTOR" | "STRATEGIC_ADVISOR";

export type RelationshipClassification = {
  relationshipType: OutreachRelationshipType | null;
  confidence: "high" | "medium" | "low" | "none";
  evidence: string;
  reviewRequired: boolean;
};

export const RELATIONSHIP_REVIEW_MESSAGE = "Relationship type needs review before outreach generation.";

const signature = `Best regards,
HamidReza

InoFamily.com
chamber@inofamily.com
WhatsApp: +98 936 516 2984`;

export function classifyOutreachRelationship(input: any): RelationshipClassification {
  const lead = input?.research?.lead || input?.lead || {};
  const explicit = [
    input?.relationshipType,
    input?.outreachPurpose,
    input?.selectedOpportunity?.relationshipType,
    input?.selectedOpportunity?.type,
    lead?.outreachPurpose,
    lead?.messageType,
    lead?.contactCategory
  ];
  const explicitMatch = firstMatch(explicit);
  if (explicitMatch) return result(explicitMatch, "high", "Explicit selected outreach purpose or stored outreach category.");

  const prioritySources: Array<[unknown, string, "medium" | "low"]> = [
    [input?.fit?.inofitOffer, "Lead Entry InoFit.", "medium"],
    [input?.selectedOpportunity, "Selected Opportunity InoFit.", "medium"],
    [input?.fit?.companyInofitOffer || input?.companyInofitOffer || input?.companyInofit, "Company InoFit.", "medium"],
    [input?.b3, "Verified B3 business evidence.", "low"]
  ];
  for (const [value, evidence, confidence] of prioritySources) {
    const match = relationshipFromText(flatten(value));
    if (match) return result(match, confidence, evidence);
  }
  return { relationshipType: null, confidence: "none", evidence: "No supported relationship purpose was found in selected outreach or InoFit evidence.", reviewRequired: true };
}

export function buildLinkedInOutreachPrompt(input: any, classification: RelationshipClassification, correction = "") {
  const relationship = classification.relationshipType;
  if (!relationship) throw new Error(RELATIONSHIP_REVIEW_MESSAGE);
  const offerRules = relationship === "CUSTOMER"
    ? "Briefly position InoFamily as a builder of customized business systems. Propose one company-specific system direction and a practical next step. A genuinely useful free activity may be offered, such as a System Fit Plan, Integration Blueprint, or CRM Workflow Review, but a free offer is optional. Use only relevant delivery advantages: customization, data transfer, first operational version under 30 days, no subscription/per-user licence, client-owned source/server, support, or future optimization."
    : relationship === "SALES_PARTNER"
      ? "Briefly state that InoFamily manages customized solution design and technical delivery. Propose a clear joint-opportunity or client-introduction collaboration direction and a practical CTA. A free sample deliverable may be offered only when it genuinely helps evaluate a real opportunity; it is not mandatory. Select only relevant partner value: rapid delivery, full customization, client ownership/non-subscription differentiation, or continued support. Do not invent commission, revenue share, exclusivity, territory, reseller margin, or formal status."
      : relationship === "INVESTOR"
        ? "Briefly position InoFamily through its rapid custom-system delivery model and client-owned source/infrastructure. Propose a relevant strategic growth, investment, or portfolio-support conversation. Select only relevant investor value: reduced recurring SaaS dependency, cross-industry or portfolio applicability, or long-term support. Do not force a free offer. Do not invent valuation, revenue, traction, ROI, funding needs, commitments, market size, or projections."
        : "Treat the lead as a potential strategic advisor, not a buyer, sales partner, or investor. Ask for a perspective on Oman market entry, sector prioritization, positioning feedback, procurement or market practices, suitable local partnerships, introductions to decision-makers, or suitable early customers. Use a guidance-oriented CTA and do not force a free offer. Do not imply a formal advisory role, compensation, commitment, partnership, or introduction that has not been offered.";
  return `
Create exactly one complete, copy-ready LinkedIn outreach message for InoFamily.

INTERNAL CLASSIFICATION — NEVER SHOW THIS ANALYSIS:
relationship_type: ${relationship}
relationship_confidence: ${classification.confidence}
relationship_evidence: ${classification.evidence}

Factual boundaries:
- Use only supplied B3, Company InoFit, Lead Entry InoFit, Opportunity InoFit, selected outreach proposal, and source evidence.
- Use P3 silently only for tone, English level, formality, technical depth, likely authority, CTA, length, vocabulary, and communication style.
- Never mention, praise, summarize, paraphrase, or generalize the lead's title, role, profession, experience, education, skills, responsibilities, career history, management style, or LinkedIn summary.
- Never restate the company profile, history, locations, markets, sectors, services, description, or facts the lead already knows.
- Never assume an unverified problem. Add a new company-led, solution-led practical direction.
- Do not mix CUSTOMER, SALES_PARTNER, INVESTOR, and STRATEGIC_ADVISOR objectives.

Relationship-specific direction:
${offerRules}

Message rules:
- Return one LinkedIn message only. Never return Message 1, Message 2, options, alternatives, analysis, scores, notes, or raw JSON inside the linkedin field.
- Use short paragraphs and clear B1–B2 business English by default for Oman-based leads.
- Start with: Hi [First Name],
- Never open by describing the lead's role, experience, background, title, profession, or company profile.
- Forbidden patterns include: As the CEO of; Given your experience; Your background in; In your role as; Your focus on; Property consultants often; Investors usually look for; Business development leaders need; Managing multiple clients can.
- A free offer is optional, never mandatory. Use it only when a real free activity is suitable for the selected relationship.
- The exact phrase “As a free first step...” may appear zero or one time. When a free activity is offered, introduce it with that exact phrase.
- Do not force a free offer for INVESTOR, STRATEGIC_ADVISOR, market-entry guidance, introductions, feedback, or relationship-building outreach.
- Do not use any other free emphasis such as at no cost, free of charge, completely free, no payment required, with no commitment, without any cost, free consultation, free discovery call, or free demo.
- No sentence may begin with “If” (including “If useful”, “If relevant”, or similar wording).
- Use a relationship-matched short-call CTA.
- Preferred length: 110–160 words including signature. Hard maximum: 180 words including signature.
- End with this exact complete signature:
${signature}

Return valid JSON only with this shape:
{
  "selectedType": "${relationship}",
  "relationshipType": "${relationship}",
  "relationshipConfidence": "${classification.confidence}",
  "relationshipEvidence": "${classification.evidence}",
  "linkedin": "",
  "email": "",
  "whatsapp": "",
  "primaryChannel": "linkedin",
  "salutationChoice": "",
  "salutationReason": "",
  "outreachInternalNote": ""
}

Input context:
${JSON.stringify(input, null, 2).slice(0, 45000)}
${correction ? `\nThe previous draft failed deterministic policy review. Correct every item and return a fresh single message:\n${correction}` : ""}
`;
}

export function inspectLinkedInOutreach(message: string, relationshipType?: OutreachRelationshipType | null) {
  const content = String(message || "").trim();
  const blocked: string[] = [];
  const hardBlocked: string[] = [];
  const warnings: string[] = [];
  if (!/^Hi\s+[^,\n]+,\s*/i.test(content)) blocked.push("LinkedIn outreach must begin with a direct Hi [First Name], greeting.");
  const freeCount = (content.match(/As a free first step\.\.\./g) || []).length;
  if (freeCount > 1) blocked.push('“As a free first step...” may appear no more than once.');
  const alternateFreeOffer = /\b(?:as a free first step(?!\.\.\.)|at no cost|free of charge|completely free|no payment required|with no commitment|without any cost|free consultation|free discovery call|free demo)\b/i.test(content);
  if (alternateFreeOffer) blocked.push('A free activity is optional, but when offered it must use the exact phrase “As a free first step...”.');
  if (/\bMessage\s*[12]\b|\b(?:Option|Version)\s*[12]\b/i.test(content)) blocked.push("Only one outreach version is allowed; Message 1/Message 2 or alternatives were detected.");
  const greetingCount = (content.match(/^\s*(?:Hi|Hello|Dear)\s+[^,\n]+[,،]/gim) || []).length;
  const signatureCount = (content.match(/^Best regards,\s*$/gim) || []).length;
  if (greetingCount > 1 || signatureCount > 1) blocked.push("More than one outreach message appears to be present.");
  if (/(?:^|[.!?]\s+|\n+)\s*If\b/i.test(content)) blocked.push('No sentence may begin with “If”.');
  if (/^\s*(?:As the CEO of|Given your experience|Your background in|In your role as|Your focus on|Property consultants often|Investors usually look for|Business development leaders need|Managing multiple clients can)/i.test(afterGreeting(content))) {
    blocked.push("The opening describes or generalizes the lead role, experience, or profile.");
  }
  if (/^\s*(?:Your company is|Your organization is|As a leading|Your company has|Your organization has)/i.test(afterGreeting(content))) {
    blocked.push("The opening restates or praises the company profile instead of adding a practical direction.");
  }
  if (/^\s*[\[{]|relationship[_ ]type|relationship[_ ]confidence|classification notes?|outreach analysis/i.test(content)) {
    const reason = "Raw JSON or internal classification notes are not allowed in the visible message.";
    blocked.push(reason); hardBlocked.push(reason);
  }
  const words = wordCount(content);
  if (words > 180) blocked.push("LinkedIn outreach exceeds the 180-word hard maximum including signature.");
  else if (words < 110 || words > 160) warnings.push("LinkedIn outreach should preferably stay within 110–160 words including signature.");
  if (!content.includes(signature)) warnings.push("The complete InoFamily signature is missing or does not match the required format.");
  const visibleBody = content.split("Best regards,")[0];
  if (!/\bInoFamily\b/i.test(visibleBody)) warnings.push("The message body is missing a concise InoFamily capability or value proposition.");
  const customer = /\b(?:implement for your (?:team|company)|your (?:crm|workflow|operations system)|system fit plan for your|integration blueprint for your)\b/i.test(content);
  const partner = /\b(?:sales partner|sales partnership|channel partner|referral|partner opportunity|joint opportunity|reseller)\b/i.test(content);
  const investor = /\b(?:investor|investment|portfolio compan|investment fit|growth brief)\b/i.test(content);
  const advisor = /\b(?:strategic advisor|market[- ]entry|your (?:guidance|recommendations?)|sector priorit|procurement practices?|suitable local partnerships?|early customers?)\b/i.test(content);
  if ([customer, partner, investor, advisor].filter(Boolean).length > 1) blocked.push("Customer, sales-partner, investor, and strategic-advisor objectives appear to be mixed.");
  if (relationshipType === "CUSTOMER" && (partner || investor || advisor)) warnings.push("The message may drift away from the selected CUSTOMER objective.");
  if (relationshipType === "SALES_PARTNER" && (customer || investor || advisor)) warnings.push("The message may drift away from the selected SALES_PARTNER objective.");
  if (relationshipType === "INVESTOR" && (customer || partner || advisor)) warnings.push("The message may drift away from the selected INVESTOR objective.");
  if (relationshipType === "STRATEGIC_ADVISOR" && (customer || partner || investor)) warnings.push("The message may drift away from the selected STRATEGIC_ADVISOR objective.");
  const policyIssues = unique(blocked.filter((item) => !hardBlocked.includes(item)));
  return { blocked: unique(blocked), hardBlocked: unique(hardBlocked), policyIssues,
    reviewWarnings: unique([...policyIssues, ...warnings]), warnings: unique(warnings), wordCount: words, freePhraseCount: freeCount };
}

function firstMatch(values: unknown[]) {
  for (const value of values) { const match = relationshipFromText(flatten(value)); if (match) return match; }
  return null;
}

function relationshipFromText(value: string): OutreachRelationshipType | null {
  const text = value.toLowerCase().replace(/[_-]+/g, " ");
  if (!text) return null;
  if (/\b(?:strategic advisor|strategic advisory|market[- ]entry|market guidance|sector prioritization|positioning feedback|procurement practices?|local partnership guidance|introductions? to decision[- ]makers|suitable early customers?)\b/.test(text)) return "STRATEGIC_ADVISOR";
  if (/\b(?:investor|investment|portfolio|venture capital|funding|strategic growth)\b/.test(text)) return "INVESTOR";
  if (/\b(?:sales partner|sales partnership|partner|partnership|referral|referrer|channel partner|client introduction|business cooperation)\b/.test(text)) return "SALES_PARTNER";
  if (/\b(?:customer|client|buyer|direct sale|system implementation|workflow review|integration blueprint|crm|customer portal|operations system)\b/.test(text)) return "CUSTOMER";
  return null;
}

function flatten(value: unknown): string {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return value.map(flatten).join(" ");
  if (typeof value === "object") return Object.entries(value as Record<string, unknown>)
    .filter(([key]) => !/jobTitle|role|experience|education|skills|linkedin/i.test(key)).map(([, item]) => flatten(item)).join(" ");
  return String(value);
}

function result(relationshipType: OutreachRelationshipType, confidence: "high" | "medium" | "low", evidence: string): RelationshipClassification {
  return { relationshipType, confidence, evidence, reviewRequired: false };
}
function afterGreeting(value: string) { return value.replace(/^\s*(?:Hi|Hello|Dear)\s+[^,\n]+[,،]?\s*/i, ""); }
function wordCount(value: string) { return value.split(/\s+/).filter(Boolean).length; }
function unique(values: string[]) { return [...new Set(values)]; }
