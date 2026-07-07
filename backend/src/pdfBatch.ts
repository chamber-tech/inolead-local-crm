import fs from "node:fs";
import path from "node:path";
import pdfParse from "pdf-parse";
import { db, logSync } from "./db";
import { createLead } from "./leads";
import { syncLeadPrimaryCompany } from "./services/companyLinking.service";
import { sourceEvidenceRepo } from "./db/repositories/sourceEvidence.repo";

type ParsedPdfLead = {
  filePath: string;
  text: string;
  name: string;
  headline: string;
  company: string;
  jobTitle: string;
  location: string;
  linkedinUrl: string;
  email: string;
  phone: string;
};

type MatchedPdfLead = ParsedPdfLead & {
  match: null | { leadId: number; leadName: string; score: number; reasons: string[] };
  duplicateKey: string;
};

export async function previewPdfFolders(dirs: string[]) {
  const rows = await scanPdfFolders(dirs);
  const unique = uniqueRows(rows);
  return summarize(rows, unique, false);
}

export async function importPdfFolders(dirs: string[]) {
  const rows = await scanPdfFolders(dirs);
  const unique = uniqueRows(rows);
  let updated = 0;
  let created = 0;
  for (const row of unique) {
    if (row.match) {
      updateExistingLeadFromPdf(row.match.leadId, row);
      updated++;
    } else {
      const lead = createLead({
        name: row.name || slugToName(row.linkedinUrl) || path.basename(row.filePath, ".pdf"),
        linkedinUrl: row.linkedinUrl,
        webAddress: row.linkedinUrl,
        email: row.email,
        phone: row.phone,
        company: row.company,
        jobTitle: row.jobTitle,
        location: row.location,
        platform: "LinkedIn",
        syncStatus: "local"
      } as any) as any;
      savePdfSource(lead.id, row);
      created++;
    }
  }
  const summary = summarize(rows, unique, true);
  logSync("pdf.batch-import", "success", `Imported ${unique.length} unique PDFs: ${updated} matched, ${created} created`);
  return { ...summary, updated, created };
}

async function scanPdfFolders(dirs: string[]) {
  const files = dirs
    .flatMap((dir) => listPdfFiles(dir))
    .sort((a, b) => a.localeCompare(b));
  const leads = db
    .prepare("SELECT id, name, email, phone, linkedin_url AS linkedinUrl, web_address AS webAddress FROM leads")
    .all() as any[];
  const rows: MatchedPdfLead[] = [];
  for (const filePath of files) {
    const parsed = await parsePdfLead(filePath);
    const match = matchExistingLead(parsed, leads);
    rows.push({ ...parsed, match, duplicateKey: duplicateKey(parsed) });
  }
  return rows;
}

function listPdfFiles(dir: string) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((file) => file.toLowerCase().endsWith(".pdf"))
    .map((file) => path.join(dir, file));
}

export async function parsePdfLead(filePath: string): Promise<ParsedPdfLead> {
  const buffer = fs.readFileSync(filePath);
  const parsed = await pdfParse(buffer);
  const text = parsed.text.trim();
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const linkedinUrl = rebuildLinkedinUrl(lines);
  const email = text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)?.[0] || "";
  const phone = normalizePhone(text.match(/(?:\+?968[\s-]?)?[79]\d{3}[\s-]?\d{4}/)?.[0] || "");
  const experienceIndex = lines.findIndex((line) => /^Experience$/i.test(line));
  const company = cleanPublicField(experienceIndex >= 0 ? lines[experienceIndex + 1] : "");
  const jobTitle = cleanPublicField(experienceIndex >= 0 ? firstRoleLine(lines.slice(experienceIndex + 2, experienceIndex + 7)) : "");
  const identity = extractIdentity(lines, linkedinUrl);
  return {
    filePath,
    text,
    name: identity.name,
    headline: identity.headline,
    company,
    jobTitle,
    location: identity.location,
    linkedinUrl,
    email,
    phone
  };
}

