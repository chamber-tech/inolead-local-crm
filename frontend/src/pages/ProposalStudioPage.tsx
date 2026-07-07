import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  ArrowRight,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Palette,
  Presentation,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles
} from "lucide-react";
import { proposalsApi } from "../api/proposals.api";
import type { BrandAsset, ProposalWorkspace, SalesArtifactDetail, SalesArtifactItem } from "../types/proposal";
import { CommunicationTimeline } from "../components/messages";
import { ContentQualityBadge } from "../components/quality";
import { SideDrawer } from "../components/ui";

type DrawerMode = "request" | "brand" | "edit" | "export" | "section" | null;

const queueLabels: Record<string, string> = {
  proposal_opportunity: "Proposal opportunities",
  presentation_needed: "Presentations needed",
  scope_needed: "Scope drafts",
  draft_needed: "Needs draft",
  draft_ready: "Ready for review",
  brand_assets_missing: "Needs brand",
  export_ready: "Ready to export",
  exported_shared: "Exported / shared",
  follow_up_needed: "Follow-up",
  archived: "Archived"
};

const artifactTypes = [
  "executive_proposal",
  "short_business_proposal",
  "technical_scope_draft",
  "meeting_follow_up_proposal",
  "executive_presentation_deck",
  "meeting_follow_up_deck",
  "one_page_company_opportunity_brief",
  "inofamily_capability_brief",
  "custom_crm_workflow_proposal"
];

