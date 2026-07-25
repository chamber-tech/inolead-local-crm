import fs from "node:fs";
import { automationRunsRepo } from "../db/repositories/automationRuns.repo";
import { duplicateService } from "./duplicate.service";
import { createLead, getLead, updateLead } from "./leads.service";
import { parsePdfLead } from "../pdfBatch";
import { researchPdfCompanyAware } from "./accountAutomation.service";

type BatchItemStatus = "pending" | "processing" | "needs_review" | "failed" | "skipped" | "applied";
type StoredBatchItem = {
  id: string; fileName: string; size: number; path: string; status: BatchItemStatus;
  warning?: string; error?: string; parsed?: Record<string, unknown>; research?: Record<string, unknown>;
  duplicates?: Array<{ leadId: number; name: string; company: string; reasons: string[] }>;
  duplicateRemoved?: boolean; batchDuplicateOf?: string;
  appliedLeadId?: number;
};
type BatchSnapshot = { createdAt: string; startedAt?: string; removedDuplicateFiles?: string[]; items: StoredBatchItem[] };

const activeBatches = new Set<number>();

export const pdfBatchIntakeService = {
  create(files: Express.Multer.File[]) {
    const seenNames = new Set<string>();
    const uniqueFiles: Express.Multer.File[] = [];
    const removedDuplicateFiles: string[] = [];
    for (const file of files) {
      const key = file.originalname.trim().toLowerCase();
      if (seenNames.has(key)) {
        removedDuplicateFiles.push(safeFileName(file.originalname));
        fs.rm(file.path, { force: true }, () => undefined);
        continue;
      }
      seenNames.add(key);
      uniqueFiles.push(file);
    }
    const snapshot: BatchSnapshot = {
      createdAt: new Date().toISOString(),
      removedDuplicateFiles,
      items: uniqueFiles.map((file, index) => ({
        id: `${Date.now()}-${index + 1}`,
        fileName: safeFileName(file.originalname),
        size: file.size,
        path: file.path,
        status: "pending",
        warning: ""
      }))
    };
    const id = automationRunsRepo.createPdfBatch(snapshot);
    return publicBatch(id, "draft", snapshot);
  },
  get(id: number) {
    const run = automationRunsRepo.getPdfBatch(id) as any;
    if (!run) return null;
    return publicBatch(id, run.status, run.batchSnapshot as BatchSnapshot);
  },
  remove(id: number, itemId: string) {
    const current = requireBatch(id);
    if (current.status !== "draft") throw new Error("Files can only be removed before batch processing starts.");
    const item = current.snapshot.items.find((entry) => entry.id === itemId);
    if (!item) throw new Error("Batch item not found.");
    fs.rm(item.path, { force: true }, () => undefined);
    current.snapshot.items = current.snapshot.items.filter((entry) => entry.id !== itemId);
    automationRunsRepo.updatePdfBatch(id, "draft", current.snapshot);
    return publicBatch(id, "draft", current.snapshot);
  },
  start(id: number) {
    const current = requireBatch(id);
    if (current.status !== "draft" && current.status !== "running") throw new Error("This batch cannot be started in its current state.");
    if (activeBatches.has(id)) return publicBatch(id, "running", current.snapshot);
    current.snapshot.items.forEach((item) => { if (item.status === "processing") item.status = "pending"; });
    if (!current.snapshot.items.some((item) => item.status === "pending")) throw new Error("No pending items are available to process.");
    current.snapshot.startedAt ||= new Date().toISOString();
    automationRunsRepo.updatePdfBatch(id, "running", current.snapshot);
    void processBatch(id);
    return publicBatch(id, "running", current.snapshot);
  },
  retry(id: number, itemId: string) {
    const current = requireBatch(id);
    const item = current.snapshot.items.find((entry) => entry.id === itemId);
    if (!item) throw new Error("Batch item not found.");
    if (item.status !== "failed") throw new Error("Only failed items can be retried.");
    item.status = "pending"; item.error = "";
    automationRunsRepo.updatePdfBatch(id, "running", current.snapshot);
    void processBatch(id);
    return publicBatch(id, "running", current.snapshot);
  },
  skip(id: number, itemId: string) {
    const current = requireBatch(id);
    const item = current.snapshot.items.find((entry) => entry.id === itemId);
    if (!item) throw new Error("Batch item not found.");
    if (item.status === "applied") throw new Error("An applied item cannot be skipped.");
    item.status = "skipped"; item.error = "";
    fs.rm(item.path, { force: true }, () => undefined);
    const status = batchStatus(current.snapshot);
    automationRunsRepo.updatePdfBatch(id, status, current.snapshot);
    return publicBatch(id, status, current.snapshot);
  },
  apply(id: number, itemId: string, input: any) {
    if (input?.confirm !== true) throw new Error("Explicit confirmation is required before applying a batch item.");
    const current = requireBatch(id);
    const item = current.snapshot.items.find((entry) => entry.id === itemId);
    if (!item || item.status !== "needs_review" || !item.research) throw new Error("This item is not ready for review and apply.");
    const lead = safeLeadInput(input?.lead, item.research.lead as Record<string, unknown>, item.research);
    if (!lead.name) throw new Error("Lead name is required.");
    let saved: any;
    if (input.resolution === "update_existing") {
      const leadId = Number(input.leadId || 0);
      if (!item.duplicates?.some((match) => match.leadId === leadId)) throw new Error("Choose a matched existing lead before updating.");
      const existing = getLead(leadId) as any;
      if (!existing) throw new Error("Matched lead was not found.");
      const reviewedFields = Object.fromEntries(Object.entries(lead).filter(([, value]) => value !== "" && value !== undefined));
      saved = updateLead(leadId, { ...existing, ...reviewedFields, id: leadId } as any);
    } else if (input.resolution === "create_new") {
      saved = createLead({ ...lead, platform: "LinkedIn", messageType: "" } as any);
    } else {
      throw new Error("Choose create new or update existing before applying.");
    }
    item.status = "applied";
    item.appliedLeadId = Number(saved?.id || 0);
    fs.rm(item.path, { force: true }, () => undefined);
    const status = batchStatus(current.snapshot);
    automationRunsRepo.updatePdfBatch(id, status, current.snapshot);
    return { batch: publicBatch(id, status, current.snapshot), lead: saved };
  }
};

