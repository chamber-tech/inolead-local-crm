export type IntelligenceKind = "leadP3" | "companyB3" | "leadInofit" | "companyInofit" | "conversationContext";

export type IntelligenceSection = { key: string; title: string; body: string };

export type WidgetPreview = {
  state: "ready" | "needs_review";
  summary: string;
  bullets: string[];
  reason?: string;
};

const intelligenceSchemas: Record<IntelligenceKind, Array<{ key: string; title: string; aliases: string[] }>> = {
  leadP3: [
    field("executiveSummary", "Executive Summary", ["one-line summary", "summary", "public persona"]),
    field("roleRelevance", "Role Relevance", ["role", "where they work", "professional context"]),
    field("likelyPriorities", "Likely Priorities", ["key drivers", "priorities", "drivers"]),
    field("painsOrTriggers", "Pains or Triggers", ["pain", "trigger", "need hypothesis"]),
    field("communicationStyle", "Communication Style", ["communication preference", "thinking style"]),
    field("objectionsRisks", "Objections / Risks", ["risk", "objection", "don't", "avoid"]),
    field("recommendedAngle", "Recommended Angle", ["best opening angle", "angle", "priority action"]),
    field("doSay", "Do Say", ["do"]),
    field("avoidSaying", "Avoid Saying", ["avoid", "don't", "what not to say"]),
    field("nextBestAction", "Next Best Action", ["best cta", "next action", "cta"]),
    field("evidenceConfidence", "Evidence & Confidence", ["confidence", "evidence", "limitations", "ethical note"])
  ],
  companyB3: [
    field("executiveSummary", "Executive Summary", ["summary"]),
    field("businessContext", "Business Context", ["context"]),
    field("complexitySignals", "Complexity Signals", ["business complexity", "signals"]),
    field("likelyBottlenecks", "Likely Bottlenecks", ["bottleneck"]),
    field("strategicInitiatives", "Strategic Initiatives", ["initiative", "market", "industry"]),
    field("buyingCommitteeHypothesis", "Buying Committee Hypothesis", ["buying committee", "stakeholder", "related organizations"]),
    field("opportunityHypothesis", "Opportunity Hypothesis", ["main need hypothesis", "best opportunity angle", "need hypothesis"]),
    field("recommendedOfferPath", "Recommended Offer Path", ["capability match", "offer path", "what to offer"]),
    field("risks", "Risks", ["what not to offer first", "risk"]),
    field("nextBestAction", "Next Best Action", ["best cta", "next action", "cta"]),
    field("evidenceConfidence", "Evidence & Confidence", ["confidence", "evidence", "reason", "limitations"])
  ],
  leadInofit: [
    field("entryFitSummary", "Entry Fit Summary", ["summary", "recommended offer"]),
    field("whyThisLead", "Why This Lead", ["why fit", "lead"]),
    field("companyNeedMatched", "Company Need Matched", ["need", "company"]),
    field("offerAngle", "Offer Angle", ["focus", "offer"]),
    field("firstMessageAngle", "First Message Angle", ["message", "cta", "next step"]),
    field("requiredProof", "Required Proof", ["proof", "evidence"]),
    field("risks", "Risks", ["what to avoid", "what not to offer", "risk"]),
    field("nextBestAction", "Next Best Action", ["next action", "next step", "cta"]),
    field("confidence", "Confidence", ["confidence"])
  ],
  companyInofit: [
    field("fitSummary", "Fit Summary", ["summary"]),
    field("bestOfferPath", "Best Offer Path", ["offer path", "recommended offer"]),
    field("businessValue", "Business Value", ["value", "why fit"]),
    field("implementationPath", "Implementation Path", ["implementation", "first scope"]),
    field("decisionRisks", "Decision Risks", ["risk", "what not to offer"]),
    field("proofNeeded", "Proof Needed", ["proof", "evidence"]),
    field("nextBestAction", "Next Best Action", ["next action", "next step", "cta"]),
    field("confidence", "Confidence", ["confidence"])
  ],
  conversationContext: [
    field("currentStage", "Current Stage", ["stage", "status"]),
    field("whyThisLeadMatters", "Why This Lead Matters", ["why this lead", "why matters"]),
    field("accountContext", "Account Context", ["company", "business context", "account"]),
    field("bestMessageAngle", "Best Message Angle", ["angle", "best opening angle"]),
    field("risksInMessage", "Risks in Message", ["risk", "avoid", "objection"]),
    field("recommendedTone", "Recommended Tone", ["tone", "communication style"]),
    field("missingIntelligence", "Missing Intelligence", ["missing", "gap"]),
    field("nextBestAction", "Next Best Action", ["next action", "cta"])
  ]
};

