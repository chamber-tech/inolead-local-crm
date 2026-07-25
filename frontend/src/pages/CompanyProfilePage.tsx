import { useCallback, useEffect, useState } from "react";
import { Search } from "lucide-react";
import { companiesApi } from "../api/companies.api";
import {
  AccountIntelligenceCard,
  CompanyAuditStatus,
  CompanyB3Carousel,
  CompanyEntryBrief,
  CompanyHero,
  CompanyInoFitMap,
  CompanyTimeline,
  ContactDiscoveryPlan,
  RelationshipMap
} from "../components/companies";
import { SourceEvidenceList } from "../components/leads";
import { intelligenceSections } from "../components/leads/lead-display";
import { EmptyState, GlassModal, SideDrawer } from "../components/ui";
import type { B3Draft, CompanyProfileBundle } from "../types/company";
import { IntelligenceCompletionStack, type CompletionItem } from "../components/intelligence";
import type { AuditItem, AuditRun } from "../types/lead";
import { messageOf as safeMessageOf } from "../utils/errors";

type Drawer = "discovery" | "evidence" | "audit" | null;
type Detail = "b3" | "inofit" | null;
type B3Phase = "setup" | "generating" | "review" | "applying";
type B3Flow = { open: boolean; phase: B3Phase; draft: B3Draft | null; confirmReplace: boolean; error: string };

const closedB3Flow: B3Flow = { open: false, phase: "setup", draft: null, confirmReplace: false, error: "" };