function extractIdentity(lines: string[], linkedinUrl: string) {
  const experienceIndex = lines.findIndex((line) => /^Experience$/i.test(line));
  const beforeExperience = experienceIndex >= 0 ? lines.slice(0, experienceIndex) : lines.slice(0, 25);
  const slugName = slugToName(linkedinUrl);
  const nameIndex = beforeExperience.findIndex((line) => slugName && normalized(line) === normalized(slugName));
  if (nameIndex >= 0) {
    return {
      name: beforeExperience[nameIndex],
      headline: beforeExperience.slice(nameIndex + 1, Math.min(nameIndex + 4, beforeExperience.length - 1)).join(" "),
      location: cleanPublicField(beforeExperience[Math.min(nameIndex + 3, beforeExperience.length - 1)] || "")
    };
  }
  const locationIndex = findLikelyLocationIndex(beforeExperience);
  if (locationIndex > 0) {
    const name = findLikelyName(beforeExperience.slice(0, locationIndex), slugName);
    return {
      name: name || slugName,
      headline: "",
      location: cleanPublicField(beforeExperience[locationIndex])
    };
  }
  return { name: slugName, headline: "", location: "" };
}

function findLikelyLocationIndex(lines: string[]) {
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/(oman|muscat|dubai|uae|qatar|saudi|bahrain|kuwait|gcc)/i.test(lines[i])) return i;
  }
  return -1;
}

