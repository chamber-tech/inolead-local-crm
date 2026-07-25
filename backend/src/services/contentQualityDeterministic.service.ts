import { createHash } from "node:crypto";
import type { QualityStatus } from "../db/repositories/contentQualityChecks.repo";
import { inspectLinkedInOutreach } from "./ai/linkedinOutreachPolicy";

export type ContentQualityInput = {
  contentType: string;
  entityType: string;
  entityId: number;
  relatedContentId?: number | null;
  content: string;
  channel?: string;
  sourceFacts?: Record<string, any>;
  controls?: Record<string, any>;
};

export type ContentQualityResult = {
  contentType: string;
  entityType: string;
  entityId: number;
  relatedContentId?: number | null;
  contentHash: string;
  status: QualityStatus;
  score: number;
  issues: string[];
  warnings: string[];
  suggestions: string[];
  blockedReasons: string[];
  confidence: string;
  checkedBy: "deterministic";
  metadata: Record<string, unknown>;
};

const outreachTypes = new Set(["outreach_message", "suggested_reply", "follow_up_message"]);
const intelligenceTypes = new Set(["p3_profile", "b3_profile", "lead_inofit", "company_inofit", "decision_brief", "conversation_context"]);

export function runDeterministicContentQuality(input: ContentQualityInput): ContentQualityResult {
  const content = String(input.content || "").trim();
  const issues: string[] = [];
  const warnings: string[] = [];
  const suggestions: string[] = [];
  const blockedReasons: string[] = [];
  const facts = input.sourceFacts || {};
  const controls = input.controls || {};
  const isOutreach = outreachTypes.has(input.contentType);

  if (!content) blockedReasons.push("Content is empty.");
  if (/\[object Object\]/i.test(content)) blockedReasons.push("Content contains [object Object] and cannot be reviewed safely.");
  if (looksLikeRawJson(content)) blockedReasons.push("Content appears to be raw JSON rather than readable content.");
  if (containsSecretOrLocalPath(content)) blockedReasons.push("Content may expose a secret, token, environment file, or local filesystem path.");
  if (/\{\{[^}]+\}\}|\[\s*(?:todo|insert|placeholder)[^\]]*\]|lorem ipsum|<[^>]*(?:name|company|date)[^>]*>/i.test(content)) {
    blockedReasons.push("Unresolved placeholder text is present.");
  }
  if (controls.autoSend === true) blockedReasons.push("Auto-send is not permitted.");

  const prices = content.match(/(?:\$|€|£|OMR|USD|EUR|GBP|ریال|تومان)\s*\d[\d,.]*/gi) || [];
  if (prices.length && !facts.pricingSupplied) (isOutreach ? warnings : blockedReasons).push("Pricing appears without a user-supplied pricing source.");
  checkUnsupportedContacts(content, facts, blockedReasons);

  if (/\b(?:as we discussed|following our (?:call|meeting)|great speaking with you again|as agreed)\b/i.test(content) && !facts.priorRelationship) {
    (isOutreach ? warnings : blockedReasons).push("The content implies a prior relationship that is not confirmed.");
  }
  if (/\b(?:our meeting is confirmed|see you at our meeting|our scheduled meeting)\b/i.test(content) && !facts.meetingConfirmed) {
    (isOutreach ? warnings : blockedReasons).push("The content implies a confirmed meeting without supporting evidence.");
  }
  if (/\b(?:guaranteed|100% success|best in the world|always delivers|risk[- ]free|number one)\b/i.test(content)) {
    warnings.push("Potential unsupported or absolute claim detected.");
  }

  if (outreachTypes.has(input.contentType)) validateOutreach(input, content, issues, warnings, suggestions, blockedReasons);
  if (intelligenceTypes.has(input.contentType)) validateStructuredIntelligence(content, warnings, suggestions);
  if (input.contentType === "captured_reply_summary") validateReplySummary(content, facts, warnings, suggestions, blockedReasons);
  if (input.contentType === "p3_profile") validateP3(content, warnings, suggestions);
  if (input.contentType === "b3_profile") validateB3(content, facts, warnings, suggestions);
  if (["lead_inofit", "company_inofit"].includes(input.contentType)) validateInoFit(content, facts, warnings, suggestions);
  if (input.contentType === "meeting_summary") validateMeetingSummary(content, warnings, suggestions);
  if (input.contentType === "meeting_brief") validateMeetingBrief(content, warnings, suggestions, blockedReasons);
  if (["proposal", "presentation_deck", "sales_artifact"].includes(input.contentType)) validateSalesArtifact(content, facts, warnings, suggestions, blockedReasons);

  const status: QualityStatus = blockedReasons.length ? "blocked" : issues.length || warnings.length ? "warning" : "passed";
  const score = Math.max(0, Math.min(100, 100 - blockedReasons.length * 35 - issues.length * 12 - warnings.length * 7));
  return { contentType: input.contentType, entityType: input.entityType, entityId: input.entityId,
    relatedContentId: input.relatedContentId, contentHash: hashContent(content), status, score,
    issues: unique(issues), warnings: unique(warnings), suggestions: unique(suggestions),
    blockedReasons: unique(blockedReasons), confidence: "high", checkedBy: "deterministic",
    metadata: { channel: input.channel || "", wordCount: wordCount(content), ruleVersion: "quality-gate-v3-optional-free-offer",
      hardSafetyBlock: blockedReasons.length > 0, overrideable: blockedReasons.length === 0 && (issues.length > 0 || warnings.length > 0) } };
}