export function CompanyProfilePage({ id, onOpenLead, onNavigate, initialDiscovery = false }: { id: number; onOpenLead: (id: number) => void; onNavigate: (page: string) => void; initialDiscovery?: boolean }) {
  const [bundle, setBundle] = useState<CompanyProfileBundle | null>(null);
  const [auditRuns, setAuditRuns] = useState<AuditRun[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [actionError, setActionError] = useState("");
  const [drawer, setDrawer] = useState<Drawer>(initialDiscovery ? "discovery" : null);
  const [detail, setDetail] = useState<Detail>(null);
  const [b3Flow, setB3Flow] = useState<B3Flow>(closedB3Flow);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const company = await companiesApi.get(id);
      const results = await Promise.allSettled([companiesApi.entryBrief(id), companiesApi.auditItems(id), companiesApi.evidence(id), companiesApi.timeline(id), companiesApi.auditRuns()]);
      setBundle({
        company,
        brief: results[0].status === "fulfilled" ? results[0].value : null,
        audit: results[1].status === "fulfilled" ? results[1].value : [],
        evidence: results[2].status === "fulfilled" ? results[2].value : [],
        timeline: results[3].status === "fulfilled" ? results[3].value : []
      });
      setAuditRuns(results[4].status === "fulfilled" ? results[4].value : null);
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (initialDiscovery) setDrawer("discovery"); }, [initialDiscovery, id]);

  const openB3Workflow = () => {
    setActionError("");
    setB3Flow({ ...closedB3Flow, open: true });
  };

  const updateDraft = (patch: Partial<B3Draft>) => {
    setB3Flow((current) => ({ ...current, draft: { snapshot: "", card: "", ...current.draft, ...patch } }));
  };

  const generateB3Draft = async () => {
    if (!bundle) return;
    if (bundle.company.b3 && !b3Flow.confirmReplace) {
      setB3Flow((current) => ({ ...current, error: "Confirm that you want to prepare a replacement draft before generating." }));
      return;
    }
    setB3Flow((current) => ({ ...current, phase: "generating", error: "" }));
    try {
      const result = await companiesApi.generateB3Draft(id, Boolean(bundle.company.b3));
      setB3Flow((current) => ({ ...current, phase: "review", draft: result.draft, error: "" }));
    } catch (caught) {
      setB3Flow((current) => ({ ...current, phase: "setup", error: messageOf(caught) }));
    }
  };

  const applyB3Draft = async () => {
    if (!bundle || !b3Flow.draft) return;
    if (bundle.company.b3 && !b3Flow.confirmReplace) {
      setB3Flow((current) => ({ ...current, error: "Confirm replacement before applying this B3 draft." }));
      return;
    }
    setB3Flow((current) => ({ ...current, phase: "applying", error: "" }));
    try {
      await companiesApi.applyB3(id, b3Flow.draft, Boolean(bundle.company.b3));
      await load();
      setB3Flow(closedB3Flow);
    } catch (caught) {
      setB3Flow((current) => ({ ...current, phase: "review", error: messageOf(caught) }));
    }
  };

  const generateInofit = async () => {
    setBusy("inofit");
    setActionError("");
    try {
      await companiesApi.generateInofit(id);
      await load();
    } catch (caught) {
      setActionError(messageOf(caught));
    } finally {
      setBusy("");
    }
  };

  if (loading) return <div className="profileLoading"><span /><b>Loading account intelligence...</b></div>;
  if (error || !bundle) return <EmptyState title="Company profile unavailable" description={error || "Company not found."} />;

  const { company, brief, audit, evidence, timeline } = bundle;
  const bestId = brief?.payload?.best_entry_person?.id;
  const briefComplete = Boolean(brief?.payload?.main_opportunity && brief?.payload?.next_company_action);
  const completion: CompletionItem[] = [
    !company.b3 && { id: "b3", title: "Missing Company B3", why: "Business context and need hypotheses are unavailable.", action: "Generate and review B3 before applying it.", requiresAi: true, onAction: openB3Workflow, actionLabel: "Generate B3" },
    !company.inofit && { id: "fit", title: "Missing Company InoFit", why: "The account-level offer map is unavailable.", action: company.b3 ? "Generate Company InoFit." : "Complete Company B3 before InoFit.", requiresAi: true, onAction: company.b3 ? generateInofit : openB3Workflow, actionLabel: company.b3 ? "Generate InoFit" : "Generate B3 first" },
    !briefComplete && { id: "brief", title: "Missing or incomplete Company Entry Brief", why: "The entry strategy is not decision-ready.", action: "Refresh deterministic account context.", onAction: () => setDrawer("audit"), actionLabel: "View quality" },
    !company.leads.length && { id: "contacts", title: "Contact discovery recommended", why: "No known relationship path exists for this account.", action: "Identify an operating owner and economic buyer.", onAction: () => setDrawer("discovery"), actionLabel: "Find contacts" },
    !evidence.length && { id: "evidence", title: "Missing company source evidence", why: "Company facts and inferences cannot be reviewed.", action: "Add verified company evidence.", onAction: () => setDrawer("evidence"), actionLabel: "View evidence" }
  ].filter(Boolean) as CompletionItem[];
  const localIssues = completion.map((item, index): AuditItem => ({ id: -(index + 1), entity_type: "company", entity_id: id, issue_type: item.title, severity: "medium", reason: item.title, recommended_action: item.action, status: "open" }));
  const allIssues = [...audit, ...localIssues.filter((local) => !audit.some((item) => item.reason.toLowerCase().includes(local.issue_type.replace(/^Missing /, "").toLowerCase()) || item.issue_type === local.issue_type))];
  const auditAvailable = Boolean(auditRuns?.length);
  const auditDate = auditRuns?.[0]?.completed_at || auditRuns?.[0]?.created_at;

  return <section className="companyIntelligencePage">
    <CompanyHero company={company} auditCount={allIssues.length} busy={busy} onFind={() => setDrawer("discovery")} onAddLead={() => onNavigate("automation")} onGenerateB3={openB3Workflow} onGenerateInofit={generateInofit} onExport={() => window.print()} />
    {actionError && <div className="inlineActionError">{actionError}</div>}
    <div className="companyDecisionZone">
      <CompanyEntryBrief brief={briefComplete ? brief : null} />
      <AccountIntelligenceCard company={company} brief={brief} />
    </div>
    <div className="companyCockpitGrid">
      <main className="companyCockpitMain">
        <div className="companyArtifactGrid"><CompanyB3Carousel company={company} onGenerate={openB3Workflow} onOpen={() => setDetail("b3")} /><CompanyInoFitMap company={company} onGenerate={generateInofit} onOpen={() => setDetail("inofit")} /></div>
      </main>
      <aside className="companyCockpitRail">
        <ContactDiscoveryPlan company={company} onAddLead={() => onNavigate("automation")} />
        <CompanyTimeline events={timeline} />
        <button className="evidenceLauncher" onClick={() => setDrawer("evidence")}><Search size={17} /><span><b>Company source evidence</b><small>{evidence.length} cached source{evidence.length === 1 ? "" : "s"} · hidden by default</small></span></button>
      </aside>
    </div>
    <div className="companyLowerContextGrid">
      <RelationshipMap leads={company.leads} bestId={bestId} onOpen={onOpenLead} />
      <div className="companyQualityStack"><IntelligenceCompletionStack items={completion} title="Account intelligence completion" /><CompanyAuditStatus items={allIssues} auditAvailable={auditAvailable} auditDate={auditDate} onOpen={() => setDrawer("audit")} /></div>
    </div>

    <B3ReviewWorkflow flow={b3Flow} hasExisting={Boolean(company.b3)} companyName={company.name} onClose={() => setB3Flow(closedB3Flow)} onConfirmReplace={(value) => setB3Flow((current) => ({ ...current, confirmReplace: value, error: "" }))} onGenerate={() => void generateB3Draft()} onDraft={updateDraft} onApply={() => void applyB3Draft()} />
    <GlassModal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail === "b3" ? "Full Company B3" : "Full Company InoFit"} summary="Company-level cached intelligence"><div className="readableReport">{intelligenceSections(detail === "b3" ? company.b3?.snapshot || company.b3?.card : company.inofit?.offer, detail === "b3" ? "companyB3" : "companyInofit").map((item) => <section key={item.key}><h3>{item.title}</h3><p>{item.body}</p></section>)}</div></GlassModal>
    <SideDrawer open={drawer === "discovery"} onClose={() => setDrawer(null)} title="Contact discovery" summary="No web crawling · copy a search or add a known lead"><ContactDiscoveryPlan company={company} onAddLead={() => onNavigate("automation")} /></SideDrawer>
    <SideDrawer open={drawer === "evidence"} onClose={() => setDrawer(null)} title="Company source evidence" summary="Full source text remains collapsed"><SourceEvidenceList evidence={evidence} /></SideDrawer>
    <SideDrawer open={drawer === "audit"} onClose={() => setDrawer(null)} title="Company audit items" summary={`${allIssues.length} unresolved issue${allIssues.length === 1 ? "" : "s"}`}><div className="auditDrawerList">{allIssues.map((item) => <article key={item.id}><span className="uiChip tone-warning">{item.issue_type}</span><h3>{item.reason}</h3><p>{item.recommended_action}</p></article>)}</div></SideDrawer>
  </section>;
}