export function ProposalStudioPage({ onOpenLead, onOpenCompany }: {
  onOpenLead: (id: number) => void;
  onOpenCompany: (id: number) => void;
}) {
  const [workspace, setWorkspace] = useState<ProposalWorkspace | null>(null);
  const [detail, setDetail] = useState<SalesArtifactDetail | null>(null);
  const [queue, setQueue] = useState("proposal_opportunity");
  const [drawer, setDrawer] = useState<DrawerMode>(null);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => { void refresh(); }, []);

  const items = useMemo(() => workspace?.items.filter((item) => item.queue === queue) || [], [workspace, queue]);
  const selected = detail?.item || items[0] || workspace?.items[0] || null;
  const canAct = selected?.kind === "artifact";

  async function refresh(next?: SalesArtifactItem) {
    const data = await proposalsApi.workspace();
    setWorkspace(data);
    const preferred = next || selected || data.items[0];
    if (preferred) {
      const fresh = data.items.find((item) => item.kind === preferred.kind && Number(item.id) === Number(preferred.id)) || preferred;
      await loadDetail(fresh, false);
      setQueue(fresh.queue || queue);
    }
  }

  async function loadDetail(item: SalesArtifactItem, clearMessage = true) {
    if (clearMessage) { setError(""); setNotice(""); }
    setDetail(await proposalsApi.detail(item.kind, item.id));
  }

  async function run(label: string, action: () => Promise<SalesArtifactDetail | void>) {
    setBusy(label); setError(""); setNotice("");
    try {
      const result = await action();
      if (result) setDetail(result);
      setNotice(label);
      const current = result?.item || selected || undefined;
      await refresh(current);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy("");
    }
  }

  async function createFrom(item: SalesArtifactItem, overrides: Record<string, unknown> = {}) {
    const result = await proposalsApi.create({
      leadId: item.leadId || null,
      companyId: item.companyId || null,
      meetingId: item.meetingId || null,
      sourceEventId: item.sourceEventId || null,
      artifactType: item.artifactType || "executive_proposal",
      title: item.title || "InoLead artifact",
      objective: item.objective || item.nextAction || "Prepare a reviewed sales artifact.",
      recommendedAngle: item.recommendedAngle || "",
      language: item.language || "English",
      tone: item.tone || "executive",
      templateStyle: item.templateStyle || "minimal",
      ...overrides
    });
    setDetail(result);
    setDrawer(null);
    return result;
  }

  async function downloadMarkdown() {
    if (!selected || selected.kind !== "artifact") return;
    await run("Markdown exported", async () => {
      const result = await proposalsApi.exportMarkdown(selected.id);
      const blob = new Blob([result.markdown], { type: "text/markdown;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = result.filename || "inolead-artifact.md";
      link.click();
      URL.revokeObjectURL(url);
      return result.detail;
    });
  }

  return <div className="proposalStudioPage">
    <section className="proposalHero">
      <div>
        <span className="uiEyebrow">Sales Artifact Studio</span>
        <h1>Proposal, Presentation & Export Studio</h1>
        <p>Turn qualified handoffs into reviewed proposals, decks, briefs, and copy-safe exports.</p>
      </div>
      <div className="proposalHeroActions">
        <button onClick={() => setDrawer("request")}><FileText size={16} /> New request</button>
        <button onClick={() => void refresh()} disabled={Boolean(busy)}><RefreshCw size={16} /> Refresh</button>
      </div>
    </section>

    {(error || notice) && <div className={`studioNotice ${error ? "error" : ""}`}>{error || notice}</div>}

    <section className="proposalStudioGrid">
      <aside className="artifactQueueRail">
        <div className="moduleTitle"><div><span className="uiEyebrow">Pipeline</span><h2>Artifact queues</h2></div></div>
        {workspace?.queues.map((item) => <button key={item.key} className={queue === item.key ? "active" : ""} onClick={() => setQueue(item.key)}>
          <span>{queueLabels[item.key] || item.key}</span><b>{item.count}</b><small>{item.reason}</small>
        </button>)}
      </aside>

      <main className="artifactStudioPanel">
        <div className="artifactListStrip">
          {items.length ? items.map((item) => <button key={item.key} className={selected?.key === item.key ? "selected" : ""} onClick={() => void loadDetail(item)}>
            <ArtifactIcon type={item.artifactType} />
            <span><b>{item.title}</b><small>{item.leadName || "Lead unavailable"} · {item.companyName || "Company context"}</small></span>
            <em>{item.status}</em>
          </button>) : <div className="premiumEmptyState compact"><strong>No items in this queue</strong><p>Select another queue or create a new artifact request.</p></div>}
        </div>

        {selected && detail ? <ArtifactDetail
          detail={detail}
          busy={busy}
          onOpenLead={onOpenLead}
          onOpenCompany={onOpenCompany}
          onCreate={() => void run("Artifact request created", () => createFrom(selected))}
          onOutline={() => void run("Outline generated", () => proposalsApi.generateOutline(selected.id))}
          onDraft={() => void run("Draft generated", () => proposalsApi.generateDraft(selected.id, { outlineConfirmed: true }))}
          onReview={() => void run("Artifact approved for export", () => proposalsApi.review(selected.id, { qualityOverride: true }))}
          onExport={downloadMarkdown}
          onMarkSent={() => void run("Artifact marked sent/shared", () => proposalsApi.markSent(selected.id, { channel: "manual" }))}
          onArchive={() => void run("Artifact archived", () => proposalsApi.archive(selected.id))}
          onBrand={() => setDrawer("brand")}
          onEdit={() => setDrawer("edit")}
          onExportDrawer={() => setDrawer("export")}
          canAct={canAct}
        /> : <div className="premiumEmptyState"><Sparkles size={28} /><strong>No artifact selected</strong><p>Create a request or select a queue item to begin.</p></div>}
      </main>

      <aside className="artifactContextRail">
        <ContextRail detail={detail} googleReason={workspace?.google.reason || ""} />
      </aside>
    </section>

    <RequestDrawer open={drawer === "request"} onClose={() => setDrawer(null)} selected={selected} onCreate={(body) => void run("Artifact request created", async () => createFrom(selected || {} as SalesArtifactItem, body))} />
    <BrandDrawer open={drawer === "brand"} onClose={() => setDrawer(null)} detail={detail} onSave={(body) => void run("Brand assets saved", async () => {
      if (!detail?.item || detail.item.kind !== "artifact") return;
      const asset = await proposalsApi.createBrand({ scopeType: "artifact", scopeId: detail.item.id, ...body });
      return proposalsApi.update(detail.item.id, { brandAssetId: asset.id, changeNote: "Brand assets attached" });
    })} />
    <EditDrawer open={drawer === "edit"} onClose={() => setDrawer(null)} detail={detail} onSave={(markdownContent) => void run("Artifact content saved", async () => {
      if (!detail?.item || detail.item.kind !== "artifact") return;
      return proposalsApi.update(detail.item.id, { markdownContent, changeNote: "Human edited artifact content" });
    })} />
    <ExportDrawer open={drawer === "export"} onClose={() => setDrawer(null)} detail={detail} googleReason={workspace?.google.reason || ""} onExport={downloadMarkdown} onLink={(body) => void run("External link attached", async () => {
      if (!detail?.item || detail.item.kind !== "artifact") return;
      return proposalsApi.attachExternalLink(detail.item.id, body);
    })} onUnavailable={(kind) => void run(`${kind} unavailable`, async () => {
      if (!detail?.item || detail.item.kind !== "artifact") return;
      if (kind === "PDF") await proposalsApi.exportPdf(detail.item.id);
      if (kind === "Google Docs") await proposalsApi.createGoogleDoc(detail.item.id);
      if (kind === "Google Slides") await proposalsApi.createGoogleSlides(detail.item.id);
    })} />
  </div>;
}

function ArtifactDetail({ detail, busy, canAct, onOpenLead, onOpenCompany, onCreate, onOutline, onDraft, onReview, onExport, onMarkSent, onArchive, onBrand, onEdit, onExportDrawer }: {
  detail: SalesArtifactDetail;
  busy: string;
  canAct: boolean;
  onOpenLead: (id: number) => void;
  onOpenCompany: (id: number) => void;
  onCreate: () => void;
  onOutline: () => void;
  onDraft: () => void;
  onReview: () => void;
  onExport: () => void;
  onMarkSent: () => void;
  onArchive: () => void;
  onBrand: () => void;
  onEdit: () => void;
  onExportDrawer: () => void;
}) {
  const item = detail.item;
  const latestQuality = detail.quality[0];
  return <section className="artifactDetailCard">
    <header>
      <div>
        <span className="uiEyebrow">{item.kind === "candidate" ? "Qualified handoff" : readable(item.artifactType)}</span>
        <h2>{item.title}</h2>
        <p>{[item.leadName, item.leadRole, item.companyName].filter(Boolean).join(" · ") || "Context unavailable"}</p>
      </div>
      <div className="artifactStatusStack">
        <span className={`artifactStatus status-${item.status}`}>{item.status}</span>
        {latestQuality && <ContentQualityBadge quality={latestQuality} compact />}
      </div>
    </header>

    <div className="artifactPrimaryActions">
      {item.kind === "candidate" && <button className="primary" onClick={onCreate} disabled={Boolean(busy)}><Sparkles size={16} /> Create request</button>}
      {canAct && <button onClick={onOutline} disabled={Boolean(busy)}><FileText size={16} /> Generate outline</button>}
      {canAct && <button onClick={onDraft} disabled={Boolean(busy)}><Presentation size={16} /> Generate draft</button>}
      {canAct && <button onClick={onReview} disabled={Boolean(busy)}><ShieldCheck size={16} /> Review</button>}
      {canAct && <button className="primary" onClick={onExport} disabled={Boolean(busy)}><Download size={16} /> Export MD</button>}
      {canAct && <button onClick={onExportDrawer}><ExternalLink size={16} /> Export options</button>}
      {canAct && <button onClick={onBrand}><Palette size={16} /> Brand</button>}
      {canAct && <button onClick={onEdit}><FileText size={16} /> Edit</button>}
    </div>

    <div className="artifactSummaryGrid">
      <InfoTile label="Objective" value={item.objective} />
      <InfoTile label="Recommended angle" value={item.recommendedAngle} />
      <InfoTile label="Next action" value={item.nextAction} />
      <InfoTile label="Brand" value={item.brandMissing ? "Brand assets missing" : item.brandLogoName || item.brandPrimaryColor || "Attached"} />
    </div>

    <section className="artifactBodyPreview">
      <div className="moduleTitle"><div><span className="uiEyebrow">Review surface</span><h3>{item.markdownContent ? "Draft content" : item.outline?.length ? "Outline" : "Request brief"}</h3></div></div>
      {item.markdownContent ? <MarkdownPreview value={item.markdownContent} />
        : item.outline?.length ? <div className="outlineGrid">{item.outline.map((outline, index) => <article key={`${outline.title}-${index}`}><b>{String(outline.title || `Section ${index + 1}`)}</b><p>{short(outline.goal, 220)}</p></article>)}</div>
          : <p className="mutedCopy">{short(item.objective || item.recommendedAngle || "Create an artifact request to begin.", 900)}</p>}
    </section>

    <footer>
      {item.leadId && <button onClick={() => onOpenLead(Number(item.leadId))}>Open lead <ArrowRight size={15} /></button>}
      {item.companyId && <button onClick={() => onOpenCompany(Number(item.companyId))}>Open company <ArrowRight size={15} /></button>}
      {canAct && <button onClick={onMarkSent}><Send size={15} /> Mark sent/shared</button>}
      {canAct && <button onClick={onArchive}><Archive size={15} /> Archive</button>}
    </footer>
  </section>;
}

function ContextRail({ detail, googleReason }: { detail: SalesArtifactDetail | null; googleReason: string }) {
  const context = detail?.context;
  return <div className="contextRailStack">
    <section>
      <span className="uiEyebrow">Export guardrails</span>
      <h3>Manual confirmation only</h3>
      <p>{googleReason || "Google artifact creation is not configured. Use Markdown export or attach an approved external link."}</p>
    </section>
    <section>
      <span className="uiEyebrow">Account context</span>
      <h3>{text(context?.company?.name) || detail?.item.companyName || "Company context"}</h3>
      <p>{short(context?.company?.b3_snapshot || context?.companyInofit?.offer || detail?.item.recommendedAngle, 280) || "No account summary available."}</p>
    </section>
    <section>
      <span className="uiEyebrow">Source evidence</span>
      <h3>{context?.evidence?.length || 0} items</h3>
      <div className="evidenceList">{context?.evidence?.slice(0, 4).map((item, index) => <p key={index}><b>{text(item.source_label) || text(item.source_type) || "Source"}</b><span>{text(item.confidence) || "confidence not set"}</span></p>) || <p>No source evidence attached.</p>}</div>
    </section>
    <section>
      <span className="uiEyebrow">Timeline</span>
      <CommunicationTimeline events={context?.timeline || []} />
    </section>
  </div>;
}

function RequestDrawer({ open, onClose, selected, onCreate }: { open: boolean; onClose: () => void; selected: SalesArtifactItem | null; onCreate: (body: Record<string, unknown>) => void }) {
  const [title, setTitle] = useState("");
  const [artifactType, setArtifactType] = useState("executive_proposal");
  const [objective, setObjective] = useState("");
  useEffect(() => { if (open) { setTitle(selected?.title || "New InoLead artifact"); setArtifactType(selected?.artifactType || "executive_proposal"); setObjective(selected?.objective || selected?.recommendedAngle || ""); } }, [open, selected]);
  return <SideDrawer open={open} onClose={onClose} title="Create artifact request" summary="No file is generated until you explicitly export.">
    <div className="drawerForm">
      <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} /></label>
      <label>Type<select value={artifactType} onChange={(event) => setArtifactType(event.target.value)}>{artifactTypes.map((type) => <option key={type} value={type}>{readable(type)}</option>)}</select></label>
      <label>Objective<textarea value={objective} onChange={(event) => setObjective(event.target.value)} rows={7} /></label>
      <button className="primary" onClick={() => onCreate({ title, artifactType, objective: objective || "Prepare a reviewed InoLead artifact." })}>Create request</button>
    </div>
  </SideDrawer>;
}