export function hashContent(content: string) {
  return createHash("sha256").update(String(content || "").trim()).digest("hex");
}

function validateOutreach(input: ContentQualityInput, content: string, issues: string[], warnings: string[], suggestions: string[], blocked: string[]) {
  const facts = input.sourceFacts || {};
  const opening = content.slice(0, 180);
  if (!/\b(?:hi|hello|dear|good (?:morning|afternoon)|سلام|درود)\b/i.test(opening)) {
    issues.push("No natural opener was detected."); suggestions.push("Add a concise, channel-appropriate greeting.");
  }
  const personalizationTokens = [facts.leadName].filter(Boolean)
    .flatMap((value: string) => value.toLowerCase().split(/\s+/).filter((token) => token.length > 4));
  if (personalizationTokens.length && !personalizationTokens.some((token: string) => content.toLowerCase().includes(token))) {
    issues.push("No supported personalization signal was detected."); suggestions.push("Use the verified lead name or a relevant solution direction without restating the lead or company profile.");
  }
  if (!/\b(?:call|conversation|meeting|discuss|explore|available|interested|open to|next step|reply|let me know)\b|گفتگو|جلسه|بررسی|پاسخ/i.test(content)) {
    issues.push("The message has no clear CTA or next step."); suggestions.push("Add one clear, low-friction next step.");
  }
  const maxWords = input.channel === "whatsapp" ? 110 : input.channel === "linkedin" ? input.contentType === "outreach_message" ? 180 : 150 : input.channel === "email" ? 220 : 220;
  if (wordCount(content) > maxWords) warnings.push(`The message is too long for ${input.channel || "the selected channel"}.`);
  if (wordCount(content) < 18) warnings.push("The message may be too short to establish relevance and a next step.");
  if (input.contentType === "outreach_message" && input.channel === "linkedin") {
    const policyReview = inspectLinkedInOutreach(content, facts.relationshipType);
    blocked.push(...policyReview.hardBlocked);
    warnings.push(...policyReview.reviewWarnings);
  }
  if (/\b(?:act now|urgent response|required immediately|you must|last chance|final warning)\b/i.test(content)) {
    issues.push("The tone may be overly aggressive."); suggestions.push("Use a calm, optional, and collaborative CTA.");
  }
  if (/\b(?:I know you|we both know|I have followed you for years|your recent expansion|your latest initiative)\b/i.test(content) && !facts.hasSourceEvidence) {
    warnings.push("A familiarity or company-fact claim may lack source evidence.");
  }
  if (input.channel === "linkedin" || input.channel === "whatsapp") {
    if (input.controls?.deliveryMode && input.controls.deliveryMode !== "copy_only") blocked.push(`${input.channel} must remain a copy-only workflow.`);
  }
  if (input.channel === "email" && input.controls?.deliveryMode && input.controls.deliveryMode !== "confirmation_only") {
    blocked.push("Gmail delivery must remain confirmation-only.");
  }
}

