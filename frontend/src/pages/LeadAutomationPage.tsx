import { useEffect, useId, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Clipboard, FileSearch, LoaderCircle, Pencil, RefreshCw, Save, Search, Sparkles, TriangleAlert, X } from "lucide-react";
import { automationApi } from "../api/automation.api";
import { contentQualityApi } from "../api/contentQuality.api";
import {
  AutomationStepper,
  b3Summary,
  CompanyMatchPanel,
  excerpt,
  IntelligencePreview,
  LeadPreview,
  OpportunitySelector,
  OutreachDraftPanel,
  PdfUploadCard,
  reportText,
  SourceEvidencePreview
} from "../components/automation";
import { AIChip, EmptyState, GlassModal, SideDrawer, StatusChip } from "../components/ui";
import { ContentQualityPanel } from "../components/quality";
import type {
  AutomationDraftSnapshot,
  AutomationInputMode,
  AutomationStage,
  AutomationStageKey,
  AutomationStageStatus,
  AutomationRunRecord,
  B3Result,
  DuplicateCheck,
  FitOpportunity,
  FitResult,
  OutreachResult,
  ResearchResult
} from "../types/automation";
import type { Lead } from "../types/lead";
import type { ContentQualityResult } from "../types/contentQuality";
import { messageOf } from "../utils/errors";

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const stageMeta: Array<[AutomationStageKey, string, string]> = [
  ["import_pdf", "Import PDF", "Validate source"],
  ["extract_lead", "Extract Lead", "Review identity"],
  ["match_company", "Match Company", "Confirm account"],
  ["generate_p3", "Generate P3", "Person intelligence"],
  ["generate_b3", "Generate / Reuse B3", "Account intelligence"],
  ["generate_inofit", "Generate InoFit", "Collaboration fit"],
  ["draft_outreach", "Draft Outreach", "Review message"],
  ["save_crm", "Save to CRM", "Complete run"]
];

type DrawerState = { title: string; summary?: string; content: unknown; mode?: "text" | "outreach" } | null;
const LEAD_PICKER_MIN_QUERY = 2;
const LEAD_PICKER_RESULT_LIMIT = 30;

