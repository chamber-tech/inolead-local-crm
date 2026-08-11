import { useEffect, useMemo, useRef, useState } from "react";
import { Check, FileCheck2, FileUp, LoaderCircle, RotateCcw, TriangleAlert, X } from "lucide-react";
import { automationApi } from "../../api/automation.api";
import type { Lead } from "../../types/lead";
import type { PdfBatch, PdfBatchItem } from "../../types/automation";
import { messageOf } from "../../utils/errors";
import { GlassModal, StatusChip } from "../ui";

const MAX_FILES = 20;
const MAX_BYTES = 20 * 1024 * 1024;
const STORAGE_KEY = "inolead.activePdfBatchId";

export function PdfUploadCard({ onOpenLead, onContinueToBattlefield }: { onOpenLead: (id: number) => void; onContinueToBattlefield?: (id:number) => void }) {
  const [files, setFiles] = useState<File[]>([]);
  const [batch, setBatch] = useState<PdfBatch | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [reviewItem, setReviewItem] = useState<PdfBatchItem | null>(null);
  const [leadDraft, setLeadDraft] = useState<Partial<Lead>>({});
  const [resolution, setResolution] = useState<"create_new" | "update_existing">("create_new");
  const [matchedLeadId, setMatchedLeadId] = useState(0);
  const [confirmed, setConfirmed] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const id = Number(window.localStorage.getItem(STORAGE_KEY) || 0);
    if (!id) return;
    automationApi.getPdfBatch(id).then(setBatch).catch(() => window.localStorage.removeItem(STORAGE_KEY));
  }, []);

  useEffect(() => {
    if (!batch || batch.status !== "running") return;
    const timer = window.setInterval(() => {
      automationApi.getPdfBatch(batch.id).then(setBatch).catch(() => undefined);
    }, 1400);
    return () => window.clearInterval(timer);
  }, [batch?.id, batch?.status]);

  const duplicateNames = useMemo(() => {
    const counts = new Map<string, number>();
    files.forEach((file) => counts.set(file.name.toLowerCase(), (counts.get(file.name.toLowerCase()) || 0) + 1));
    return new Set([...counts].filter(([, count]) => count > 1).map(([name]) => name));
  }, [files]);

  function chooseFiles(next: File[]) {
    setError("");
    if (next.length > MAX_FILES) { setFiles([]); setError(`Choose no more than ${MAX_FILES} PDFs in one batch.`); return; }
    const invalid = next.find((file) => !file.name.toLowerCase().endsWith(".pdf") || file.type && file.type !== "application/pdf");
    if (invalid) { setFiles([]); setError(`${invalid.name} is not a PDF.`); return; }
    const oversized = next.find((file) => file.size > MAX_BYTES);
    if (oversized) { setFiles([]); setError(`${oversized.name} is larger than 20 MB.`); return; }
    setFiles(next);
  }

  async function uploadBatch() {
    if (!files.length) return;
    setBusy("upload"); setError("");
    try {
      const created = await automationApi.createPdfBatch(files);
      setBatch(created); setFiles([]);
      window.localStorage.setItem(STORAGE_KEY, String(created.id));
    } catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  async function startBatch() {
    if (!batch || !window.confirm(`Start sequential processing for ${batch.total} selected PDF${batch.total === 1 ? "" : "s"}? Processing will not create or update CRM leads.`)) return;
    setBusy("start"); setError("");
    try { setBatch(await automationApi.startPdfBatch(batch.id)); }
    catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  async function removeItem(itemId: string) {
    if (!batch) return;
    setBusy(itemId); setError("");
    try { setBatch(await automationApi.removePdfBatchItem(batch.id, itemId)); }
    catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  async function itemAction(item: PdfBatchItem, action: "retry" | "skip") {
    if (!batch) return;
    setBusy(item.id); setError("");
    try { setBatch(action === "retry" ? await automationApi.retryPdfBatchItem(batch.id, item.id) : await automationApi.skipPdfBatchItem(batch.id, item.id)); }
    catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  function openReview(item: PdfBatchItem) {
    setReviewItem(item);
    setLeadDraft({ ...(item.parsed || {}), ...(item.research?.lead || {}) });
    const first = item.duplicates?.[0];
    setResolution(first ? "update_existing" : "create_new");
    setMatchedLeadId(first?.leadId || 0); setConfirmed(false);
  }

  async function applyItem() {
    if (!batch || !reviewItem || !confirmed) return;
    setBusy("apply"); setError("");
    try {
      const result = await automationApi.applyPdfBatchItem(batch.id, reviewItem.id, { confirm: true, resolution, leadId: matchedLeadId || undefined, lead: leadDraft });
      setBatch(result.batch); setReviewItem(null); setConfirmed(false);
    } catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  function newBatch() {
    setBatch(null); setFiles([]); setError("");
    window.localStorage.removeItem(STORAGE_KEY);
    if (inputRef.current) inputRef.current.value = "";
  }

  return <section className="automationUploadCard pdfBatchCard">
    <div className="automationUploadCopy">
      <span className="automationFeatureIcon"><FileUp size={22} /></span>
      <div><span className="uiEyebrow">Batch intake · review first</span><h2>Import up to 20 lead PDFs</h2><p>Select and review files first. Uploading and AI processing each require a separate explicit action.</p></div>
    </div>

    {!batch && <>
      <label className="automationDropzone">
        <input ref={inputRef} type="file" multiple accept="application/pdf,.pdf" onChange={(event) => chooseFiles(Array.from(event.target.files || []))} />
        {files.length ? <><FileCheck2 size={24} /><strong>{files.length} PDF{files.length === 1 ? "" : "s"} selected</strong><span>No processing has started</span></> : <><FileUp size={24} /><strong>Choose PDF profiles</strong><span>PDF only · 20 files maximum · 20 MB each</span></>}
      </label>
      {files.length > 0 && <div className="pdfBatchFileList">{files.map((file, index) => <div className="pdfBatchFile" key={`${file.name}-${file.size}-${index}`}>
        <span><strong>{file.name}</strong><small>{formatBytes(file.size)} · Ready to upload</small></span>
        {duplicateNames.has(file.name.toLowerCase()) && <em><TriangleAlert size={13} /> Duplicate filename</em>}
        <button className="iconButton" aria-label={`Remove ${file.name}`} onClick={() => setFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))}><X size={15} /></button>
      </div>)}</div>}
      <div className="automationButtonRow end"><button className="primary" onClick={uploadBatch} disabled={!files.length || Boolean(busy)}>{busy === "upload" ? <LoaderCircle className="spin" size={16} /> : <FileUp size={16} />} Upload batch</button></div>
    </>}

    {batch && <>
      <div className="pdfBatchSummary">
        <div><span className="uiEyebrow">Batch #{batch.id}</span><h3>{batch.total} PDF{batch.total === 1 ? "" : "s"}</h3></div>
        <StatusChip status={batch.status} />
        <div className="pdfBatchCounts">{(["pending", "processing", "needs_review", "failed", "applied", "skipped"] as const).map((key) => batch.counts[key] ? <span key={key}><b>{batch.counts[key]}</b> {humanize(key)}</span> : null)}</div>
      </div>
      {Boolean(batch.removedDuplicateFiles?.length) && <div className="automationInlineStatus pdfBatchDuplicateNotice" role="status"><Check size={15} /> {batch.removedDuplicateFiles!.length} duplicate filename{batch.removedDuplicateFiles!.length === 1 ? " was" : "s were"} removed from this batch before processing.</div>}
      <div className="pdfBatchFileList">{batch.items.map((item) => <div className="pdfBatchItem" key={item.id} data-status={item.status}>
        <div className="pdfBatchItemTitle"><strong>{item.fileName}</strong><StatusChip status={item.status} /><small>{formatBytes(item.size)}</small></div>
        {item.warning && <p className="pdfBatchWarning"><TriangleAlert size={14} /> {item.warning}</p>}
        {item.error && <p className="pdfBatchError"><TriangleAlert size={14} /> {item.error}</p>}
        {item.status === "needs_review" && <p>{item.research?.lead?.name || item.parsed?.name || "Identity needs review"} · {item.research?.lead?.company || item.parsed?.company || "No company found"}{item.duplicates?.length ? ` · ${item.duplicates.length} possible duplicate${item.duplicates.length === 1 ? "" : "s"}` : ""}</p>}
        <div className="automationButtonRow">
          {batch.status === "draft" && <button onClick={() => void removeItem(item.id)} disabled={busy === item.id}>Remove</button>}
          {item.status === "failed" && <><button onClick={() => void itemAction(item, "retry")} disabled={busy === item.id}><RotateCcw size={14} /> Retry</button><button onClick={() => void itemAction(item, "skip")} disabled={busy === item.id}>Skip</button></>}
          {item.status === "needs_review" && <button className="primary" onClick={() => openReview(item)}>Review & apply</button>}
          {item.status === "applied" && item.appliedLeadId && <><button onClick={() => onOpenLead(item.appliedLeadId!)}>Open saved lead</button>{onContinueToBattlefield&&<button className="primary" onClick={()=>onContinueToBattlefield(item.appliedLeadId!)}>Continue to BattleField</button>}</>}
          {item.duplicateRemoved && item.duplicates?.[0]?.leadId && <><button onClick={() => onOpenLead(item.duplicates![0].leadId)}>Open existing lead</button>{onContinueToBattlefield&&<button className="primary" onClick={()=>onContinueToBattlefield(item.duplicates![0].leadId)}>Use existing Lead</button>}</>}
          {item.status === "processing" && <span className="automationInlineStatus"><LoaderCircle className="spin" size={14} /> Processing sequentially</span>}
        </div>
      </div>)}</div>
      <div className="automationButtonRow end">
        {batch.status === "draft" && <button className="primary" onClick={startBatch} disabled={!batch.total || Boolean(busy)}>{busy === "start" ? <LoaderCircle className="spin" size={16} /> : <span aria-hidden="true">AI</span>} Start batch processing</button>}
        {batch.status === "running" && batch.canResume && <button className="primary" onClick={startBatch} disabled={Boolean(busy)}><RotateCcw size={16} /> Resume batch processing</button>}
        {batch.status !== "running" && <button onClick={newBatch}>New batch</button>}
      </div>
    </>}
    {error && <div className="automationInlineStatus error" role="alert">{error}</div>}

    <GlassModal open={Boolean(reviewItem)} onClose={() => setReviewItem(null)} title="Review batch lead" summary="Edit fields and choose a duplicate resolution before applying to CRM." className="pdfBatchReviewModal">
      {reviewItem && <div className="pdfBatchReview">
        <div className="manualLeadGrid">{(["name", "company", "jobTitle", "email", "phone", "location", "linkedinUrl"] as const).map((key) => <label key={key}><span>{humanize(key)}</span><input value={String(leadDraft[key] || "")} onChange={(event) => setLeadDraft((current) => ({ ...current, [key]: event.target.value }))} /></label>)}</div>
        {reviewItem.duplicates?.length ? <div className="pdfBatchDuplicates"><strong>Possible duplicates</strong>{reviewItem.duplicates.map((match) => <label key={match.leadId}><input type="radio" checked={resolution === "update_existing" && matchedLeadId === match.leadId} onChange={() => { setResolution("update_existing"); setMatchedLeadId(match.leadId); setConfirmed(false); }} /><span><b>{match.name}</b><small>{match.company || "No company"} · {match.reasons.join(", ")}</small></span><button type="button" onClick={() => onOpenLead(match.leadId)}>Open</button></label>)}<label><input type="radio" checked={resolution === "create_new"} onChange={() => { setResolution("create_new"); setConfirmed(false); }} /><span><b>Create a separate lead</b><small>Use only after confirming this is not the same person.</small></span></label></div> : <div className="automationMutedNote"><Check size={15} /> No existing lead match was found. A new lead will only be created after confirmation.</div>}
        <label className="overwriteCheckboxRow"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>I reviewed the extracted fields and want to {resolution === "update_existing" ? "update the selected existing lead" : "create this CRM lead"}.</span></label>
        <div className="automationButtonRow end"><button onClick={() => setReviewItem(null)}>Cancel</button><button className="primary" onClick={() => void applyItem()} disabled={!confirmed || busy === "apply" || resolution === "update_existing" && !matchedLeadId}>{busy === "apply" ? <LoaderCircle className="spin" size={16} /> : <Check size={16} />} Apply reviewed lead</button></div>
      </div>}
    </GlassModal>
  </section>;
}

function formatBytes(bytes: number) { return bytes < 1024 * 1024 ? `${Math.max(1, Math.ceil(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`; }
function humanize(value: string) { return value.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase()); }