export function plain(value?: unknown, fallback = "Not available") {
  const text = toReadableText(value)
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s*/gm, "")
    .replace(/[*_`>|]/g, "")
    .replace(/\[object Object\]/gi, " ")
    .replace(/^\s*[-+]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  return text || fallback;
}

export function short(value?: unknown, max = 190, fallback = "Not available") {
  const text = plain(value, fallback);
  return text.length > max ? `${text.slice(0, max - 1).trim()}…` : text;
}

export function confidenceLabel(value?: unknown) {
  const label = short(value, 28, "Current");
  return label.length > 24 || /[{\[]|\b(reason|evidence|limitation|language)\b/i.test(label) ? "Legacy cache" : label;
}

export function widgetPreview(value?: unknown, options: { maxSentence?: number; maxBullets?: number } = {}): WidgetPreview {
  const maxSentence = options.maxSentence || 190;
  const maxBullets = options.maxBullets ?? 3;
  const text = plain(value, "").trim();
  if (!text) return needsReview("No reviewed content is available for this decision field.");
  if (/\[object Object\]|```|^\s*[\[{]/i.test(text)) return needsReview("The cached format needs review before it can be shown here.");
  if (/[\u0600-\u06ff]/.test(text)) return needsReview("Legacy or mixed-language intelligence needs an English review.");

  const segments = text
    .split(/(?<=[.!?])\s+|\s*[;|•]\s*|\s+[-–—]\s+/)
    .map((item) => item.replace(/^\s*[-+•]\s*/, "").trim())
    .filter((item) => item.length >= 8 && item.length <= maxSentence && /[A-Za-z]/.test(item))
    .map(completeSentence);
  const unique = [...new Set(segments)];

  if (text.length <= maxSentence && /[A-Za-z]/.test(text)) {
    return { state: "ready", summary: completeSentence(text), bullets: [] };
  }
  if (!unique.length) return needsReview("The cached text is too long or unstructured for a reliable preview.");
  if (unique.length === 1 || maxBullets === 0) return { state: "ready", summary: unique[0], bullets: [] };
  return { state: "ready", summary: "", bullets: unique.slice(0, maxBullets) };
}

export function sections(value?: unknown) {
  const raw = toReadableText(value).replace(/\r/g, "");
  const headings = [...raw.matchAll(/^#{1,6}\s+(.+)$/gm)];
  if (!headings.length) return [{ title: "Summary", body: plain(raw, "") }];
  return headings.slice(0, 12).map((match, index) => {
    const start = (match.index || 0) + match[0].length;
    const end = headings[index + 1]?.index ?? raw.length;
    return { title: plain(match[1]), body: plain(raw.slice(start, end), "") };
  }).filter((item) => item.body !== "Not available");
}

export function intelligenceSections(value: unknown, kind: IntelligenceKind, options: { fallback?: string; maxSections?: number } = {}): IntelligenceSection[] {
  const schema = intelligenceSchemas[kind];
  const parsed = parseMaybeJson(value);
  const rawSections = sections(parsed);
  const byKey = parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  const built = schema.map((spec) => {
    const direct = byKey[spec.key] ?? byKey[spec.title] ?? byKey[camelToSnake(spec.key)];
    const matched = rawSections.find((item) => sectionMatches(item.title, spec));
    return { key: spec.key, title: spec.title, body: plain(direct ?? matched?.body, "") };
  }).filter((item) => item.body);
  if (built.length) {
    const extras = rawSections
      .filter((item) => item.body && item.body !== "Not available" && !built.some((known) => normalizeLabel(known.body).slice(0, 120) === normalizeLabel(item.body).slice(0, 120)))
      .map((item, index) => ({ key: `legacy-extra-${index}`, title: item.title, body: item.body }));
    const combined = [...built, ...extras];
    return combined.slice(0, options.maxSections || combined.length);
  }
  const fallback = sections(parsed).filter((item) => item.body !== "Not available").slice(0, options.maxSections || 8);
  if (fallback.length) return fallback.map((item, index) => ({ key: `legacy-${index}`, title: item.title, body: item.body }));
  return [{ key: "empty", title: "Not available", body: options.fallback || "No reviewed intelligence is available yet." }];
}

export function initials(name?: string) {
  return String(name || "Lead").split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

function field(key: string, title: string, aliases: string[]) {
  return { key, title, aliases };
}

function sectionMatches(title: string, spec: { key: string; title: string; aliases: string[] }) {
  const normalized = normalizeLabel(title);
  return normalizeLabel(spec.title) === normalized || spec.aliases.some((alias) => normalized.includes(normalizeLabel(alias)) || normalizeLabel(alias).includes(normalized));
}

function normalizeLabel(value: string) {
  return plain(value, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function parseMaybeJson(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const text = value.trim();
  if (!/^[\[{]/.test(text)) return value;
  try { return JSON.parse(text); } catch { return value; }
}

function toReadableText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(toReadableText).filter(Boolean).join("\n");
  if (typeof value === "object") {
    return Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== null && item !== undefined && toReadableText(item).trim())
      .map(([key, item]) => `## ${humanizeKey(key)}\n${toReadableText(item)}`)
      .join("\n\n");
  }
  return "";
}

function humanizeKey(value: string) {
  return value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").replace(/^./, (letter) => letter.toUpperCase());
}

function camelToSnake(value: string) {
  return value.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`);
}

function completeSentence(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

function needsReview(reason: string): WidgetPreview {
  return { state: "needs_review", summary: "Needs review", bullets: [], reason };
}
