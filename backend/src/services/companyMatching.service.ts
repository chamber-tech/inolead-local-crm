import { companiesRepo, type CompanyRecord } from "../db/repositories/companies.repo";
import { companyMatchCandidatesRepo } from "../db/repositories/companyMatchCandidates.repo";
import { normalizeCompanyName } from "../db/accountBasedMigration";
import { db } from "../db";

export type CompanyMatchInput = {
  leadId?: number;
  companyName?: string;
  website?: string;
  email?: string;
  companyLinkedinUrl?: string;
  country?: string;
  city?: string;
  industry?: string;
  manualCompanyId?: number;
};

export type CompanyMatchResult = {
  decision: "auto_link" | "pending_confirmation" | "create_new" | "unassigned";
  status: "existing_company_reused" | "pending_confirmation" | "new_company_required" | "unassigned";
  confidence: "high" | "medium" | "low" | "none";
  score: number;
  company: CompanyRecord | null;
  normalizedName: string;
  explanation: string;
  signals: Array<{ signal: string; score: number; detail: string }>;
};

export class CompanyMatchingService {
  match(input: CompanyMatchInput): CompanyMatchResult {
    const normalizedName = normalizeCompanyName(input.companyName || "");
    if (input.manualCompanyId) {
      const company = companiesRepo.get(input.manualCompanyId) || null;
      if (company) return result("auto_link", "existing_company_reused", "high", 100, company, normalizedName, [
        { signal: "manual_confirmation", score: 100, detail: "Company selected manually." }
      ]);
    }

    const incomingDomain = extractCompanyDomain(input.website, input.email);
    const linkedin = normalizeUrl(input.companyLinkedinUrl);
    const candidates = companiesRepo.list().map((company) => scoreCompany(company, {
      ...input, normalizedName, incomingDomain, linkedin
    })).sort((a, b) => b.score - a.score);
    const best = candidates[0];

    if (best?.score >= 80) {
      return result("auto_link", "existing_company_reused", "high", best.score, best.company, normalizedName, best.signals);
    }
    if (best?.score >= 55) {
      return result("pending_confirmation", "pending_confirmation", "medium", best.score, best.company, normalizedName, best.signals);
    }
    if (isStrongNewCompanyIdentity(input, normalizedName, incomingDomain, linkedin)) {
      return result("create_new", "new_company_required", "low", best?.score || 0, null, normalizedName, best?.signals || []);
    }
    return result("unassigned", "unassigned", "none", best?.score || 0, null, normalizedName, best?.signals || []);
  }

  applyToLead(leadId: number, input: CompanyMatchInput & { roleTitle?: string; source?: string }) {
    const match = this.match({ ...input, leadId });
    if (match.decision === "auto_link" && match.company) {
      companiesRepo.linkLead(leadId, match.company.id, input.roleTitle || "", input.source || "company_match");
      setLeadMatchStatus(leadId, "matched");
    } else if (match.decision === "pending_confirmation" && match.company) {
      companyMatchCandidatesRepo.create({
        leadId,
        candidateCompanyId: match.company.id,
        proposedCompanyName: input.companyName || "",
        normalizedName: match.normalizedName,
        confidence: match.score,
        signals: match.signals
      });
      setLeadMatchStatus(leadId, "pending_confirmation");
    } else if (match.decision === "create_new") {
      const company = companiesRepo.create(String(input.companyName || "").trim(), match.normalizedName, {
        website: input.website || "",
        domain: extractCompanyDomain(input.website, input.email),
        linkedinUrl: input.companyLinkedinUrl || "",
        country: input.country || "",
        city: input.city || "",
        industry: input.industry || ""
      });
      companiesRepo.linkLead(leadId, company.id, input.roleTitle || "", input.source || "company_match_new");
      setLeadMatchStatus(leadId, "created_new_company");
      return { ...match, company, status: "new_company_required" as const };
    } else {
      setLeadMatchStatus(leadId, "unassigned");
    }
    return match;
  }
}

export const companyMatchingService = new CompanyMatchingService();