export function LeadAutomationPage({ onOpenLead, onNavigate, initialLeadId }: {
  onOpenLead: (id: number) => void;
  onNavigate: (page: string) => void;
  initialLeadId?: number | null;
}) {
  const [inputMode, setInputMode] = useState<AutomationInputMode>(initialLeadId ? "existing" : "pdf");
  const [file, setFile] = useState<File | null>(null);
  const [duplicate, setDuplicate] = useState<DuplicateCheck | null>(null);
  const [existingLeads, setExistingLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [sourceLead, setSourceLead] = useState<Lead | null>(null);
  const [research, setResearch] = useState<ResearchResult | null>(null);
  const [b3, setB3] = useState<B3Result | null>(null);
  const [fit, setFit] = useState<FitResult | null>(null);
  const [outreach, setOutreach] = useState<OutreachResult | null>(null);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [fileError, setFileError] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [overwriteConfirmed, setOverwriteConfirmed] = useState(false);
  const [savedLead, setSavedLead] = useState<Lead | null>(null);
  const [runRecord, setRunRecord] = useState<AutomationRunRecord | null>(null);
  const [drafts, setDrafts] = useState<AutomationRunRecord[]>([]);
  const [draftRunId, setDraftRunId] = useState<number | null>(null);
  const [manualLead, setManualLead] = useState<Partial<Lead>>({});
  const [notice, setNotice] = useState("");
  const [outreachQuality, setOutreachQuality] = useState<ContentQualityResult | null>(null);
  const [outreachQualityOverride, setOutreachQualityOverride] = useState<AutomationDraftSnapshot["outreachQualityOverride"]>(null);
  const [outreachQualityMode, setOutreachQualityMode] = useState<"idle" | "checking" | "aiRunning">("idle");
  const [outreachOverrideOpen, setOutreachOverrideOpen] = useState(false);
  const [outreachOverrideConfirmed, setOutreachOverrideConfirmed] = useState(false);

  useEffect(() => {
    automationApi.listLeads().then(setExistingLeads).catch(() => setExistingLeads([]));
    automationApi.listDrafts().then((result) => setDrafts(result.drafts || [])).catch(() => setDrafts([]));
  }, []);

  useEffect(() => {
    if (!initialLeadId) return;
    setInputMode("existing");
    setSelectedLeadId(String(initialLeadId));
  }, [initialLeadId]);

  useEffect(() => {
    if (!research?.automationRunId) { setRunRecord(null); return; }
    automationApi.getRun(research.automationRunId).then(setRunRecord).catch(() => setRunRecord(null));
  }, [research?.automationRunId, b3, fit, outreach, savedLead]);

  const stages = useMemo(() => deriveStages({ file, duplicate, research, b3, fit, outreach, savedLead }), [file, duplicate, research, b3, fit, outreach, savedLead]);
  const selectedOpportunity = useMemo(() => {
    const items = fit?.opportunities || [];
    return items.find((item) => item.id === selectedOpportunityId) || items[0] || fallbackOpportunity(fit);
  }, [fit, selectedOpportunityId]);
  const match = research?.companyMatch;
  const companyBlocked = match?.decision === "pending_confirmation" || match?.decision === "unassigned";
  const requiresOverwriteConfirmation = Boolean(sourceLead && outreach && !savedLead);

  useEffect(() => {
    if (requiresOverwriteConfirmation && error === "Confirm the update before replacing intelligence fields on this existing lead.") setError("");
  }, [requiresOverwriteConfirmation, error]);

  function draftSnapshot(): AutomationDraftSnapshot {
    return {
      inputMode,
      currentStep: activeIndex,
      selectedLeadId,
      selectedOpportunityId,
      fileName: file?.name,
      fileSize: file?.size,
      duplicate,
      sourceLead,
      research,
      b3,
      fit,
      outreach,
      outreachQuality,
      outreachQualityOverride,
      manualLead,
      savedLead,
      overwriteConfirmed,
      reviewStatus: savedLead ? "saved" : outreach ? "ready_to_save" : research || Object.values(manualLead).some(Boolean) ? "reviewing" : "draft"
    };
  }

  async function saveDraft() {
    setBusy("draft"); setError(""); setNotice("");
    try {
      const snapshot = draftSnapshot();
      const run = draftRunId ? await automationApi.updateDraft(draftRunId, snapshot) : await automationApi.createDraft(snapshot);
      setDraftRunId(run.id);
      setRunRecord(run);
      const list = await automationApi.listDrafts().catch(() => ({ drafts: [] as AutomationRunRecord[] }));
      setDrafts(list.drafts || []);
      setNotice(`Draft run #${run.id} saved. You can leave this page and resume it later.`);
    } catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  function resumeDraft(run: AutomationRunRecord) {
    const snapshot = run.draftSnapshot || {};
    resetRun(false);
    setDraftRunId(run.id);
    setRunRecord(run);
    setInputMode(snapshot.inputMode || "pdf");
    setSelectedLeadId(snapshot.selectedLeadId || "");
    setSelectedOpportunityId(snapshot.selectedOpportunityId || "");
    setDuplicate(snapshot.duplicate || null);
    setSourceLead(snapshot.sourceLead || null);
    setResearch(snapshot.research || null);
    setB3(snapshot.b3 || null);
    setFit(snapshot.fit || null);
    setOutreach(snapshot.outreach || null);
    setOutreachQuality(snapshot.outreachQuality || null);
    setOutreachQualityOverride(snapshot.outreachQualityOverride || null);
    setManualLead(snapshot.manualLead || {});
    setSavedLead(snapshot.savedLead || null);
    setOverwriteConfirmed(Boolean(snapshot.overwriteConfirmed));
    setActiveIndex(Number(snapshot.currentStep || 0));
    setNotice(`Draft run #${run.id} resumed. No AI generation was started.`);
  }

  async function discardDraft() {
    if (!draftRunId || !window.confirm("Discard this saved draft run? This does not delete any lead data.")) return;
    setBusy("draft"); setError(""); setNotice("");
    try {
      await automationApi.discardDraft(draftRunId);
      setDraftRunId(null);
      setRunRecord(null);
      const list = await automationApi.listDrafts().catch(() => ({ drafts: [] as AutomationRunRecord[] }));
      setDrafts(list.drafts || []);
      setNotice("Draft discarded. Lead data was not deleted.");
    } catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  async function saveManualLead() {
    if (!String(manualLead.name || "").trim()) { setError("Add at least a lead name before saving a manual lead."); return; }
    setBusy("save"); setError(""); setNotice("");
    try {
      const result = await automationApi.createLead(manualLeadDraft(manualLead));
      setSavedLead(result.lead);
      setActiveIndex(7);
      if (draftRunId) await automationApi.updateDraft(draftRunId, { ...draftSnapshot(), savedLead: result.lead, reviewStatus: "saved" });
      setNotice("Manual lead saved without AI generation.");
    } catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  async function chooseFile(next: File | null) {
    setInputMode("pdf");
    resetRun(false);
    setFile(next);
    if (!next) return;
    const validation = validatePdf(next);
    if (validation) { setFileError(validation); return; }
    setBusy("duplicate");
    try {
      const result = await automationApi.checkDuplicate(next);
      setDuplicate(result);
      setActiveIndex(result.duplicate ? 0 : 1);
    } catch (caught) {
      setFileError(messageOf(caught));
    } finally {
      setBusy("");
    }
  }

  async function extractPdf() {
    if (!file || duplicate?.duplicate) return;
    setBusy("research"); setError("");
    try {
      const result = await automationApi.researchPdf(file);
      const nextResearch = { ...result.research, companyMatch: result.companyMatch || result.research.companyMatch };
      setResearch(nextResearch);
      setActiveIndex(nextResearch.companyMatch?.decision === "pending_confirmation" || nextResearch.companyMatch?.decision === "unassigned" ? 2 : 4);
    } catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  async function loadExistingLead() {
    const id = Number(selectedLeadId);
    if (!id) return;
    setInputMode("existing");
    setBusy("existing"); setError(""); resetRun(false);
    try {
      const lead = await automationApi.getLead(id);
      const generated = await automationApi.researchLead(id);
      const merged = mergeExistingResearch(lead, generated);
      setSourceLead(lead);
      setResearch(merged);
      if (lead.b3Snapshot || lead.b3Card) setB3({ b3Snapshot: lead.b3Snapshot, b3Card: lead.b3Card, confidence: lead.confidence, reused: true, automationStage: { status: "reused", reason: "Existing company intelligence is available." } });
      if (lead.inofitOffer) {
        const opportunity = { id: "existing-fit", title: "Existing collaboration fit", whyFit: lead.inofitOffer, firstScope: lead.inofitOffer, score: lead.priorityScore || 0 };
        setFit({ inofitOffer: lead.inofitOffer, companyInofitOffer: lead.companyInofitOffer, companyInofitStatus: lead.companyInofitOffer ? "reused" : "skipped", opportunities: [opportunity], recommendedId: opportunity.id, confidence: lead.confidence });
        setSelectedOpportunityId(opportunity.id);
      }
      if (lead.msg) setOutreach({ primaryChannel: lead.messageType || lead.platform, linkedin: lead.msg, salutationChoice: lead.salutationChoice, salutationReason: lead.salutationReason, outreachInternalNote: lead.outreachInternalNote });
      setOutreachQuality(null); setOutreachQualityOverride(null);
      setActiveIndex(merged.companyMatch?.decision === "pending_confirmation" || merged.companyMatch?.decision === "unassigned" ? 2 : lead.b3Snapshot || lead.b3Card ? lead.inofitOffer ? lead.msg ? 7 : 6 : 5 : 4);
    } catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  function confirmExistingCompany() {
    if (!research?.companyMatch?.company) return;
    setResearch({ ...research, companyMatch: { ...research.companyMatch, decision: "auto_link", status: "existing_company_reused", confidence: "high", score: Math.max(80, research.companyMatch.score), explanation: `${research.companyMatch.explanation} Confirmed by user.`, signals: [...(research.companyMatch.signals || []), { signal: "manual_confirmation", score: 100, detail: "Company match confirmed by user." }] } });
    setActiveIndex(4);
  }

  function createNewCompanyChoice() {
    if (!research?.companyMatch) return;
    setResearch({ ...research, companyMatch: { ...research.companyMatch, decision: "create_new", status: "new_company_required", confidence: "low", company: null, explanation: "User chose to create a new account from the extracted company identity." } });
    setActiveIndex(4);
  }

  function leaveCompanyUnassigned() {
    if (!research?.companyMatch) return;
    setResearch({ ...research, companyMatch: { ...research.companyMatch, decision: "unassigned", status: "unassigned", company: null, explanation: "Company was left unassigned. Company-level intelligence will be skipped." } });
    setActiveIndex(4);
  }

  async function buildB3() {
    if (!research) return;
    if (companyBlocked) { setError("Confirm a company or explicitly keep it unassigned before continuing."); setActiveIndex(2); return; }
    if (b3 && !window.confirm("B3 already exists. Generate again and replace the current preview?")) return;
    setBusy("b3"); setError("");
    try { const result = await automationApi.buildB3({ research, pdfText: research.sourcePdfText || "" }); setB3(result); setActiveIndex(5); }
    catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  async function buildFit() {
    if (!research) return;
    if (!b3 && research.companyMatch?.decision !== "unassigned") { setError("Complete the company B3 step first."); return; }
    if (fit && !window.confirm("InoFit already exists. Generate a new preview?")) return;
    setBusy("fit"); setError("");
    try {
      const result = await automationApi.buildOpportunities({ research, b3: b3 || skippedB3(research) });
      setFit(result);
      const id = result.recommendedId || result.opportunities?.[0]?.id || "";
      setSelectedOpportunityId(id); setActiveIndex(6);
    } catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  async function buildOutreach(force = false) {
    if (!research || !fit || !selectedOpportunity) return;
    if (outreach && !force && !window.confirm("An outreach draft already exists. Improve and replace the current preview?")) return;
    setBusy("outreach"); setError("");
    try { setOutreach(await automationApi.buildOutreach({ research, b3: b3 || skippedB3(research), fit, selectedOpportunity })); setOutreachQuality(null); setOutreachQualityOverride(null); setActiveIndex(7); }
    catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  async function saveToCrm() {
    if (!research || !outreach) return;
    if (outreach.relationshipReviewRequired) {
      setError(outreach.relationshipReviewMessage || "Relationship type needs review before outreach generation.");
      return;
    }
    if (!outreachQuality) { setError("Run the Content Quality check and review the outreach before saving it to CRM."); return; }
    if (outreachQuality.status === "blocked") { setError("Content Quality found a hard safety block. Revise the outreach before saving it to CRM."); return; }
    if (outreachQuality.status === "warning" && !outreachQualityOverride) { setError("Review the quality warnings and explicitly approve them before saving this outreach."); return; }
    if (sourceLead && !overwriteConfirmed) {
      document.getElementById("crm-save-confirmation")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy("save"); setError("");
    try {
      const draft = automationLeadDraft(research, b3, fit, outreach, selectedOpportunity);
      let result: { lead: Lead };
      if (sourceLead?.id) result = await automationApi.updateLead(sourceLead.id, { ...sourceLead, ...draft, id: sourceLead.id });
      else {
        const duplicateResult = await automationApi.duplicates(draft);
        if (duplicateResult.duplicates?.length) throw new Error("A duplicate appeared before save. Open All Leads and review the existing record.");
        result = await automationApi.createLead(draft);
      }
      setSavedLead(result.lead); setActiveIndex(7);
      if (draftRunId) await automationApi.updateDraft(draftRunId, { ...draftSnapshot(), savedLead: result.lead, reviewStatus: "saved" });
    } catch (caught) { setError(messageOf(caught)); }
    finally { setBusy(""); }
  }

  function outreachQualityRequest() {
    if (!outreach || !research) throw new Error("Create a reviewable outreach draft before running Content Quality.");
    const content = primaryMessage(outreach).trim();
    if (!content) throw new Error("The outreach draft is empty.");
    const channel = hasText(outreach.linkedin) ? "linkedin" : hasText(outreach.email) ? "email" : "whatsapp";
    const leadId = Number(sourceLead?.id || selectedLeadId || 0);
    const runId = Number(research.automationRunId || draftRunId || 0);
    if (!leadId && !runId) throw new Error("Save the automation run as a draft before storing its quality review.");
    return { contentType: "outreach_message" as const, entityType: leadId ? "lead" as const : "system" as const,
      entityId: leadId || runId, content, channel,
      sourceFacts: { leadName: research.lead.name || "", companyName: research.lead.company || "", role: research.lead.jobTitle || "",
        knownEmails: [research.lead.email].filter(Boolean), knownPhones: [research.lead.phone].filter(Boolean),
        relationshipType: outreach.relationshipType || selectedOpportunity?.type || "", hasSourceEvidence: Boolean(research.externalEvidenceSummary?.length) },
      controls: { autoSend: false, sendConfirmed: false, deliveryMode: channel === "email" ? "confirmation_only" : "copy_only" } };
  }

  async function runOutreachQuality(ai = false) {
    if (ai && !window.confirm("Run an AI quality review? It will only add feedback and will not rewrite, approve, copy, or send the outreach.")) return;
    setOutreachQualityMode(ai ? "aiRunning" : "checking");setError("");setNotice("");
    try {
      const quality = ai ? await contentQualityApi.aiReview(outreachQualityRequest()) : await contentQualityApi.check(outreachQualityRequest());
      setOutreachQuality(quality);setOutreachQualityOverride(null);
      setNotice(ai ? "AI quality review complete. The outreach was not changed or sent." : "Deterministic Content Quality check complete.");
    } catch (caught) { setError(messageOf(caught)); }
    finally { setOutreachQualityMode("idle"); }
  }

  function approveOutreachWarnings() { setOutreachOverrideConfirmed(false);setOutreachOverrideOpen(true); }
  function confirmOutreachWarnings() {
    if (!outreachQuality || outreachQuality.status !== "warning" || !outreachOverrideConfirmed) return;
    const overrideAt = new Date().toISOString();
    setOutreachQualityOverride({ overrideByUser: true, overrideAt,
      overrideReason: "I reviewed these warnings and want to use this outreach.", overriddenQualityStatus: "warning",
      qualityIssuesAtOverride: [...outreachQuality.issues, ...outreachQuality.warnings] });
    setOutreachOverrideOpen(false);setOutreachOverrideConfirmed(false);
    setNotice("Outreach marked reviewed with warnings. LinkedIn and WhatsApp remain copy-only; Gmail still requires final confirmation.");
  }

  async function copyReviewedOutreach() {
    if (!outreach || !outreachQuality || outreachQuality.status === "blocked" || outreachQuality.status === "warning" && !outreachQualityOverride) {
      setError("Run Content Quality and approve any review warnings before copying this outreach.");return;
    }
    await copyText(primaryMessage(outreach));setNotice("Reviewed outreach copied for manual delivery. Nothing was sent.");
  }

  function editOutreach(value: OutreachResult) { setOutreach(value);setOutreachQuality(null);setOutreachQualityOverride(null); }

  function resetRun(clearFile = true) {
    if (clearFile) setFile(null);
    setDuplicate(null); setSourceLead(null); setResearch(null); setB3(null); setFit(null); setOutreach(null);setOutreachQuality(null);setOutreachQualityOverride(null);setOutreachQualityMode("idle");setOutreachOverrideOpen(false);setOutreachOverrideConfirmed(false);
    setSelectedOpportunityId(""); setError(""); setFileError(""); setActiveIndex(0); setOverwriteConfirmed(false); setSavedLead(null); setRunRecord(null); setNotice("");
  }

  const summaryGroups = groupStages(stages, error);
  return <div className="leadAutomationStudio">
    <header className="automationStudioHeader">
      <div><span className="uiEyebrow">Review-first workflow studio</span><h1>Lead Automation</h1><p>Turn a PDF, existing CRM record, or manual lead into reviewed, resumable intelligence.</p></div>
      <div className="automationButtonRow">
        <button onClick={() => onNavigate("leads")}><ArrowLeft size={16} /> All Leads</button>
        <button onClick={saveDraft} disabled={Boolean(busy)}><Save size={16} /> Save draft</button>
        {draftRunId && <button onClick={discardDraft} disabled={Boolean(busy)}><X size={16} /> Discard draft</button>}
        {(research || Object.values(manualLead).some(Boolean)) && <button onClick={() => resetRun()}><X size={16} /> Cancel run</button>}
      </div>
    </header>

    <section className="automationDraftBar">
      <div>
        <span className="uiEyebrow">Draft-safe automation</span>
        <p>Leaving this page does not need to discard your reviewed work. Resuming restores cached outputs and edits only; regeneration stays explicit.</p>
      </div>
      <div className="automationButtonRow">
        {drafts.slice(0, 3).map((run) => <button key={run.id} onClick={() => resumeDraft(run)}>Resume #{run.id}</button>)}
        {!drafts.length && <span>No saved drafts yet</span>}
      </div>
    </section>

    <AutomationStepper stages={stages} activeIndex={activeIndex} onSelect={setActiveIndex} />
    {busy && <div className="automationProgressBar" role="status"><LoaderCircle className="spin" size={16} /> {busyLabel(busy)}</div>}
    {notice && <div className="automationNoticeBar" role="status"><Check size={17} /><span>{notice}</span><button className="iconButton" onClick={() => setNotice("")} aria-label="Dismiss notice"><X size={15} /></button></div>}
    {error && <div className="automationErrorBar" role="alert"><TriangleAlert size={17} /><span>{error}</span><button className="iconButton" onClick={() => setError("")} aria-label="Dismiss error"><X size={15} /></button></div>}

    {!research && <div className="automationStudioStartGrid">
      <section className="automationModePanel">
        <span className="uiEyebrow">Input mode</span>
        <div className="automationModeButtons" role="tablist" aria-label="Lead automation input mode">
          {(["pdf", "existing", "manual"] as AutomationInputMode[]).map((mode) => <button key={mode} className={inputMode === mode ? "active" : ""} onClick={() => setInputMode(mode)}>{mode === "pdf" ? "PDF" : mode === "existing" ? "Existing lead" : "Manual lead"}</button>)}
        </div>
        <p>PDF and existing-lead research only run from their explicit buttons. Manual entry saves a CRM lead without AI.</p>
      </section>
      {inputMode === "pdf" && <PdfUploadCard onOpenLead={onOpenLead} />}
      {inputMode === "existing" && <section className="existingLeadAutomation">
        <div><span className="uiEyebrow">Existing CRM lead</span><h2>Run with saved context</h2><p>Research is only started after you choose a lead. Existing intelligence is never replaced without confirmation.</p></div>
        <ExistingLeadPicker leads={existingLeads} selectedId={selectedLeadId} onSelect={setSelectedLeadId} />
        <button className="primary" onClick={loadExistingLead} disabled={!selectedLeadId || Boolean(busy)}>{busy === "existing" ? <LoaderCircle className="spin" size={16} /> : <Sparkles size={16} />} Start reviewed run</button>
      </section>}
      {inputMode === "manual" && <ManualLeadEntry lead={manualLead} onChange={setManualLead} onSave={saveManualLead} busy={busy === "save"} />}
    </div>}

    {research && <>
      <section className="automationStudioCommandRow">
        <div><span className="uiEyebrow">Next best action</span><h2>{nextAction(stages, companyBlocked)}</h2><p>{nextActionReason(stages, companyBlocked)}</p></div>
        <div className="automationButtonRow">
          {activeIndex >= 4 && stages[4].status !== "generated" && stages[4].status !== "reused" && research.companyMatch?.decision !== "unassigned" && <button className="primary" onClick={buildB3} disabled={Boolean(busy)}><Sparkles size={16} /> Generate / reuse B3</button>}
          {activeIndex >= 4 && research.companyMatch?.decision === "unassigned" && !fit && <button className="primary" onClick={buildFit} disabled={Boolean(busy)}>Continue without company B3</button>}
          {b3 && !fit && <button className="primary" onClick={buildFit} disabled={Boolean(busy)}><Sparkles size={16} /> Generate InoFit</button>}
          {fit && !outreach && <button className="primary" onClick={() => buildOutreach()} disabled={Boolean(busy || !selectedOpportunity)}><Sparkles size={16} /> Draft outreach</button>}
          {outreach && !savedLead && !requiresOverwriteConfirmation && <button className="primary" onClick={saveToCrm} disabled={Boolean(busy)}><Save size={16} /> Save to CRM</button>}
          {research && <button onClick={() => { setManualLead({ ...research.lead, ...manualLead }); setInputMode("manual"); }}><Pencil size={16} /> Edit manually</button>}
          {requiresOverwriteConfirmation && <button onClick={() => document.getElementById("crm-save-confirmation")?.scrollIntoView({ behavior: "smooth", block: "center" })}>Review save confirmation</button>}
          {savedLead?.id && <button className="primary" onClick={() => onOpenLead(Number(savedLead.id))}>Open saved profile</button>}
        </div>
      </section>

      <div className="automationStudioWorkspace">
        <main className="automationStudioMain">
          <LeadPreview research={research} onDetails={() => setDrawer({ title: "Extracted lead identity", summary: "Review the fields before saving.", content: research.lead })} />
          {inputMode === "manual" && <ManualLeadEntry lead={manualLead} onChange={setManualLead} onSave={saveManualLead} busy={busy === "save"} />}
          <CompanyMatchPanel match={research.companyMatch} proposedName={String(research.lead.company || "")} onConfirm={confirmExistingCompany} onCreateNew={createNewCompanyChoice} onLeaveUnassigned={leaveCompanyUnassigned} onReview={() => setDrawer({ title: "Company match review", summary: research.companyMatch?.explanation, content: research.companyMatch })} />
          <div className="automationPreviewGrid">
            <IntelligencePreview type="P3" value={research.p3Snapshot || research.p3Card} status="generated" summary={excerpt(research.p3Snapshot || research.p3Card)} onDetails={() => setDrawer({ title: "P3 Person Intelligence", summary: research.confidence, content: research.p3Snapshot || research.p3Card })} />
            <IntelligencePreview type="B3" value={b3?.b3Snapshot || b3?.b3Card} status={stages[4].status} summary={b3Summary(b3)} onDetails={() => setDrawer({ title: "B3 Company Intelligence", summary: b3?.confidence, content: b3?.b3Snapshot || b3?.b3Card })} />
            <IntelligencePreview type="InoFit" value={fit?.companyInofitOffer} status={fit?.companyInofitStatus || stages[5].status} summary={excerpt(fit?.companyInofitOffer)} onDetails={() => setDrawer({ title: "Company InoFit", summary: fit?.confidence, content: fit?.companyInofitOffer })} />
            <IntelligencePreview type="InoFit" value={fit?.inofitOffer} status={fit ? "generated" : "needs_review"} summary={excerpt(fit?.inofitOffer)} onDetails={() => setDrawer({ title: "Lead Entry InoFit", summary: fit?.confidence, content: fit?.inofitOffer })} />
          </div>
          {fit && <section className="automationOpportunityPanel"><header><div><span className="uiEyebrow">Recommended entry angle</span><h2>Select the outreach direction</h2></div><AIChip>Lead + account context</AIChip></header><OpportunitySelector fit={fit} selectedId={selectedOpportunity?.id || ""} onSelect={setSelectedOpportunityId} /></section>}
          {outreach && <OutreachDraftPanel outreach={outreach} onDetails={() => setDrawer({ title: "Outreach draft", summary: `${research.lead.name || "Lead"} · ${research.lead.company || "No confirmed company"}`, content: outreach, mode: "outreach" })} />}
          {requiresOverwriteConfirmation && <section className="overwriteConfirmation" id="crm-save-confirmation">
            <header>
              <div><span className="uiEyebrow">Final review</span><h2>Confirm CRM update</h2><p>This will replace the existing lead intelligence and message fields with the reviewed result.</p></div>
              <TriangleAlert size={20} aria-hidden="true" />
            </header>
            <label className="overwriteCheckboxRow">
              <input type="checkbox" checked={overwriteConfirmed} onChange={(event) => { setOverwriteConfirmed(event.target.checked); if (event.target.checked) setError(""); }} />
              <span>I understand and want to update this CRM lead.</span>
            </label>
            <div className="automationMutedNote"><TriangleAlert size={15} /> Existing P3, B3, InoFit, and outreach fields may be replaced by this reviewed run.</div>
            <div className="automationButtonRow end">
              <button onClick={() => setDrawer({ title: "Outreach draft", summary: `${research.lead.name || "Lead"} · ${research.lead.company || "No confirmed company"}`, content: outreach, mode: "outreach" })}>Review draft</button>
              <button className="primary" onClick={saveToCrm} disabled={!overwriteConfirmed || Boolean(busy)}>{busy === "save" ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Save to CRM</button>
            </div>
          </section>}
        </main>
        <aside className="automationStudioRail">
          <GenerationSummary groups={summaryGroups} />
          <SourceEvidencePreview research={research} onDetails={() => setDrawer({ title: "Source evidence", summary: research.evidenceLimitations || research.confidence, content: sourceEvidenceText(research) })} />
          <AuditPreview stages={stages} runId={research.automationRunId} runRecord={runRecord} />
        </aside>
      </div>
    </>}

    {savedLead && <section className="automationSaveSuccess"><Check size={20} /><div><strong>Saved to CRM</strong><p>{savedLead.name} is ready in the reviewed lead profile.</p></div><button onClick={() => resetRun()}>Start another run</button></section>}

    <SideDrawer open={Boolean(drawer)} onClose={() => setDrawer(null)} title={drawer?.title || "Details"} summary={drawer?.summary} actions={drawer?.mode === "outreach" && outreach ? <><button onClick={() => void copyReviewedOutreach()} disabled={!outreachQuality || outreachQuality.status === "blocked" || outreachQuality.status === "warning" && !outreachQualityOverride}><Clipboard size={15} /> Copy reviewed</button><button className="primary" onClick={saveToCrm} disabled={Boolean(busy || savedLead || !outreachQuality || outreachQuality.status === "blocked" || outreachQuality.status === "warning" && !outreachQualityOverride || requiresOverwriteConfirmation && !overwriteConfirmed)}><Save size={15} /> Save</button></> : undefined} className="automationDetailDrawer">
      {drawer?.mode === "outreach" && outreach ? <OutreachEditor outreach={outreach} lead={research?.lead} quality={outreachQuality} qualityMode={outreachQualityMode} onChange={editOutreach} onImprove={() => buildOutreach(true)} onCheck={() => void runOutreachQuality(false)} onAiReview={() => void runOutreachQuality(true)} onApproveWarning={approveOutreachWarnings} busy={busy === "outreach"} /> : <FormattedDetails value={drawer?.content} />}
    </SideDrawer>
    <GlassModal open={outreachOverrideOpen} onClose={() => { setOutreachOverrideOpen(false);setOutreachOverrideConfirmed(false); }} title="Approve outreach with warnings" summary="Explicit human override · nothing is sent"><div className="qualityConfirmModal"><p>The current findings are reviewable quality or policy warnings. The override will be retained in the saved automation draft metadata.</p><label className="gmailFinalCheck"><input type="checkbox" checked={outreachOverrideConfirmed} onChange={event => setOutreachOverrideConfirmed(event.target.checked)}/><span>I reviewed these warnings and want to use this outreach.</span></label><div className="drawerButtonRow"><button onClick={() => setOutreachOverrideOpen(false)}>Cancel</button><button className="primary" onClick={confirmOutreachWarnings} disabled={!outreachOverrideConfirmed}>Mark reviewed with warnings</button></div></div></GlassModal>
  </div>;
}

function ExistingLeadPicker({ leads, selectedId, onSelect }: {
  leads: Lead[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);
  const activeIndexRef = useRef(0);
  const visibleLeadsRef = useRef<Lead[]>([]);
  const listId = useId();
  const sortedLeads = useMemo(() => [...leads].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" })), [leads]);
  const selectedLead = useMemo(() => sortedLeads.find((lead) => String(lead.id || "") === selectedId), [selectedId, sortedLeads]);
  const searchedLeads = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (term.length < LEAD_PICKER_MIN_QUERY) return [];
    return sortedLeads.filter((lead) => leadSearchText(lead).includes(term));
  }, [query, sortedLeads]);
  const visibleLeads = useMemo(() => searchedLeads.slice(0, LEAD_PICKER_RESULT_LIMIT), [searchedLeads]);
  const hiddenMatchCount = Math.max(0, searchedLeads.length - visibleLeads.length);

  useEffect(() => {
    visibleLeadsRef.current = visibleLeads;
    setActiveIndex((current) => Math.min(current, Math.max(visibleLeads.length - 1, 0)));
  }, [visibleLeads]);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const timer = window.setTimeout(() => searchRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  const activeLead = visibleLeads[activeIndex];
  const activeOptionId = activeLead ? `${listId}-option-${String(activeLead.id || activeIndex)}` : undefined;
  const openPicker = () => { setQuery(""); setActiveIndex(0); setOpen(true); };
  const chooseLead = (lead: Lead) => {
    onSelect(String(lead.id || ""));
    setQuery("");
    setOpen(false);
  };
  const moveActive = (direction: 1 | -1) => {
    if (!visibleLeads.length) return;
    setActiveIndex((current) => (current + direction + visibleLeads.length) % visibleLeads.length);
  };
  const chooseActiveLead = () => {
    const active = visibleLeadsRef.current[activeIndexRef.current] || visibleLeadsRef.current[0];
    if (active) chooseLead(active);
  };

  return <div className="existingLeadPicker">
    <span className="existingLeadPickerLabel">Select lead</span>
    <button
      type="button"
      className="existingLeadPickerTrigger"
      aria-label="Choose an existing CRM lead"
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={openPicker}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          openPicker();
        }
      }}
    >
      <span>
        <strong>{selectedLead?.name || "Choose a lead..."}</strong>
        <small>{selectedLead ? leadMeta(selectedLead) || "No company or role set" : "Search by name, company, or role"}</small>
      </span>
      <Search size={16} aria-hidden="true" />
    </button>
    <GlassModal open={open} onClose={() => setOpen(false)} title="Choose an existing lead" summary="Search by name, company, or role before starting a reviewed run." className="existingLeadPickerDialog">
      <div className="existingLeadPickerSearch">
        <Search size={16} aria-hidden="true" />
        <input
          ref={searchRef}
          value={query}
          onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }}
          onKeyDown={(event) => {
            if (event.key === "Escape") { event.preventDefault(); setOpen(false); }
            if (event.key === "ArrowDown") { event.preventDefault(); moveActive(1); }
            if (event.key === "ArrowUp") { event.preventDefault(); moveActive(-1); }
            if (event.key === "Enter") { event.preventDefault(); chooseActiveLead(); }
          }}
          placeholder="Search by name, company, or role"
          aria-label="Search by name, company, or role"
          aria-controls={listId}
          aria-activedescendant={activeOptionId}
          autoComplete="off"
        />
      </div>
      {query.trim().length < LEAD_PICKER_MIN_QUERY ? <div className="existingLeadPickerPrompt">Search by name, company, or role</div> : <>
        <div className="existingLeadPickerCount" aria-live="polite">
          {searchedLeads.length ? `${searchedLeads.length} match${searchedLeads.length === 1 ? "" : "es"}${hiddenMatchCount ? ", refine your search" : ""}` : "No leads match this search."}
        </div>
        <div id={listId} className="existingLeadPickerList" role="listbox" aria-label="Existing CRM leads">
          {visibleLeads.map((lead, index) => {
            const id = String(lead.id || "");
            const selected = id === selectedId;
            return <button
              id={`${listId}-option-${id || index}`}
              key={id || `${lead.name}-${index}`}
              type="button"
              role="option"
              aria-selected={selected}
              className={index === activeIndex ? "active" : ""}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => chooseLead(lead)}
            >
              <span>
                <strong>{lead.name || "Unnamed lead"}</strong>
                <small>{leadMeta(lead) || "No company or role set"}</small>
              </span>
              <span className="existingLeadPickerChips">
                {lead.contactCategory && <em>{lead.contactCategory}</em>}
                {lead.companyMatchStatus && <em>{humanize(lead.companyMatchStatus)}</em>}
                {selected && <Check size={15} aria-hidden="true" />}
              </span>
            </button>;
          })}
        </div>
      </>}
    </GlassModal>
  </div>;
}

function ManualLeadEntry({ lead, onChange, onSave, busy }: {
  lead: Partial<Lead>;
  onChange: (lead: Partial<Lead>) => void;
  onSave: () => void;
  busy: boolean;
}) {
  const update = (key: keyof Lead, value: string) => onChange({ ...lead, [key]: value });
  return <section className="manualLeadEntry">
    <div>
      <span className="uiEyebrow">Manual lead</span>
      <h2>Create or edit without AI</h2>
      <p>Use this when there is no PDF yet or you want to preserve human edits before any optional generation.</p>
    </div>
    <div className="manualLeadGrid">
      <label><span>Name</span><input value={lead.name || ""} onChange={(event) => update("name", event.target.value)} placeholder="Lead name" /></label>
      <label><span>Company</span><input value={lead.company || ""} onChange={(event) => update("company", event.target.value)} placeholder="Company" /></label>
      <label><span>Job title</span><input value={lead.jobTitle || ""} onChange={(event) => update("jobTitle", event.target.value)} placeholder="Role" /></label>
      <label><span>Email</span><input value={lead.email || ""} onChange={(event) => update("email", event.target.value)} placeholder="name@example.com" /></label>
      <label><span>Phone / WhatsApp</span><input value={lead.phone || ""} onChange={(event) => update("phone", event.target.value)} placeholder="+1..." /></label>
      <label><span>LinkedIn / Web</span><input value={lead.linkedinUrl || lead.webAddress || ""} onChange={(event) => onChange({ ...lead, linkedinUrl: event.target.value, webAddress: event.target.value })} placeholder="https://linkedin.com/in/..." /></label>
      <label><span>Location</span><input value={lead.location || ""} onChange={(event) => update("location", event.target.value)} placeholder="City, country" /></label>
      <label><span>Category</span><input value={lead.contactCategory || ""} onChange={(event) => update("contactCategory", event.target.value)} placeholder="Buyer, partner, candidate..." /></label>
    </div>
    <div className="automationMutedNote"><TriangleAlert size={15} /> Saving manual lead does not generate P3, B3, InoFit, or outreach. Those remain explicit follow-up actions.</div>
    <div className="automationButtonRow end">
      <button className="primary" onClick={onSave} disabled={busy}>{busy ? <LoaderCircle className="spin" size={16} /> : <Save size={16} />} Save manual lead</button>
    </div>
  </section>;
}

function leadMeta(lead: Lead) {
  return [lead.accountName || lead.company, lead.jobTitle].filter(Boolean).join(" · ");
}

function leadSearchText(lead: Lead) {
  return [lead.name, lead.accountName, lead.company, lead.jobTitle, lead.email, lead.linkedinUrl, lead.webAddress].filter(Boolean).join(" ").toLowerCase();
}

function GenerationSummary({ groups }: { groups: Record<string, AutomationStage[]> }) {
  const order = ["generated", "reused", "skipped", "pending_confirmation", "needs_review", "failed"];
  return <section className="automationGenerationSummary"><header><span className="uiEyebrow">Run summary</span><h3>Generation & reuse</h3></header>{order.map((key) => groups[key]?.length ? <div className="generationGroup" key={key} data-status={key}><b>{key.replace("_", " ")}</b><span>{groups[key].map((item) => item.label).join(" · ")}</span></div> : null)}{groups.warnings?.length ? <div className="generationWarning"><TriangleAlert size={15} /> {groups.warnings.map((item) => item.reason || item.label).join(" · ")}</div> : null}</section>;
}

function AuditPreview({ stages, runId, runRecord }: { stages: AutomationStage[]; runId?: number; runRecord: AutomationRunRecord | null }) {
  const status = runRecord?.status || (stages.some((item) => item.status === "failed") ? "Failed" : stages[7].status === "generated" ? "Complete" : "In progress");
  return <section className="automationAuditPreview"><header><div><span className="uiEyebrow">Audit preview</span><h3>{runId ? `Run #${runId}` : "Review-only run"}</h3></div><StatusChip status={status} /></header><ul>{stages.slice(0, 5).map((stage) => <li key={stage.key}><span data-status={stage.status} /><b>{stage.label}</b><small>{stage.status.replace("_", " ")}</small></li>)}</ul>{runRecord?.warnings?.length ? <div className="generationWarning"><TriangleAlert size={14} /> {runRecord.warnings.slice(0, 2).join(" · ")}</div> : null}</section>;
}

function OutreachEditor({ outreach, lead, quality, qualityMode, onChange, onImprove, onCheck, onAiReview, onApproveWarning, busy }: { outreach: OutreachResult; lead?: Partial<Lead>; quality: ContentQualityResult | null; qualityMode: "idle" | "checking" | "aiRunning"; onChange: (value: OutreachResult) => void; onImprove: () => void; onCheck: () => void; onAiReview: () => void; onApproveWarning: () => void; busy: boolean }) {
  if (outreach.relationshipReviewRequired) return <div className="automationOutreachEditor"><div className="automationMutedNote"><TriangleAlert size={15} /> {outreach.relationshipReviewMessage || "Relationship type needs review before outreach generation."}</div><p>Confirm a Customer, Sales partner, Investor, or Strategic advisor direction in the selected outreach opportunity, then generate again.</p></div>;
  const channel = hasText(outreach.linkedin) ? "linkedin" : hasText(outreach.email) ? "email" : "whatsapp";
  const value = reportText(outreach[channel]);
  return <div className="automationOutreachEditor">
    <div className="outreachQualityGrid"><div><span>Lead</span><b>{lead?.name || "Not set"}</b></div><div><span>Company</span><b>{lead?.company || "Unassigned"}</b></div><div><span>Message type</span><b>{lead?.messageType || outreach.primaryChannel || "Outreach"}</b></div><div><span>Platform</span><b>{lead?.platform || outreach.primaryChannel || channel}</b></div><div><span>Quality</span><b>{value.length >= 120 ? "Ready for review" : "Needs context"}</b></div><div><span>CTA strength</span><b>{/call|meeting|conversation|discuss/i.test(value) ? "Clear" : "Review"}</b></div></div>
    <label><span>Edit draft</span><textarea value={value} rows={15} onChange={(event) => onChange({ ...outreach, [channel]: event.target.value })} /></label>
    {value.length < 120 && <div className="automationMutedNote"><TriangleAlert size={15} /> The draft is short or missing context. Review before saving.</div>}
    <ContentQualityPanel quality={quality} checking={qualityMode === "checking"} aiRunning={qualityMode === "aiRunning"} onEdit={() => document.querySelector<HTMLTextAreaElement>(".automationOutreachEditor textarea")?.focus()} onCheck={onCheck} onAiReview={onAiReview} onApproveWarning={onApproveWarning}/>
    <div className="automationButtonRow"><button onClick={() => document.querySelector<HTMLTextAreaElement>(".automationOutreachEditor textarea")?.focus()}><Pencil size={15} /> Edit</button><button className="primary" onClick={onImprove} disabled={busy}>{busy ? <LoaderCircle className="spin" size={15} /> : <RefreshCw size={15} />} Improve</button></div>
  </div>;
}

function FormattedDetails({ value }: { value: unknown }) {
  if (!value) return <EmptyState title="No detail available" description="This optional output has not been generated." icon={<FileSearch size={20} />} />;
  if (typeof value === "object" && !Array.isArray(value)) return <dl className="automationDetailsList">{Object.entries(value as Record<string, unknown>).filter(([, item]) => hasText(item)).map(([key, item]) => <div key={key}><dt>{humanize(key)}</dt><dd>{reportText(item)}</dd></div>)}</dl>;
  return <div className="automationFormattedText">{reportText(value).split(/\n+/).filter(Boolean).map((line, index) => <p key={`${line.slice(0, 20)}-${index}`}>{line.replace(/^[-*#]+\s*/, "")}</p>)}</div>;
}

function deriveStages(input: { file: File | null; duplicate: DuplicateCheck | null; research: ResearchResult | null; b3: B3Result | null; fit: FitResult | null; outreach: OutreachResult | null; savedLead: Lead | null }): AutomationStage[] {
  const { file, duplicate, research, b3, fit, outreach, savedLead } = input;
  const match = research?.companyMatch;
  const matchStatus: AutomationStageStatus = !research ? "needs_review" : match?.decision === "auto_link" ? "reused" : match?.decision === "create_new" ? "generated" : match?.decision === "pending_confirmation" ? "pending_confirmation" : "skipped";
  const b3Status: AutomationStageStatus = !research ? "needs_review" : match?.decision === "unassigned" ? "skipped" : b3?.automationStage?.status || (b3?.reused ? "reused" : b3 ? "generated" : match?.decision === "pending_confirmation" ? "pending_confirmation" : "needs_review");
  const statuses: AutomationStageStatus[] = [
    duplicate?.duplicate ? "failed" : file ? "generated" : "needs_review",
    research?.lead?.name ? "generated" : research ? "needs_review" : "needs_review",
    matchStatus,
    research?.p3Snapshot || research?.p3Card ? sourceHasP3Reuse(research) ? "reused" : "generated" : research ? "failed" : "needs_review",
    b3Status,
    fit ? "generated" : match?.decision === "unassigned" ? "skipped" : "needs_review",
    outreach?.relationshipReviewRequired ? "needs_review" : outreach ? "generated" : "needs_review",
    savedLead ? "generated" : "needs_review"
  ];
  return stageMeta.map(([key, label, description], index) => ({ key, label, description, status: statuses[index], reason: stageReason(key, statuses[index], match, b3, fit) }));
}

function stageReason(key: AutomationStageKey, status: AutomationStageStatus, match?: ResearchResult["companyMatch"], b3?: B3Result | null, fit?: FitResult | null) {
  if (key === "match_company") return match?.explanation || "Company identity has not been reviewed.";
  if (key === "generate_b3") return b3?.automationStage?.reason || (status === "skipped" ? "No confirmed company is available." : "Company B3 awaits an explicit action.");
  if (key === "generate_inofit" && fit?.companyInofitStatus === "skipped") return "Company InoFit was skipped; lead entry fit may still be available.";
  return status.replace("_", " ");
}

function groupStages(stages: AutomationStage[], error: string) {
  const groups: Record<string, AutomationStage[]> = {};
  stages.forEach((stage) => { (groups[stage.status] ||= []).push(stage); });
  groups.warnings = [...(groups.pending_confirmation || []), ...(error ? [{ key: "save_crm" as const, label: "Current issue", description: "", status: "failed" as const, reason: error }] : [])];
  return groups;
}

function automationLeadDraft(research: ResearchResult, b3: B3Result | null, fit: FitResult | null, outreach: OutreachResult, selected?: FitOpportunity | null): Lead {
  const base = research.lead || {};
  return {
    name: String(base.name || ""), linkedinUrl: String(base.linkedinUrl || base.webAddress || ""), webAddress: String(base.linkedinUrl || base.webAddress || ""),
    email: String(base.email || ""), phone: String(base.phone || ""), company: String(base.company || ""), jobTitle: String(base.jobTitle || ""), location: String(base.location || ""),
    contactCategory: String(base.contactCategory || selected?.type || ""), messageType: String(base.messageType || outreach.primaryChannel || "LinkedIn"), platform: String(base.platform || outreach.primaryChannel || "LinkedIn"),
    priorityScore: Number(base.priorityScore || selected?.score || 0), priorityLevel: String(base.priorityLevel || ""), priorityAction: String(base.priorityAction || selected?.cta || ""),
    msg: primaryMessage(outreach), p3Snapshot: reportText(research.p3Snapshot), p3Card: reportText(research.p3Card), b3Snapshot: reportText(b3?.b3Snapshot), b3Card: reportText(b3?.b3Card),
    inofitOffer: reportText(fit?.inofitOffer || selected?.firstScope), confidence: [research.confidence, b3?.confidence, fit?.confidence].filter(Boolean).join(" | "),
    evidenceLimitations: [research.evidenceLimitations, b3?.evidenceLimitations].filter(Boolean).join("\n"), salutationChoice: outreach.salutationChoice || "", salutationReason: outreach.salutationReason || "",
    outreachInternalNote: outreach.outreachInternalNote || selected?.whyFit || "", automationRunId: research.automationRunId, automationSourceText: research.sourcePdfText,
    companyInofitOffer: reportText(fit?.companyInofitOffer), opportunityDraft: selected as unknown as Record<string, unknown>,
    confirmedCompanyId: research.companyMatch?.decision === "auto_link" ? research.companyMatch.company?.id : undefined
  };
}

function manualLeadDraft(lead: Partial<Lead>): Lead {
  return {
    name: String(lead.name || ""),
    linkedinUrl: String(lead.linkedinUrl || lead.webAddress || ""),
    webAddress: String(lead.webAddress || lead.linkedinUrl || ""),
    email: String(lead.email || ""),
    phone: String(lead.phone || ""),
    company: String(lead.company || lead.accountName || ""),
    jobTitle: String(lead.jobTitle || ""),
    location: String(lead.location || ""),
    contactCategory: String(lead.contactCategory || ""),
    messageType: String(lead.messageType || "Manual"),
    platform: String(lead.platform || "Manual"),
    priorityScore: Number(lead.priorityScore || 0),
    priorityLevel: String(lead.priorityLevel || ""),
    priorityAction: String(lead.priorityAction || ""),
    msg: String(lead.msg || ""),
    p3Snapshot: String(lead.p3Snapshot || ""),
    p3Card: String(lead.p3Card || ""),
    b3Snapshot: String(lead.b3Snapshot || ""),
    b3Card: String(lead.b3Card || ""),
    inofitOffer: String(lead.inofitOffer || ""),
    confidence: String(lead.confidence || "manual_entry"),
    evidenceLimitations: String(lead.evidenceLimitations || "Manual entry; no AI research was generated."),
    salutationChoice: String(lead.salutationChoice || ""),
    salutationReason: String(lead.salutationReason || ""),
    outreachInternalNote: String(lead.outreachInternalNote || "")
  };
}

function mergeExistingResearch(lead: Lead, research: ResearchResult): ResearchResult {
  return { ...research, lead: { ...lead, ...(research.lead || {}), name: research.lead?.name || lead.name, company: research.lead?.company || lead.company, jobTitle: research.lead?.jobTitle || lead.jobTitle, location: research.lead?.location || lead.location, email: research.lead?.email || lead.email, phone: research.lead?.phone || lead.phone, linkedinUrl: research.lead?.linkedinUrl || lead.linkedinUrl || lead.webAddress }, p3Snapshot: research.p3Snapshot || lead.p3Snapshot, p3Card: research.p3Card || lead.p3Card, confidence: research.confidence || lead.confidence, evidenceLimitations: research.evidenceLimitations || lead.evidenceLimitations };
}

function validatePdf(file: File) {
  if (!file.name.toLowerCase().endsWith(".pdf") || (file.type && file.type !== "application/pdf")) return "Choose a valid PDF file.";
  if (file.size === 0) return "The selected PDF is empty.";
  if (file.size > MAX_PDF_BYTES) return "PDF files must be 20 MB or smaller.";
  return "";
}
function sourceEvidenceText(research: ResearchResult) { return [
  `PDF text: ${excerpt(research.sourcePdfText, 900) || "Available after import"}`,
  `Role: ${research.lead.jobTitle || "Not found"}`,
  `Company: ${research.lead.company || "Not found"}`,
  `Contact: ${[research.lead.email, research.lead.phone, research.lead.linkedinUrl].filter(Boolean).join(" · ") || "Not found"}`,
  `Confidence: ${research.confidence || "Not stated"}`,
  `Limitations: ${research.evidenceLimitations || "None stated"}`
].join("\n\n"); }
function skippedB3(research: ResearchResult): B3Result { return { b3Snapshot: "", b3Card: "", evidenceLimitations: research.companyMatch?.explanation || "Company is unassigned." }; }
function fallbackOpportunity(fit: FitResult | null): FitOpportunity | null { return fit?.inofitOffer ? { id: "fit-summary", title: "Recommended collaboration angle", firstScope: reportText(fit.inofitOffer), whyFit: reportText(fit.inofitOffer), score: 0 } : null; }
function sourceHasP3Reuse(research: ResearchResult) { return !research.sourcePdfText; }
function isSettled(status: AutomationStageStatus) { return status === "generated" || status === "reused" || status === "skipped"; }
function nextAction(stages: AutomationStage[], blocked: boolean) { if (blocked) return "Resolve the company decision"; const next = stages.find((stage) => !isSettled(stage.status)); return next?.label || "Review and save the result"; }
function nextActionReason(stages: AutomationStage[], blocked: boolean) { if (blocked) return "Company-level intelligence stays paused until the match is confirmed or intentionally left unassigned."; const next = stages.find((stage) => !isSettled(stage.status)); return next?.reason || "The reviewed run is ready for CRM."; }
function primaryMessage(outreach: OutreachResult) { return reportText(outreach.linkedin || outreach.email || outreach.whatsapp); }
function hasText(value: unknown) { return Boolean(reportText(value).trim()); }
function humanize(value: string) { return value.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/_/g, " ").replace(/^./, (letter) => letter.toUpperCase()); }
function busyLabel(value: string) { return ({ duplicate: "Checking for duplicate leads...", research: "Extracting lead and P3 intelligence...", existing: "Researching the selected lead...", b3: "Generating or reusing company B3...", fit: "Generating collaboration fit...", outreach: "Drafting outreach...", save: "Saving reviewed intelligence to CRM...", draft: "Saving draft run..." } as Record<string, string>)[value] || "Working..."; }
function copyText(value: string) { if (value) navigator.clipboard.writeText(value).catch(() => undefined); }