function validateReplySummary(content: string, facts: Record<string, any>, warnings: string[], suggestions: string[], blocked: string[]) {
  const source = String(facts.sourceText || "").trim();
  if (!source) { warnings.push("Captured reply source text is missing, so summary fidelity cannot be verified."); return; }
  const sourceLower = source.toLowerCase();
  if (/meeting|proposal|presentation|budget|buy|purchase|جلسه|پیشنهاد|خرید/i.test(content) &&
      !/meeting|proposal|presentation|budget|buy|purchase|جلسه|پیشنهاد|خرید/i.test(sourceLower)) {
    blocked.push("The summary overstates commercial intent not present in the captured reply.");
  }
  if (/\b(?:maybe|might|perhaps|consider|not sure|possibly)\b|شاید|احتمال/i.test(sourceLower) &&
      !/uncertain|possible|may|might|احتمال|نامشخص/i.test(content)) {
    warnings.push("Uncertain intent in the reply is not labeled as uncertain in the summary.");
    suggestions.push("Use hypothesis language and keep the next action provisional.");
  }
}

function validateP3(content: string, warnings: string[], suggestions: string[]) {
  if (!/public|professional|evidence|profile suggests|may indicate|عمومی|حرفه‌ای|شواهد|احتمال/i.test(content)) warnings.push("P3 lacks explicit public-data or hypothesis framing.");
  if (/\b(?:definitely is|certainly is|hidden personality|psychologically|diagnosis)\b|قطعاً|شخصیت پنهان|تشخیص روان/i.test(content)) warnings.push("P3 may contain definitive or sensitive personality claims.");
  if (!/confidence|limitation|اطمینان|محدودیت/i.test(content)) suggestions.push("Add a confidence or evidence-limitation note.");
}

function validateB3(content: string, facts: Record<string, any>, warnings: string[], suggestions: string[]) {
  if (!facts.hasSourceEvidence) warnings.push("Company B3 has no confirmed source-evidence signal.");
  if (facts.isStale) warnings.push("Company evidence may be stale.");
  if (!/company|business|organization|شرکت|کسب‌وکار|سازمان/i.test(content)) suggestions.push("Separate company context clearly from lead-level observations.");
  if (!/may|likely|hypothesis|inference|احتمال|فرض|برداشت/i.test(content)) suggestions.push("Mark unsupported fit claims as inference.");
}

function validateInoFit(content: string, facts: Record<string, any>, warnings: string[], suggestions: string[]) {
  if (!facts.confidence && !/confidence|اطمینان/i.test(content)) warnings.push("InoFit confidence is missing.");
  if (!/because|rationale|reason|fit|دلیل|تناسب/i.test(content)) suggestions.push("Add a concise score or fit rationale.");
  if (/\b\d{2,3}(?:\.\d+)?%\b/.test(content) && !facts.hasSourceEvidence) warnings.push("Precise fit percentage may be unsupported by evidence.");
}

function validateStructuredIntelligence(content: string, warnings: string[], suggestions: string[]) {
  if (hasPersian(content) && /[a-z]{4,}/i.test(content)) {
    warnings.push("Intelligence content appears to mix Persian and English. New intelligence should be professional English unless translation is explicitly requested.");
  }
  if (!/next (?:best )?action|next step|cta|recommended action/i.test(content)) {
    suggestions.push("Add a clear next action so the intelligence is decision-oriented.");
  }
  if (wordCount(content) > 650 && !/^#{1,6}\s+/m.test(content) && !/\n\s*(?:[-*]|\d+\.)\s+/.test(content)) {
    warnings.push("Intelligence content is long and unstructured; split it into named sections.");
  }
}

function validateMeetingSummary(content: string, warnings: string[], suggestions: string[]) {
  if (!/meeting|met|discussion|جلسه|گفتگو/i.test(content)) warnings.push("Meeting summary does not clearly identify a completed meeting context.");
  if (!/action|next step|owner|deadline|اقدام|قدم بعد|مسئول/i.test(content)) suggestions.push("Separate action items and next steps from the narrative summary.");
  if (/\b(?:agreed|confirmed|committed)\b|توافق شد|قطعی شد/i.test(content) && !/according to|noted in|طبق|براساس/i.test(content)) warnings.push("Confirmed outcomes should be tied to meeting evidence.");
}

function validateMeetingBrief(content: string, warnings: string[], suggestions: string[], blocked: string[]) {
  if (!/meeting objective|objective:/i.test(content)) blocked.push("Meeting brief is missing a clear objective.");
  if (!/recommended agenda|agenda:/i.test(content)) blocked.push("Meeting brief is missing a reviewable agenda.");
  if (!/questions? to ask|key questions?/i.test(content)) warnings.push("Meeting brief should include questions to ask.");
  if (!/suggested next step|next step after meeting|desired outcome/i.test(content)) suggestions.push("Add a clear suggested next step.");
}