function BrandDrawer({ open, onClose, detail, onSave }: { open: boolean; onClose: () => void; detail: SalesArtifactDetail | null; onSave: (body: Partial<BrandAsset>) => void }) {
  const [primaryColor, setPrimaryColor] = useState("#ff6b35");
  const [secondaryColor, setSecondaryColor] = useState("#222222");
  const [accentColor, setAccentColor] = useState("#22c55e");
  const [logoOriginalName, setLogoOriginalName] = useState("");
  const [footerText, setFooterText] = useState("");
  useEffect(() => { if (open) setLogoOriginalName(detail?.item.brandLogoName || ""); }, [open, detail]);
  return <SideDrawer open={open} onClose={onClose} title="Brand assets" summary="Local metadata only. No file is uploaded to Google.">
    <div className="drawerForm">
      <label>Logo label<input value={logoOriginalName} onChange={(event) => setLogoOriginalName(event.target.value)} placeholder="Logo filename or brand note" /></label>
      <div className="colorFields"><label>Primary<input type="color" value={primaryColor} onChange={(event) => setPrimaryColor(event.target.value)} /></label><label>Secondary<input type="color" value={secondaryColor} onChange={(event) => setSecondaryColor(event.target.value)} /></label><label>Accent<input type="color" value={accentColor} onChange={(event) => setAccentColor(event.target.value)} /></label></div>
      <label>Footer<textarea value={footerText} onChange={(event) => setFooterText(event.target.value)} rows={4} /></label>
      <button className="primary" onClick={() => onSave({ logoOriginalName, primaryColor, secondaryColor, accentColor, footerText, templateStyle: "proposal", tone: "executive" })}>Save brand</button>
    </div>
  </SideDrawer>;
}