function B3ReviewWorkflow({ flow, hasExisting, companyName, onClose, onConfirmReplace, onGenerate, onDraft, onApply }: {
  flow: B3Flow;
  hasExisting: boolean;
  companyName: string;
  onClose: () => void;
  onConfirmReplace: (value: boolean) => void;
  onGenerate: () => void;
  onDraft: (patch: Partial<B3Draft>) => void;
  onApply: () => void;
}) {
  const draft = flow.draft || { snapshot: "", card: "", confidence: "", evidenceLimitations: "" };
  const busy = flow.phase === "generating" || flow.phase === "applying";
  return <GlassModal open={flow.open} onClose={onClose} title={hasExisting ? "Review Company B3" : "Generate Company B3"} summary="Generate a draft, review/edit it, then apply explicitly. Nothing is saved on open.">
    <div className="b3Workflow">
      {flow.phase === "setup" && <div className="b3WorkflowSetup">
        <span className="uiEyebrow">Setup</span>
        <h3>{hasExisting ? `Prepare a replacement B3 for ${companyName}` : `Prepare a B3 draft for ${companyName}`}</h3>
        <p>Generation uses current company context, known contacts, and cached source evidence. The draft will stay editable until you apply it.</p>
        {hasExisting && <label className="reviewConfirm"><input type="checkbox" checked={flow.confirmReplace} onChange={(event) => onConfirmReplace(event.target.checked)} />I understand this prepares a replacement draft for the existing B3.</label>}
        {flow.error && <div className="inlineActionError">{flow.error}</div>}
        <div className="drawerButtonRow"><button onClick={onClose}>Cancel</button><button className="primary" onClick={onGenerate} disabled={hasExisting && !flow.confirmReplace}>Generate review draft</button></div>
      </div>}
      {flow.phase === "generating" && <div className="b3WorkflowLoading"><span className="profileLoading"><span /><b>Generating B3 draft for review...</b></span><p>No profile data is being overwritten.</p></div>}
      {(flow.phase === "review" || flow.phase === "applying") && <div className="b3WorkflowReview">
        <span className="uiEyebrow">Review draft</span>
        <label>B3 snapshot<textarea rows={8} value={draft.snapshot} onChange={(event) => onDraft({ snapshot: event.target.value })} /></label>
        <label>B3 card<textarea rows={8} value={draft.card} onChange={(event) => onDraft({ card: event.target.value })} /></label>
        <div className="b3DraftMeta">
          <label>Confidence<input value={draft.confidence || ""} onChange={(event) => onDraft({ confidence: event.target.value })} /></label>
          <label>Evidence limitations<input value={draft.evidenceLimitations || ""} onChange={(event) => onDraft({ evidenceLimitations: event.target.value })} /></label>
        </div>
        {hasExisting && <label className="reviewConfirm"><input type="checkbox" checked={flow.confirmReplace} onChange={(event) => onConfirmReplace(event.target.checked)} />Apply this draft as the replacement B3 for this company.</label>}
        {flow.error && <div className="inlineActionError">{flow.error}</div>}
        <div className="drawerButtonRow"><button onClick={onClose} disabled={busy}>Cancel</button><button className="primary" onClick={onApply} disabled={busy || (!draft.snapshot.trim() && !draft.card.trim()) || (hasExisting && !flow.confirmReplace)}>{flow.phase === "applying" ? "Applying..." : "Apply reviewed B3"}</button></div>
      </div>}
    </div>
  </GlassModal>;
}

function messageOf(error: unknown) {
  const message = safeMessageOf(error);
  if (message.includes("named parameters")) return "B3 generation could not start because the AI request format was rejected. Please retry after this update.";
  if (message.includes("Request failed")) return "The B3 workflow could not complete. Review the company context and try again.";
  return message;
}