function validateSalesArtifact(content: string, facts: Record<string, any>, warnings: string[], suggestions: string[], blocked: string[]) {
  if (!facts.intendedAudience) blocked.push("The artifact is missing an intended relationship audience.");
  if (!/next step|contact|approve|review|قدم بعد|تماس|تایید|بررسی/i.test(content)) suggestions.push("Add a clear next step.");
  if (/case study|client result|revenue increase|مطالعه موردی|افزایش درآمد/i.test(content) && !facts.hasSourceEvidence) warnings.push("Case-study or metric claims need supporting evidence.");
  if ((/logo|brand|palette|visual|لوگو|برند|رنگ/i.test(content) || facts.visualExport) && !facts.brandAssetsAvailable) warnings.push("Visual export may need verified logo and color assets.");
  if (/\b(?:guaranteed ROI|guaranteed return)\b/i.test(content)) blocked.push("Guaranteed commercial outcomes are not supported.");
  if (/\b(?:valuation|revenue|traction|funding requirement|commission|revenue share|exclusivity|reseller terms?|territory rights?)\b/i.test(content)) {
    blocked.push("Unsupported financial, partnership, or commercial terms are present.");
  }
  const customer = /\b(?:client-owned|customer system|system implementation|target workflow)\b/i.test(content);
  const partner = /\b(?:sales partner|client introduction|partner opportunity|collaboration test)\b/i.test(content);
  const investor = /\b(?:investor|investment|portfolio compan|strategic growth)\b/i.test(content);
  if ([customer, partner, investor].filter(Boolean).length > 1 && !/portfolio systems opportunity/i.test(content)) blocked.push("Customer, sales-partner, and investor objectives appear to be mixed.");
  if (facts.relationshipType === "CUSTOMER" && (partner || investor)) blocked.push("The artifact mixes partner or investor objectives into a customer artifact.");
  if (facts.relationshipType === "SALES_PARTNER" && investor) blocked.push("The artifact mixes investor objectives into a sales-partner artifact.");
  if (facts.relationshipType === "INVESTOR" && partner) blocked.push("The artifact mixes sales-partner objectives into an investor artifact.");
}

function checkUnsupportedContacts(content: string, facts: Record<string, any>, blocked: string[]) {
  const emails = content.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const knownEmails = (facts.knownEmails || []).map((value: string) => value.toLowerCase());
  if (emails.some((email) => !knownEmails.includes(email.toLowerCase()) && !/@inofamily\.com$/i.test(email))) blocked.push("An email address is not present in the supplied source facts.");
  const phoneScan = content.replace(/\b\d{4}-\d{2}-\d{2}\b/g, "").replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, "");
  const phones = phoneScan.match(/\+?\d[\d\s()-]{7,}\d/g) || [];
  const knownPhones = (facts.knownPhones || []).map(normalizePhone);
  if (phones.some((phone) => !knownPhones.includes(normalizePhone(phone)) && normalizePhone(phone) !== "989365162984")) blocked.push("A phone number is not present in the supplied source facts.");
}

function looksLikeRawJson(content: string) {
  if (!content.startsWith("{") && !content.startsWith("[")) return false;
  try { const parsed = JSON.parse(content); return Boolean(parsed && typeof parsed === "object"); } catch { return /^\s*[\[{]\s*"?\w+"?\s*:/s.test(content); }
}
function containsSecretOrLocalPath(content: string) {
  return /(?:^|\s)(?:authorization\s*:\s*bearer\s+\S+|(?:api[_-]?key|access[_-]?token|client[_-]?secret|private[_-]?key)\s*[:=]\s*\S+|\.env(?:\.local)?\b|\/(?:Users|home)\/[^\s/]+\/|[A-Za-z]:\\Users\\[^\s\\]+\\)/i.test(content);
}
function hasPersian(content: string) { return /[\u0600-\u06FF]/.test(content); }
function normalizePhone(value: string) { return String(value || "").replace(/\D/g, ""); }
function wordCount(value: string) { return value ? value.split(/\s+/).filter(Boolean).length : 0; }
function unique(values: string[]) { return [...new Set(values)]; }
