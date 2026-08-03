import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Archive, ArrowRight, CheckCircle2, Clipboard, Download, FileText, Link2, RefreshCw, Save, Search, ShieldCheck, Sparkles } from "lucide-react";
import { proposalsApi } from "../api/proposals.api";
import type { ProposalWorkspace, SalesArtifactDetail, SalesArtifactItem } from "../types/proposal";
import { ContentQualityBadge } from "../components/quality";
import { SideDrawer } from "../components/ui";
import { messageOf } from "../utils/errors";
import { CommandWidget, EntityHeader, TrustCenter } from "../components/workspace";

export type ProposalStudioTarget = { leadId?: number; companyId?: number | null; meetingId?: number | null; sourceEventId?: number | null };
type Relationship = "CUSTOMER" | "SALES_PARTNER" | "INVESTOR" | "STRATEGIC_ADVISOR";
type QueueKey = "needs_draft" | "drafts" | "needs_review" | "quality_warning" | "ready" | "completed" | "archived";

const artifactTypes = [
  ["customer_system_fit_plan", "Customer System Fit Plan", "CUSTOMER"],
  ["client_solution_fit_note", "One-page Client Solution Fit Note", "SALES_PARTNER"],
  ["partner_opportunity_map", "Partner Opportunity Map", "SALES_PARTNER"],
  ["investment_growth_brief", "InoFamily Investment & Growth Brief", "INVESTOR"],
  ["portfolio_systems_opportunity_map", "Portfolio Systems Opportunity Map", "INVESTOR"],
  ["meeting_proposal", "Meeting-based Proposal Draft", "ANY"],
  ["scope_outline", "Scope / Proposal Outline", "ANY"],
  ["follow_up_summary", "Sales Follow-up Artifact Summary", "ANY"]
] as const;
const queues: Array<{ key: QueueKey; label: string; reason: string }> = [
  { key: "needs_draft", label: "Needs draft", reason: "Handoffs and requests awaiting explicit generation" },
  { key: "drafts", label: "Drafts", reason: "Outlines and working drafts" },
  { key: "needs_review", label: "Needs review", reason: "Editable content awaiting human review" },
  { key: "quality_warning", label: "Quality warning", reason: "Blocked or warning content needing action" },
  { key: "ready", label: "Ready to use", reason: "Reviewed and approved for local use" },
  { key: "completed", label: "Exported / completed", reason: "Explicit exports and manual delivery records" },
  { key: "archived", label: "Archived", reason: "Closed artifact records" }
];