function scoreCompany(company: CompanyRecord, input: CompanyMatchInput & { normalizedName: string; incomingDomain: string; linkedin: string }) {
  const signals: Array<{ signal: string; score: number; detail: string }> = [];
  const aliases = parseAliases(company.aliasesJson);
  const companyNames = [company.normalizedName, ...aliases.map(normalizeCompanyName)].filter(Boolean);
  if (input.normalizedName && companyNames.includes(input.normalizedName)) add(signals, "normalized_name", 90, "Normalized company name is exact.");
  else if (input.normalizedName && companyNames.some((name) => abbreviation(name) === abbreviation(input.normalizedName) && abbreviation(name).length >= 2)) {
    add(signals, "name_acronym", 60, "Company acronym matches an existing name or alias.");
  } else if (input.normalizedName) {
    const similarity = Math.max(0, ...companyNames.map((name) => tokenSimilarity(name, input.normalizedName)));
    if (similarity >= 0.8) add(signals, "name_similarity", 72, `Strong name similarity (${Math.round(similarity * 100)}%).`);
    else if (similarity >= 0.6) add(signals, "name_similarity", 48, `Moderate name similarity (${Math.round(similarity * 100)}%).`);
  }

  if (input.incomingDomain && normalizeDomain(company.domain || company.website) === input.incomingDomain) {
    add(signals, "domain", 90, `Domain matches ${input.incomingDomain}.`);
  }
  if (input.linkedin && normalizeUrl(company.linkedinUrl) === input.linkedin) {
    add(signals, "linkedin_company_url", 95, "LinkedIn company URL is exact.");
  }
  if (sameText(input.country, company.country)) add(signals, "country", 5, "Country matches.");
  if (sameText(input.city, company.city)) add(signals, "city", 5, "City matches.");
  if (sameText(input.industry, company.industry)) add(signals, "industry", 5, "Industry matches.");

  const score = Math.min(100, signals.reduce((sum, item) => sum + item.score, 0));
  return { company, score, signals };
}

function result(
  decision: CompanyMatchResult["decision"], status: CompanyMatchResult["status"], confidence: CompanyMatchResult["confidence"],
  score: number, company: CompanyRecord | null, normalizedName: string, signals: CompanyMatchResult["signals"]
): CompanyMatchResult {
  const explanation = signals.length
    ? signals.map((item) => item.detail).join(" ")
    : decision === "create_new" ? "No safe existing match; company identity is sufficient to create a new account."
      : "Company could not be safely identified.";
  return { decision, status, confidence, score, company, normalizedName, explanation, signals };
}

export function extractCompanyDomain(website?: string, email?: string) {
  const websiteDomain = normalizeDomain(website || "");
  if (websiteDomain) return websiteDomain;
  const emailDomain = String(email || "").split("@")[1]?.toLowerCase().trim() || "";
  return isPublicMailbox(emailDomain) ? "" : normalizeDomain(emailDomain);
}

function normalizeDomain(value: string) {
  const raw = String(value || "").trim().toLowerCase();
  if (!raw) return "";
  try {
    const url = new URL(raw.includes("://") ? raw : `https://${raw}`);
    return url.hostname.replace(/^www\./, "");
  } catch {
    return raw.replace(/^https?:\/\//, "").replace(/^www\./, "").split(/[/?#]/)[0];
  }
}

function normalizeUrl(value?: string) {
  return String(value || "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
}

function tokenSimilarity(a: string, b: string) {
  const left = new Set(a.split(" ").filter(Boolean));
  const right = new Set(b.split(" ").filter(Boolean));
  const intersection = [...left].filter((token) => right.has(token)).length;
  const union = new Set([...left, ...right]).size;
  return union ? intersection / union : 0;
}

function acronym(value: string) {
  const ignored = new Set(["and", "the", "of", "llc", "saog", "inc", "ltd", "company", "co"]);
  return value.split(" ").filter((part) => part && !ignored.has(part)).map((part) => part[0]).join("");
}

function abbreviation(value: string) {
  const parts = value.split(" ").filter(Boolean);
  return parts.length === 1 && parts[0].length <= 8 ? parts[0] : acronym(value);
}

function sameText(a?: string, b?: string) {
  return Boolean(a && b && normalizeCompanyName(a) === normalizeCompanyName(b));
}

function parseAliases(value?: string) {
  try { return JSON.parse(value || "[]") as string[]; } catch { return []; }
}

function add(items: CompanyMatchResult["signals"], signal: string, score: number, detail: string) {
  items.push({ signal, score, detail });
}

function isStrongNewCompanyIdentity(input: CompanyMatchInput, normalizedName: string, domain: string, linkedin: string) {
  if (domain || linkedin) return true;
  return normalizedName.length >= 3 && !/^(unknown|confidential|private|self employed|freelance|independent|n a)$/.test(normalizedName);
}

function isPublicMailbox(domain: string) {
  return /^(gmail|googlemail|hotmail|outlook|live|yahoo|icloud|protonmail)\./.test(domain);
}

function setLeadMatchStatus(leadId: number, status: string) {
  db.prepare("UPDATE leads SET company_match_status=? WHERE id=?").run(status, leadId);
}