async function processBatch(id: number) {
  if (activeBatches.has(id)) return;
  activeBatches.add(id);
  try {
    let current = requireBatch(id);
    while (true) {
      const item = current.snapshot.items.find((entry) => entry.status === "pending");
      if (!item) break;
      item.status = "processing"; item.error = "";
      automationRunsRepo.updatePdfBatch(id, "running", current.snapshot);
      try {
        const parsed = await parsePdfLead(item.path);
        if (!parsed.text.trim()) throw new Error("No readable text was found in this PDF.");
        const candidate = { name: parsed.name, linkedinUrl: parsed.linkedinUrl, webAddress: parsed.linkedinUrl,
          email: parsed.email, phone: parsed.phone, company: parsed.company, jobTitle: parsed.jobTitle, location: parsed.location };
        const duplicates = duplicateService.find(candidate as any) as any[];
        item.parsed = candidate;
        item.duplicates = duplicates.slice(0, 5).map((match) => ({ leadId: Number(match.lead?.id || 0), name: String(match.lead?.name || "Existing lead"), company: String(match.lead?.company || match.lead?.accountName || ""), reasons: (match.reasons || []).map(String) }));
        const batchDuplicate = current.snapshot.items.find((entry) => entry.id !== item.id && entry.parsed && sameIdentity(candidate, entry.parsed));
        if (item.duplicates.length || batchDuplicate) {
          item.status = "skipped";
          item.duplicateRemoved = true;
          item.batchDuplicateOf = batchDuplicate?.fileName || "";
          item.warning = batchDuplicate
            ? `Duplicate of ${batchDuplicate.fileName}. The uploaded runtime PDF was removed before AI processing.`
            : `Matches existing lead ${item.duplicates.map((match) => match.name).join(", ")}. The uploaded runtime PDF was removed before AI processing.`;
          fs.rm(item.path, { force: true }, () => undefined);
          automationRunsRepo.updatePdfBatch(id, "running", current.snapshot);
          current = requireBatch(id);
          continue;
        }
        try {
          const result = await researchPdfCompanyAware(parsed.text);
          item.research = { ...result.research, sourcePdfText: undefined };
        } catch {
          item.research = { lead: candidate, confidence: "PDF identity extracted; P3 generation needs a later explicit retry.", evidenceLimitations: "AI research was unavailable during this batch run." };
          item.warning = [item.warning, "Identity extracted, but P3 generation was unavailable. Review the fields before applying."].filter(Boolean).join(" ");
        }
        item.status = "needs_review";
        fs.rm(item.path, { force: true }, () => undefined);
      } catch (error) {
        item.status = "failed";
        item.error = friendlyError(error);
      }
      automationRunsRepo.updatePdfBatch(id, "running", current.snapshot);
      current = requireBatch(id);
    }
    const final = requireBatch(id);
    automationRunsRepo.updatePdfBatch(id, batchStatus(final.snapshot), final.snapshot);
  } finally {
    activeBatches.delete(id);
  }
}