export function ProposalStudioPage({ onOpenLead, onOpenCompany, initialTarget }: {
  onOpenLead: (id: number) => void; onOpenCompany: (id: number) => void; initialTarget?: ProposalStudioTarget | null;
}) {
  const [workspace, setWorkspace] = useState<ProposalWorkspace | null>(null);
  const [detail, setDetail] = useState<SalesArtifactDetail | null>(null);
  const [queue, setQueue] = useState<QueueKey>("needs_draft");
  const [search, setSearch] = useState(""); const [typeFilter, setTypeFilter] = useState("all"); const [sourceFilter, setSourceFilter] = useState("all");
  const [requestOpen, setRequestOpen] = useState(false); const [exportOpen, setExportOpen] = useState(false);
  const [requestSource, setRequestSource] = useState<SalesArtifactItem | null>(null);
  const [busy, setBusy] = useState(""); const [notice, setNotice] = useState(""); const [error, setError] = useState("");

  useEffect(() => { void load(); }, [initialTarget?.leadId, initialTarget?.meetingId, initialTarget?.sourceEventId]);
  async function load(preferred?: SalesArtifactItem) {
    try {
      const data = await proposalsApi.workspace(); setWorkspace(data);
      const target = preferred || findTarget(data.items, initialTarget) || detail?.item || data.items[0];
      if (target) { setQueue(queueOf(target)); setDetail(await proposalsApi.detail(target.kind, target.id)); }
      else setDetail(null);
    } catch (err) { setError(messageOf(err)); }
  }
  async function select(item: SalesArtifactItem) { setError(""); setNotice(""); setDetail(await proposalsApi.detail(item.kind, item.id)); }
  async function run(label: string, action: () => Promise<SalesArtifactDetail | void>) {
    setBusy(label); setError(""); setNotice("");
    try { const result = await action(); if (result) setDetail(result); setNotice(label); await load(result?.item); }
    catch (err) { setError(messageOf(err)); } finally { setBusy(""); }
  }
  const allItems = workspace?.items || [];
  const visible = useMemo(() => allItems.filter(item => queueOf(item) === queue && matches(item, search, typeFilter, sourceFilter)), [allItems, queue, search, typeFilter, sourceFilter]);
  const selected = detail?.item || null;
  const quality = detail?.quality?.[0] || null;
  const canExport = selected?.kind === "artifact" && ["export_ready", "reviewed", "exported", "sent"].includes(selected.status) && quality?.status !== "blocked";

  const create = (body: Record<string, unknown>) => run("Artifact request created. Generate content explicitly when ready.", async () => {
    const source = requestSource;
    setRequestOpen(false); setRequestSource(null);
    return proposalsApi.create({ leadId: source?.leadId || initialTarget?.leadId || null, companyId: source?.companyId || initialTarget?.companyId || null,
      meetingId: source?.meetingId || initialTarget?.meetingId || null, sourceEventId: source?.sourceEventId || initialTarget?.sourceEventId || null,
      recommendedAngle: source?.recommendedAngle || "", language: "English", tone: "executive", templateStyle: "minimal", ...body });
  });
  const generate = () => {
    if (!selected || selected.kind !== "artifact") return;
    if (selected.markdownContent && !window.confirm("Generate a new full draft version? The current content will be preserved in version history.")) return;
    void run("A new reviewable draft was generated.", () => proposalsApi.generateDraft(selected.id, { outlineConfirmed: true }));
  };
  const review = () => {
    if (!selected || selected.kind !== "artifact" || quality?.status === "blocked") return;
    const override = quality?.status === "warning";
    if (override && !window.confirm("Quality warnings remain. Approve this reviewed artifact with an explicit warning override?")) return;
    void run("Artifact reviewed and marked ready to use.", () => proposalsApi.review(selected.id, { qualityOverride: override, reviewNote: "Reviewed in Sales Artifact Studio" }));
  };
  const copy = async () => { if (!selected?.markdownContent) return; await navigator.clipboard.writeText(selected.markdownContent); setNotice("Artifact copied locally. Nothing was sent."); };
  const download = async () => {
    if (!selected || selected.kind !== "artifact" || !canExport) return;
    await run("Markdown exported locally.", async () => { const result = await proposalsApi.exportMarkdown(selected.id); const url = URL.createObjectURL(new Blob([result.markdown], { type: "text/markdown;charset=utf-8" })); const link = document.createElement("a"); link.href = url; link.download = result.filename; link.click(); URL.revokeObjectURL(url); setExportOpen(false); return result.detail; });
  };

  const proposalDecision = selected?.nextAction || (selected ? "Review and advance this artifact" : "Create a reviewed sales artifact");
  const proposalStage = selected ? readable(selected.status) : "No artifact selected";
  const evidenceSources = detail?.context?.evidence || [];
  return <section className="proposalStudioPage workspaceSystemPage">
    <EntityHeader
      eyebrow="Proposal workspace"
      title={selected?.title || "Sales Artifact Studio"}
      subtitle={selected ? [selected.leadName, selected.companyName, artifactLabel(selected.artifactType)].filter(Boolean).join(" · ") : "Review-first commercial artifacts"}
      badges={[
        {label:proposalStage,tone:selected?.status==="reviewed"||selected?.status==="export_ready"?"success":"info"},
        ...(selected?.relationshipType?[{label:relationshipLabel(selected.relationshipType),tone:"neutral" as const}]:[]),
        ...(quality?[{label:`Quality ${readable(quality.status)}`,tone:quality.status==="blocked"?"warning" as const:quality.status==="passed"?"success" as const:"info" as const}]:[])
      ]}
      stage={proposalStage}
      nextAction={proposalDecision}
      actions={<><button className="primary" onClick={() => { setRequestSource(null); setRequestOpen(true); }}><FileText size={15}/>New artifact</button><button onClick={() => void load(selected || undefined)} disabled={Boolean(busy)}><RefreshCw size={15}/>Refresh</button></>}
    />
    <CommandWidget
      decision={proposalDecision}
      why={selected?.objective || selected?.recommendedAngle || "A qualified handoff needs a reviewable commercial artifact."}
      nextAction={selected?.kind==="candidate"?"Create an artifact request":!selected?.markdownContent?"Generate a draft explicitly":quality?.status==="blocked"?"Improve blocked content":!quality?"Run quality check":"Review and approve"}
      flow={[
        {label:"Now",value:selected?.kind==="candidate"?"Create request":!selected?.markdownContent?"Generate":"Review"},
        {label:"Next",value:"Quality gate"},
        {label:"Later",value:"Copy or export"}
      ]}
      primaryAction={<button className="primary" disabled={!selected||Boolean(busy)} onClick={()=>{if(!selected)return;if(selected.kind==="candidate"){setRequestSource(selected);setRequestOpen(true);}else if(!selected.markdownContent)generate();else void run("Quality check completed.",()=>proposalsApi.qualityCheck(selected.id));}}>{selected?.kind==="candidate"?"Create request":!selected?.markdownContent?"Generate draft":"Run quality"}</button>}
      secondaryActions={<><button disabled={!selected?.markdownContent} onClick={()=>void copy()}>Copy</button><button disabled={!canExport} onClick={()=>setExportOpen(true)}>Export</button></>}
    />
    {(error || notice) && <div className={`studioNotice ${error ? "error" : ""}`}>{error || notice}</div>}
    <div className="proposalStudioGrid">
      <aside className="artifactQueueRail">
        <div className="proposalSearch"><Search size={14}/><input aria-label="Search artifacts" value={search} onChange={event => setSearch(event.target.value)} placeholder="Lead, company, artifact…"/></div>
        <div className="proposalFilters"><select aria-label="Artifact type filter" value={typeFilter} onChange={event => setTypeFilter(event.target.value)}><option value="all">All artifact types</option>{artifactTypes.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select><select aria-label="Artifact source filter" value={sourceFilter} onChange={event => setSourceFilter(event.target.value)}><option value="all">All sources</option><option value="Conversation">Conversation</option><option value="Meeting">Meeting</option><option value="Manual">Manual</option></select></div>
        <nav>{queues.map(entry => <button key={entry.key} className={queue === entry.key ? "active" : ""} onClick={() => setQueue(entry.key)}><span>{entry.label}</span><b>{allItems.filter(item => queueOf(item) === entry.key).length}</b><small>{entry.reason}</small></button>)}</nav>
        <div className="artifactListStrip">{visible.length ? visible.map(item => <button key={item.key} className={selected?.key === item.key ? "selected" : ""} onClick={() => void select(item)}><span><b>{artifactLabel(item.artifactType)}</b><small>{item.leadName || "Unlinked lead"} · {item.companyName || "Company not linked"}</small><em>{sourceOf(item)} · {readable(item.status)} · {item.nextAction}</em></span></button>) : <p className="compactEmpty">No matching artifacts in this queue.</p>}</div>
      </aside>
      <main className="artifactStudioPanel">{detail && selected ? <>
        <header className="artifactWorkspaceHeader"><div><span className="uiEyebrow">{sourceOf(selected)} source</span><h2>{selected.title}</h2><p>{selected.leadName || "Lead not linked"} · {selected.companyName || "Company not linked"}</p></div><div><span className="artifactStatus">{readable(selected.status)}</span><span className="relationshipChip">{relationshipLabel(selected.relationshipType) || "Relationship review needed"}</span>{quality && <ContentQualityBadge quality={quality} compact/>}</div></header>
        <section className="artifactSourceStrip"><div><small>Artifact</small><b>{artifactLabel(selected.artifactType)}</b></div><div><small>Audience</small><b>{relationshipLabel(selected.relationshipType) || "Select when creating"}</b></div><div><small>Source context</small><b>{selected.sourceLabel || sourceOf(selected)}</b></div><div><small>Next action</small><b>{selected.nextAction || "Review context"}</b></div></section>
        <div className="artifactPrimaryActions">{selected.kind === "candidate" ? <button className="primary" onClick={() => { setRequestSource(selected); setRequestOpen(true); }}><Sparkles size={15}/>Create artifact request</button> : <><button onClick={generate} disabled={Boolean(busy)}><Sparkles size={15}/>{selected.markdownContent ? "Improve full artifact" : "Generate draft"}</button><button onClick={() => void run("Quality check completed.", () => proposalsApi.qualityCheck(selected.id))} disabled={Boolean(busy) || !selected.markdownContent}><ShieldCheck size={15}/>Run quality check</button><button onClick={review} disabled={Boolean(busy) || !selected.markdownContent || quality?.status === "blocked"}><CheckCircle2 size={15}/>Mark reviewed / ready</button><button onClick={() => void copy()} disabled={!selected.markdownContent}><Clipboard size={15}/>Copy</button><button onClick={() => setExportOpen(true)} disabled={!canExport}><Download size={15}/>Export</button></>}</div>
        {selected.kind === "artifact" ? <StructuredEditor detail={detail} busy={Boolean(busy)} onSave={(content, markdownContent) => void run("Reviewed edits saved as a new version.", () => proposalsApi.update(selected.id, { content, markdownContent, changeNote: "Structured human edit" }))} onImprove={(sectionKey, instruction) => void run("Section improvement added as a reviewable version.", () => proposalsApi.regenerateSection(selected.id, { sectionKey, instruction, mode: "save_new_version" }))}/> : <CandidateBrief item={selected}/>}
      </> : <div className="premiumEmptyState"><Sparkles size={28}/><strong>No artifact selected</strong><p>Create a request or choose a handoff.</p></div>}</main>
      <aside className="artifactContextRail"><ContextRail detail={detail} googleReason={workspace?.google.reason || ""} onOpenLead={onOpenLead} onOpenCompany={onOpenCompany}/></aside>
    </div>
    <TrustCenter
      activity={(detail?.versions||[]).slice(0,3).map((version:any)=>({label:version.changeNote||`Version ${version.versionNumber||version.id}`,detail:version.createdAt||version.created_at,tone:"info"}))}
      evidenceCount={evidenceSources.length}
      sources={[...new Set(evidenceSources.map((item:any)=>String(item.source_type||item.sourceType||"Source")))].slice(0,4)}
      confidence={quality?`${quality.score}/100`:"Needs quality check"}
      auditStatus={quality?.status?readable(quality.status):"Not checked"}
      relationships={<span>{relationshipLabel(selected?.relationshipType)||"Needs review"}</span>}
      onOpenEvidence={selected?.leadId?()=>onOpenLead(Number(selected.leadId)):undefined}
      onOpenAudit={selected?.kind==="artifact"&&selected.markdownContent?()=>void run("Quality check completed.",()=>proposalsApi.qualityCheck(selected.id)):undefined}
    />
    <RequestDrawer open={requestOpen} selected={requestSource} onClose={() => { setRequestOpen(false); setRequestSource(null); }} onCreate={create}/>
    <SideDrawer open={exportOpen} onClose={() => setExportOpen(false)} title="Export reviewed artifact" summary="Local export only. No Google file or email is created."><div className="exportOptions"><p>Quality: <b>{quality?.status || "not checked"}</b>. The artifact must be reviewed and not blocked.</p><button className="primary" disabled={!canExport} onClick={() => void download()}><Download size={15}/>Export Markdown</button><button disabled title="Google creation is not configured"><Link2 size={15}/>Google Docs / Slides unavailable</button><small>{workspace?.google.reason}</small></div></SideDrawer>
  </section>;
}

function StructuredEditor({ detail, busy, onSave, onImprove }: { detail: SalesArtifactDetail; busy: boolean; onSave: (content: Record<string, unknown>, markdown: string) => void; onImprove: (key: string, instruction: string) => void }) {
  const [content, setContent] = useState<Record<string, unknown>>({}); const [activeImprove, setActiveImprove] = useState(""); const [instruction, setInstruction] = useState("");
  useEffect(() => setContent(detail.item.content || {}), [detail.item.id, detail.item.updatedAt, detail.item.markdownContent]);
  const entries = Object.entries(content).filter(([key]) => key !== "title");
  if (!entries.length) return <section className="artifactBodyPreview"><span className="uiEyebrow">Structured workspace</span><h3>Draft not generated</h3><p>Generate explicitly to create editable, artifact-specific sections. Existing content is never overwritten silently.</p></section>;
  return <section className="structuredArtifactEditor"><header><div><span className="uiEyebrow">Structured review surface</span><h3>Edit every section before use</h3></div><button className="primary" disabled={busy} onClick={() => onSave(content, markdownFromContent(detail.item.title, content))}><Save size={15}/>Save reviewed edits</button></header>{entries.map(([key, value]) => <article key={key}><div><label htmlFor={`artifact-${key}`}>{readable(key)}</label><button onClick={() => { setActiveImprove(activeImprove === key ? "" : key); setInstruction(""); }}>Improve section</button></div>{Array.isArray(value) ? <textarea id={`artifact-${key}`} rows={5} value={value.map(text).join("\n")} onChange={event => setContent(current => ({ ...current, [key]: event.target.value.split(/\n+/).map(item => item.trim()).filter(Boolean) }))}/> : <textarea id={`artifact-${key}`} rows={5} value={text(value)} onChange={event => setContent(current => ({ ...current, [key]: event.target.value }))}/>} {activeImprove === key && <div className="sectionImprove"><input value={instruction} onChange={event => setInstruction(event.target.value)} placeholder="Improvement direction"/><button disabled={!instruction.trim() || busy} onClick={() => { onImprove(key, instruction); setActiveImprove(""); }}>Create reviewable section version</button></div>}</article>)}</section>;
}

function CandidateBrief({ item }: { item: SalesArtifactItem }) { return <section className="artifactBodyPreview"><span className="uiEyebrow">Handoff brief</span><h3>{item.objective || "Commercial artifact requested"}</h3><p>{item.recommendedAngle || "Review the lead, company, and source event before creating an artifact request."}</p><b>No content has been generated.</b></section>; }
function ContextRail({ detail, googleReason, onOpenLead, onOpenCompany }: { detail: SalesArtifactDetail | null; googleReason: string; onOpenLead: (id: number) => void; onOpenCompany: (id: number) => void }) {
  const item = detail?.item; const context = detail?.context; const quality = detail?.quality?.[0]; const missing = [!item?.relationshipType && "relationship type", !context?.evidence?.length && "source evidence", !item?.markdownContent && "generated draft", !quality && "quality check"].filter(Boolean);
  return <div className="contextRailStack"><section><span className="uiEyebrow">Decision readiness</span><h3>{missing.length ? `${missing.length} inputs need review` : "Ready for human decision"}</h3><p>{missing.length ? `Missing or unconfirmed: ${missing.join(", ")}.` : "Source, audience, draft, and quality state are available."}</p></section><section><span className="uiEyebrow">Relationship boundary</span><h3>{relationshipLabel(item?.relationshipType) || "Review required"}</h3><p>{item?.relationshipEvidence || "Choose Customer, Sales partner, Investor, or Strategic advisor when creating the artifact. Objectives are kept separate."}</p></section><section><span className="uiEyebrow">Quality gate</span><h3>{quality ? readable(quality.status) : "Not checked"}</h3>{quality ? <><p>{quality.blockedReasons?.[0] || quality.warnings?.[0] || quality.suggestions?.[0] || "No blocking issue detected."}</p><small>Score {quality.score}/100 · export is blocked when status is blocked.</small></> : <p>Run the deterministic check explicitly after generating or editing content.</p>}</section><section><span className="uiEyebrow">Source context</span><h3>{text(context?.company?.name) || item?.companyName || "Company not linked"}</h3><p>{short(context?.latestSummary?.summary || context?.sourceEvent?.body || context?.companyInofit?.offer || item?.recommendedAngle, 300) || "No source summary is available."}</p><div className="contextLinkRow">{item?.leadId && <button onClick={() => onOpenLead(Number(item.leadId))}>Open lead <ArrowRight size={13}/></button>}{item?.companyId && <button onClick={() => onOpenCompany(Number(item.companyId))}>Open company <ArrowRight size={13}/></button>}</div></section><section><span className="uiEyebrow">Export safety</span><h3>Explicit local action only</h3><p>{googleReason || "No Google action is configured."} No email or external file is created automatically.</p></section></div>;
}

function RequestDrawer({ open, selected, onClose, onCreate }: { open: boolean; selected: SalesArtifactItem | null; onClose: () => void; onCreate: (body: Record<string, unknown>) => void }) {
  const [relationship, setRelationship] = useState<Relationship>("CUSTOMER"); const [artifactType, setArtifactType] = useState("customer_system_fit_plan"); const [title, setTitle] = useState(""); const [objective, setObjective] = useState("");
  useEffect(() => { if (!open) return; const inferred = selected?.relationshipType || "CUSTOMER"; setRelationship(inferred as Relationship); const suggested = allowedTypes(inferred as Relationship).find(([value]) => value === selected?.artifactType)?.[0] || allowedTypes(inferred as Relationship)[0][0]; setArtifactType(suggested); setTitle(selected?.title || `${artifactLabel(suggested)} — ${selected?.companyName || "New account"}`); setObjective(selected?.objective || selected?.recommendedAngle || "Prepare a source-aligned, reviewable commercial artifact."); }, [open, selected?.key]);
  const choices = allowedTypes(relationship);
  return <SideDrawer open={open} onClose={onClose} title="Create sales artifact" summary="Select one relationship objective. Generation happens only after creation and an explicit click."><div className="drawerForm"><label>Relationship type<select value={relationship} onChange={event => { const next = event.target.value as Relationship; setRelationship(next); setArtifactType(allowedTypes(next)[0][0]); }}><option value="CUSTOMER">Customer</option><option value="SALES_PARTNER">Sales partner</option><option value="INVESTOR">Investor</option><option value="STRATEGIC_ADVISOR">Strategic advisor</option></select></label><label>Artifact type<select value={artifactType} onChange={event => setArtifactType(event.target.value)}>{choices.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>Title<input value={title} onChange={event => setTitle(event.target.value)}/></label><label>Objective<textarea rows={6} value={objective} onChange={event => setObjective(event.target.value)}/></label><div className="relationshipGuard"><AlertTriangle size={15}/><span>{relationshipRule(relationship)}</span></div><button className="primary" disabled={!title.trim() || !objective.trim()} onClick={() => onCreate({ artifactType, title, objective, metadata: { relationshipType: relationship, createdFrom: sourceOf(selected) } })}>Create request — no generation</button></div></SideDrawer>;
}

function queueOf(item: SalesArtifactItem): QueueKey { if (item.status === "archived") return "archived"; if (["exported", "sent"].includes(item.status)) return "completed"; if (["export_ready", "reviewed"].includes(item.status)) return "ready"; if (["warning", "blocked"].includes(item.qualityStatus || "")) return "quality_warning"; if (item.status === "draft_ready") return "needs_review"; if (item.status === "outline_ready") return "drafts"; return "needs_draft"; }
function matches(item: SalesArtifactItem, query: string, type: string, source: string) { const haystack = [item.title, item.leadName, item.companyName, item.artifactType, item.status].join(" ").toLowerCase(); return (!query.trim() || haystack.includes(query.trim().toLowerCase())) && (type === "all" || item.artifactType === type) && (source === "all" || sourceOf(item) === source); }
function sourceOf(item?: SalesArtifactItem | null) { if (!item) return "Manual"; return item.meetingId ? "Meeting" : item.sourceEventId ? "Conversation" : "Manual"; }
function findTarget(items: SalesArtifactItem[], target?: ProposalStudioTarget | null) { if (!target) return undefined; return items.find(item => target.sourceEventId && item.sourceEventId === target.sourceEventId) || items.find(item => target.meetingId && item.meetingId === target.meetingId) || items.find(item => target.leadId && item.leadId === target.leadId); }
function allowedTypes(relationship: Relationship) { return artifactTypes.filter(([, , allowed]) => allowed === "ANY" || allowed === relationship); }
function artifactLabel(value?: string) { return artifactTypes.find(([key]) => key === value)?.[1] || readable(value || "Sales artifact"); }
function relationshipRule(value: Relationship) { return value === "CUSTOMER" ? "Customer artifacts focus on system direction and delivery—not partnership economics." : value === "SALES_PARTNER" ? "Partner artifacts support client opportunities without assuming commission, exclusivity, or buyer status." : value === "INVESTOR" ? "Investor artifacts focus on strategic fit without unverified valuation, traction, revenue, or return claims." : "Strategic-advisor artifacts stay guidance-oriented and do not imply a formal advisory commitment."; }
function relationshipLabel(value?: string) { return value ? readable(value.toLowerCase()) : ""; }
function markdownFromContent(title: string, content: Record<string, unknown>) { return [`# ${title}`, ...Object.entries(content).filter(([key]) => key !== "title").flatMap(([key, value]) => ["", `## ${readable(key)}`, Array.isArray(value) ? value.map(item => `- ${text(item)}`).join("\n") : text(value)])].join("\n"); }
function readable(value: string) { return value.replace(/_/g, " ").replace(/\b\w/g, letter => letter.toUpperCase()); }
function text(value: unknown) { return typeof value === "string" || typeof value === "number" || typeof value === "boolean" ? String(value) : ""; }
function short(value: unknown, max: number) { const clean = text(value).replace(/\s+/g, " ").trim(); return clean.length > max ? `${clean.slice(0, max - 3)}...` : clean; }