function findLikelyName(lines: string[], slugName: string) {
  const candidates = lines
    .filter((line) => line.length > 4 && line.length < 90)
    .filter((line) => !/contact|top skills|linkedin|www\.|@|mobile|home|experience|education|languages/i.test(line))
    .filter((line) => /^[A-Z][A-Za-z .,'-]+$/.test(line));
  if (slugName) {
    const slugTokens = new Set(normalized(slugName).split(" "));
    const best = candidates
      .map((candidate) => ({
        candidate,
        score: normalized(candidate).split(" ").filter((token) => slugTokens.has(token)).length
      }))
      .sort((a, b) => b.score - a.score)[0];
    if (best?.score >= 2) return best.candidate;
  }
  return candidates[candidates.length - 1] || "";
}

function firstRoleLine(lines: string[]) {
  return lines.find((line) => !/present|month|year|\d{4}|oman|muscat/i.test(line)) || "";
}

function rebuildLinkedinUrl(lines: string[]) {
  for (let i = 0; i < lines.length; i++) {
    if (!/(?:www\.)?linkedin\.com\/in\//i.test(lines[i])) continue;
    let value = lines[i];
    for (let j = i + 1; j < Math.min(i + 4, lines.length); j++) {
      value += lines[j];
      if (/\(LinkedIn\)/i.test(value)) break;
    }
    value = value.replace(/\s+/g, "").replace(/\(LinkedIn\).*/i, "").replace(/^https?:\/\//i, "");
    if (value.startsWith("linkedin.com")) value = `www.${value}`;
    if (value.includes("linkedin.com/in/")) return `https://${value.replace(/[),.]+$/g, "")}`;
  }
  return "";
}

function matchExistingLead(parsed: ParsedPdfLead, leads: any[]) {
  let best: null | { leadId: number; leadName: string; score: number; reasons: string[] } = null;
  for (const lead of leads) {
    let score = 0;
    const reasons: string[] = [];
    if (parsed.linkedinUrl && [lead.linkedinUrl, lead.webAddress].some((value) => normalizedUrl(value) === normalizedUrl(parsed.linkedinUrl))) {
      score += 100;
      reasons.push("linkedin");
    }
    if (parsed.email && lead.email && parsed.email.toLowerCase() === String(lead.email).toLowerCase()) {
      score += 90;
      reasons.push("email");
    }
    if (parsed.phone && lead.phone && parsed.phone === normalizePhone(lead.phone)) {
      score += 75;
      reasons.push("phone");
    }
    if (parsed.name && lead.name && normalized(parsed.name) === normalized(lead.name)) {
      score += 60;
      reasons.push("name");
    }
    if (score >= 60 && (!best || score > best.score)) best = { leadId: lead.id, leadName: lead.name, score, reasons };
  }
  return best;
}

function updateExistingLeadFromPdf(leadId: number, row: ParsedPdfLead) {
  db.prepare(
    `UPDATE leads SET
      web_address = CASE WHEN @linkedinUrl != '' THEN @linkedinUrl ELSE web_address END,
      linkedin_url = CASE WHEN @linkedinUrl != '' THEN @linkedinUrl ELSE linkedin_url END,
      email = COALESCE(NULLIF(email, ''), @email),
      phone = COALESCE(NULLIF(phone, ''), @phone),
      company = COALESCE(NULLIF(company, ''), @company),
      job_title = COALESCE(NULLIF(job_title, ''), @jobTitle),
      location = COALESCE(NULLIF(location, ''), @location),
      updated_at = CURRENT_TIMESTAMP
    WHERE id = @leadId`
  ).run({ leadId, ...row });
  syncLeadPrimaryCompany(leadId, row.company, row.jobTitle, "pdf_batch", {
    email: row.email,
    country: row.location
  });
  savePdfSource(leadId, row);
}

function savePdfSource(leadId: number, row: ParsedPdfLead) {
  db.prepare(
    `INSERT INTO lead_pdf_sources (lead_id, file_path, pdf_text, parsed_json, imported_at)
     VALUES (@leadId, @filePath, @text, @parsedJson, CURRENT_TIMESTAMP)
     ON CONFLICT(lead_id) DO UPDATE SET
      file_path=excluded.file_path,
      pdf_text=excluded.pdf_text,
      parsed_json=excluded.parsed_json,
      imported_at=CURRENT_TIMESTAMP`
  ).run({ leadId, filePath: row.filePath, text: row.text, parsedJson: JSON.stringify({ ...row, text: undefined }) });
  const lead = db.prepare("SELECT primary_company_id AS companyId FROM leads WHERE id=?").get(leadId) as { companyId: number | null } | undefined;
  sourceEvidenceRepo.create({
    scopeType: "lead",
    leadId,
    companyId: lead?.companyId || null,
    sourceType: "pdf_extracted_text",
    title: "Imported lead PDF",
    url: row.filePath,
    excerpt: row.text,
    confidence: "high",
    metadata: { name: row.name, company: row.company, jobTitle: row.jobTitle, linkedinUrl: row.linkedinUrl }
  });
}

function uniqueRows(rows: MatchedPdfLead[]) {
  const seen = new Set<string>();
  return rows.filter((row) => {
    if (!row.duplicateKey) return true;
    if (seen.has(row.duplicateKey)) return false;
    seen.add(row.duplicateKey);
    return true;
  });
}

function summarize(rows: MatchedPdfLead[], unique: MatchedPdfLead[], imported: boolean) {
  const matched = unique.filter((row) => row.match);
  const unmatched = unique.filter((row) => !row.match);
  return {
    imported,
    totalPdfs: rows.length,
    uniquePdfs: unique.length,
    duplicatePdfs: rows.length - unique.length,
    matched: matched.length,
    unmatched: unmatched.length,
    unmatchedPreview: unmatched.map((row) => ({
      filePath: row.filePath,
      name: row.name,
      company: row.company,
      jobTitle: row.jobTitle,
      linkedinUrl: row.linkedinUrl,
      email: row.email,
      phone: row.phone
    })),
    matchedPreview: matched.slice(0, 20).map((row) => ({
      filePath: row.filePath,
      name: row.name || row.match?.leadName,
      leadId: row.match?.leadId,
      leadName: row.match?.leadName,
      reasons: row.match?.reasons,
      linkedinUrl: row.linkedinUrl
    }))
  };
}

function duplicateKey(row: ParsedPdfLead) {
  return normalizedUrl(row.linkedinUrl) || row.email.toLowerCase() || normalizePhone(row.phone) || normalized(row.name);
}

function slugToName(linkedinUrl: string) {
  const slug = linkedinUrl.match(/linkedin\.com\/in\/([^/?#]+)/i)?.[1] || "";
  const cleaned = slug
    .replace(/-\d+$/g, "")
    .replace(/-[a-z0-9]*\d[a-z0-9]*$/gi, "")
    .replace(/\b(mba|msc|bba|phd)\b/gi, "")
    .replace(/[-_]+/g, " ")
    .trim();
  return cleaned.replace(/\b\w/g, (char) => char.toUpperCase());
}

function cleanPublicField(value?: string) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (/not publicly identified|not identified|not available|not found|unknown|نامشخص|مشخص نیست|inferred|احتمالی/i.test(text)) return "";
  return text;
}

function normalized(value?: string) {
  return String(value || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function normalizedUrl(value?: string) {
  return String(value || "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "").trim();
}

function normalizePhone(value?: string) {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.replace(/^968(?=\d{8}$)/, "");
}