function EditDrawer({ open, onClose, detail, onSave }: { open: boolean; onClose: () => void; detail: SalesArtifactDetail | null; onSave: (markdownContent: string) => void }) {
  const [markdown, setMarkdown] = useState("");
  useEffect(() => { if (open) setMarkdown(detail?.item.markdownContent || ""); }, [open, detail]);
  return <SideDrawer open={open} onClose={onClose} title="Edit artifact content" summary="Every save keeps a previous version.">
    <div className="drawerForm">
      <textarea className="artifactEditor" value={markdown} onChange={(event) => setMarkdown(event.target.value)} rows={18} />
      <button className="primary" onClick={() => onSave(markdown)}>Save reviewed edit</button>
    </div>
  </SideDrawer>;
}

function ExportDrawer({ open, onClose, detail, googleReason, onExport, onLink, onUnavailable }: {
  open: boolean; onClose: () => void; detail: SalesArtifactDetail | null; googleReason: string;
  onExport: () => void; onLink: (body: Record<string, unknown>) => void; onUnavailable: (kind: string) => void;
}) {
  const [url, setUrl] = useState("");
  return <SideDrawer open={open} onClose={onClose} title="Export and delivery" summary="Exports are explicit and review-gated.">
    <div className="exportOptions">
      <button className="primary" onClick={onExport} disabled={detail?.item.kind !== "artifact"}><Download size={16} /> Export Markdown</button>
      <button onClick={() => onUnavailable("PDF")}><FileText size={16} /> Try PDF export</button>
      <button onClick={() => onUnavailable("Google Docs")}><ExternalLink size={16} /> Try Google Docs</button>
      <button onClick={() => onUnavailable("Google Slides")}><Presentation size={16} /> Try Google Slides</button>
      <p className="mutedCopy">{googleReason}</p>
      <label>Attach reviewed external link<input value={url} onChange={(event) => setUrl(event.target.value)} placeholder="https://..." /></label>
      <button onClick={() => onLink({ url, label: "Reviewed artifact link" })}><Link2 size={16} /> Attach link</button>
    </div>
  </SideDrawer>;
}

function ArtifactIcon({ type }: { type?: string }) {
  return type?.includes("deck") || type?.includes("presentation") ? <Presentation size={17} /> : <FileText size={17} />;
}
function InfoTile({ label, value }: { label: string; value?: unknown }) {
  return <article><span>{label}</span><p>{short(value, 240) || "Not set"}</p></article>;
}
function MarkdownPreview({ value }: { value: string }) {
  return <div className="markdownPreview">{value.split("\n").filter(Boolean).slice(0, 42).map((line, index) => {
    const clean = line.replace(/^#{1,6}\s*/, "").replace(/^\-\s*/, "• ");
    return line.startsWith("#") ? <h4 key={index}>{clean}</h4> : <p key={index}>{clean}</p>;
  })}</div>;
}
function readable(value?: string) { return String(value || "").replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }
function text(value: unknown) { return typeof value === "string" || typeof value === "number" ? String(value) : ""; }
function short(value: unknown, max = 160) {
  const clean = text(value).replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 3)}...` : clean;
}