function requireBatch(id: number) {
  const run = automationRunsRepo.getPdfBatch(id) as any;
  if (!run) throw new Error("PDF batch not found.");
  return { status: String(run.status), snapshot: run.batchSnapshot as BatchSnapshot };
}

function batchStatus(snapshot: BatchSnapshot) {
  if (snapshot.items.some((item) => item.status === "processing" || item.status === "pending")) return "running";
  if (snapshot.items.every((item) => item.status === "applied" || item.status === "skipped")) return "completed";
  return "needs_review";
}

function publicBatch(id: number, status: string, snapshot: BatchSnapshot) {
  const counts = snapshot.items.reduce<Record<string, number>>((all, item) => ({ ...all, [item.status]: (all[item.status] || 0) + 1 }), {});
  return { id, status, canResume: status === "running" && !activeBatches.has(id), createdAt: snapshot.createdAt, startedAt: snapshot.startedAt || "",
    removedDuplicateFiles: snapshot.removedDuplicateFiles || [], total: snapshot.items.length, counts,
    items: snapshot.items.map(({ path: _path, research, ...item }) => ({ ...item, research: research ? { ...research, sourcePdfText: undefined } : undefined })) };
}

function safeLeadInput(value: unknown, fallback: Record<string, unknown>, research: Record<string, unknown>) {
  const source = value && typeof value === "object" ? value as Record<string, unknown> : {};
  const base = fallback || {};
  const text = (key: string) => String(source[key] ?? base[key] ?? "").trim();
  return { name: text("name"), company: text("company"), jobTitle: text("jobTitle"), email: text("email"), phone: text("phone"),
    location: text("location"), linkedinUrl: text("linkedinUrl") || text("webAddress"), webAddress: text("linkedinUrl") || text("webAddress"),
    p3Snapshot: research.p3Snapshot, p3Card: research.p3Card, confidence: String(research.confidence || ""),
    evidenceLimitations: String(research.evidenceLimitations || "") };
}

function safeFileName(value: string) { return value.replace(/[\\/\0\r\n]/g, " ").trim().slice(0, 180) || "profile.pdf"; }
function sameIdentity(candidate: Record<string, unknown>, existing: Record<string, unknown>) {
  const clean = (value: unknown) => String(value || "").trim().toLowerCase().replace(/[^a-z0-9@.]+/g, "");
  const linkedin = clean(candidate.linkedinUrl || candidate.webAddress);
  const existingLinkedin = clean(existing.linkedinUrl || existing.webAddress);
  if (linkedin && existingLinkedin && linkedin === existingLinkedin) return true;
  const email = clean(candidate.email);
  if (email && email === clean(existing.email)) return true;
  const name = clean(candidate.name);
  const company = clean(candidate.company);
  return Boolean(name && company && name === clean(existing.name) && company === clean(existing.company));
}
function friendlyError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error || "PDF processing failed.");
  if (/password|encrypted/i.test(message)) return "This PDF is password-protected or encrypted.";
  if (/invalid|format|xref|header|parse|data/i.test(message)) return "This PDF could not be read. It may be corrupted or unsupported.";
  return message.replace(/\/[^ ]+/g, "the uploaded file").slice(0, 240);
}
