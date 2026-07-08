import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, Filter, LayoutGrid, List, Table2, Workflow, X } from "lucide-react";
import { api } from "../api/client";
import { contentQualityApi } from "../api/contentQuality.api";
import { conversationsApi } from "../api/conversations.api";
import { leadsApi } from "../api/leads.api";
import { LeadBulkActions, LeadDeckView, LeadFilters, LeadListView, LeadTableView, LeadWorkQueue, emptyFilters, matchesFilters, type LeadFilterState } from "../components/leads";
import type { LeadActionHandlers } from "../components/leads/LeadOperationalCard";
import { buildOperationalLead, followupState, messageState, queueMeta, queueOrder, type OperationalLead, type QueueKey } from "../components/leads/lead-operations";
import { EmptyState, SideDrawer } from "../components/ui";
import type { ContentQualityResult } from "../types/contentQuality";
import type { AuditItem } from "../types/lead";

type View = "queue" | "deck" | "list" | "table";
type Drawer =
  | { kind: "message" | "improve"; lead: OperationalLead }
  | { kind: "reply"; lead: OperationalLead }
  | { kind: "followup"; lead: OperationalLead }
  | null;

export function AllLeadsPage({ onOpenLead, onOpenCompany, onNavigate, onOpenConversation }: { onOpenLead: (id: number) => void; onOpenCompany: (id: number) => void; onNavigate: (page: string) => void; onOpenConversation: (leadId: number, intent: "reply" | "followUp" | "viewConversation") => void }) {
  const [leads, setLeads] = useState<OperationalLead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [view, setView] = useState<View>("queue");
  const [filters, setFilters] = useState<LeadFilterState>(emptyFilters);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [selected, setSelected] = useState(new Set<number>());
  const [drawer, setDrawer] = useState<Drawer>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [leadRows, contexts, audit] = await Promise.all([leadsApi.list(), leadsApi.operationalContext(), leadsApi.latestAuditItems()]);
      const contextMap = new Map(contexts.map((item) => [item.leadId, item]));
      const byLead = new Map<number, AuditItem[]>();
      audit.items.forEach((item) => {
        if (!["lead", "message"].includes(item.entity_type)) return;
        byLead.set(item.entity_id, [...(byLead.get(item.entity_id) || []), item]);
      });
      setLeads(leadRows.map((lead) => buildOperationalLead(lead, contextMap.get(Number(lead.id)), byLead.get(Number(lead.id)) || [], audit.available)));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const visible = useMemo(() => leads.filter((lead) => matchesFilters(lead, filters)), [leads, filters]);
  const archivedCount = useMemo(() => leads.filter((lead) => String(lead.status || "active").toLowerCase() === "archived").length, [leads]);
  const activeFilters = useMemo(() => activeFilterEntries(filters), [filters]);

  const select = (id: number, checked: boolean) => setSelected((current) => {
    const next = new Set(current);
    checked ? next.add(id) : next.delete(id);
    return next;
  });

  const updateFilters = (next: LeadFilterState) => setFilters(next);
  const applyStatus = (status: "" | "Active" | "Archived") => {
    setFilters({ ...filters, status, queue: "" });
  };
  const applyQueue = (queue: QueueKey | "") => {
    setFilters({ ...filters, queue, status: queue === "archive" ? "Archived" : filters.status });
    setView("queue");
  };
  const clearFilter = (key: keyof LeadFilterState) => setFilters({ ...filters, [key]: "" });

  const markSent = async (lead: OperationalLead) => {
    if (!window.confirm(`Mark ${lead.name}'s message as sent?`)) return;
    await leadsApi.markSent(Number(lead.id));
    await load();
  };
  const markReplied = async (lead: OperationalLead) => {
    if (!window.confirm(`Mark ${lead.name} as replied?`)) return;
    await leadsApi.markReplied(Number(lead.id));
    await load();
  };
  const archive = async (lead: OperationalLead) => {
    const restore = lead.status === "archived";
    if (!window.confirm(`${restore ? "Restore" : "Archive"} ${lead.name}?`)) return;
    restore ? await leadsApi.restore(Number(lead.id)) : await leadsApi.archive(Number(lead.id));
    await load();
  };

  const actions: LeadActionHandlers = {
    onOpen: (lead) => onOpenLead(Number(lead.id)),
    onCompany: (lead) => lead.primaryCompanyId && onOpenCompany(lead.primaryCompanyId),
    onMessage: (lead) => setDrawer({ kind: "message", lead }),
    onImprove: (lead) => setDrawer({ kind: "improve", lead }),
    onReply: (lead) => setDrawer({ kind: "reply", lead }),
    onMarkSent: markSent,
    onMarkReplied: markReplied,
    onFollowup: (lead) => setDrawer({ kind: "followup", lead }),
    onArchive: archive
  };

  const bulkArchive = async () => {
    if (!selected.size || !window.confirm(`Archive ${selected.size} selected leads?`)) return;
    setBusy(true);
    try {
      await Promise.all([...selected].map((id) => leadsApi.archive(id)));
      setSelected(new Set());
      await load();
    } finally {
      setBusy(false);
    }
  };
  const bulkAudit = async () => {
    if (!selected.size) return;
    setBusy(true);
    try {
      await leadsApi.auditSelected([...selected]);
      setNotice(`Audit completed for ${selected.size} selected leads.`);
      setSelected(new Set());
      await load();
    } finally {
      setBusy(false);
    }
  };
  const exportSelected = () => {
    const rows = leads.filter((lead) => selected.has(Number(lead.id)));
    const csv = [["Name", "Company", "Role", "Priority", "Category", "Status"], ...rows.map((lead) => [lead.name, lead.accountName || lead.company || "", lead.jobTitle || "", lead.priorityLevel || "", lead.contactCategory || "", lead.status || ""])]
      .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "inolead-selected-leads.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="profileLoading"><span /><b>Loading operational lead workspace...</b></div>;
  if (error) return <EmptyState title="All Leads unavailable" description={error} />;

  return <section className="allLeadsPage">
    <header className="allLeadsHeader"><div><span className="uiEyebrow">Operational lead management</span><h1>All Leads</h1><p>CRM view with priority, outreach, intelligence, and sync status.</p></div><div className="leadTotals"><b>{leads.length}</b><span>total leads</span>{archivedCount > 0 && <small>{archivedCount} archived</small>}</div></header>
    <div className="allLeadsToolbar"><div className="leadViewSwitch">{[["queue", Workflow, "Work Queue"], ["deck", LayoutGrid, "Deck"], ["list", List, "List"], ["table", Table2, "Table"]].map(([key, Icon, label]: any) => <button key={key} className={view === key ? "active" : ""} onClick={() => setView(key)}><Icon size={15} />{label}</button>)}</div><button className="filterTrigger" onClick={() => setFiltersOpen(true)}><Filter size={15} />Filters</button></div>
    <div className="leadStatusTabs" aria-label="Lead status views"><button className={!filters.status && !filters.queue ? "active" : ""} onClick={() => applyStatus("")}><UsersIcon />All</button><button className={filters.status === "Active" ? "active" : ""} onClick={() => applyStatus("Active")}>Active</button><button className={filters.status === "Archived" ? "active" : ""} onClick={() => applyStatus("Archived")}><Archive size={14} />Archived</button></div>
    <div className="queueSummary" aria-label="Fast lead filters">
      {queueOrder.filter((key) => key !== "archive").map((key) => <button key={key} className={filters.queue === key ? "active" : ""} onClick={() => applyQueue(filters.queue === key ? "" : key)}><span>{queueMeta[key].title}</span><b>{leads.filter((lead) => lead.queue === key).length}</b></button>)}
    </div>
    {activeFilters.length > 0 && <div className="activeLeadFilters" aria-label="Active filters">{activeFilters.map(({ key, label }) => <button key={key} onClick={() => clearFilter(key)}>{label}<X size={13} /></button>)}<button className="clearAllFilters" onClick={() => setFilters(emptyFilters)}>Clear all</button></div>}
    {notice && <div className="allLeadsNotice">{notice}</div>}
    <LeadBulkActions count={selected.size} busy={busy} onClear={() => setSelected(new Set())} onArchive={bulkArchive} onAudit={bulkAudit} onExport={exportSelected} />
    <div className="allLeadsBody"><main>{view === "queue" && <LeadWorkQueue leads={visible} actions={actions} selected={selected} onSelect={select} />} {view === "deck" && <LeadDeckView leads={visible} actions={actions} selected={selected} onSelect={select} />} {view === "list" && <LeadListView leads={visible} actions={actions} selected={selected} onSelect={select} />} {view === "table" && <LeadTableView leads={visible} actions={actions} selected={selected} onSelect={select} />} {!visible.length && <EmptyState title="No leads match" description="Adjust filters." />}</main></div>
    <SideDrawer open={filtersOpen} onClose={() => setFiltersOpen(false)} title="Filters" summary="Apply advanced filters without reducing the main lead workspace width"><LeadFilters value={filters} onChange={updateFilters} mobileOpen onClose={() => setFiltersOpen(false)} /></SideDrawer>
    <SideDrawer open={drawer?.kind === "message" || drawer?.kind === "improve"} onClose={() => setDrawer(null)} title={drawer?.kind === "improve" ? "Improve message" : "Create message"} summary={drawer?.kind === "improve" ? "Review lead context and improve the current draft. No auto-send." : "No AI or sending happens automatically"}><MessageActionDrawer lead={drawer?.kind === "message" || drawer?.kind === "improve" ? drawer.lead : undefined} kind={drawer?.kind === "message" || drawer?.kind === "improve" ? drawer.kind : undefined} busy={busy} onAutomation={() => { setDrawer(null); onNavigate("automation"); }} onOpen={() => drawer?.lead && onOpenLead(Number(drawer.lead.id))} onConversation={(lead) => { setDrawer(null); onOpenConversation(Number(lead.id), "viewConversation"); }} onSaveImproved={async (lead, message) => { setBusy(true); setNotice(""); try { await leadsApi.update(Number(lead.id), { ...lead, msg: message }); setNotice(`Improved draft saved for ${lead.name}.`); setDrawer(null); await load(); } finally { setBusy(false); } }} /></SideDrawer>
    <SideDrawer open={drawer?.kind === "followup"} onClose={() => setDrawer(null)} title="Schedule follow-up" summary="Lead-scoped follow-up date only. No Calendar event, Meet link, AI generation, or sending."><FollowupDrawer lead={drawer?.kind === "followup" ? drawer.lead : undefined} busy={busy} onCancel={() => setDrawer(null)} onConversation={(lead) => { setDrawer(null); onOpenConversation(Number(lead.id), "followUp"); }} onSave={async (lead, date, note) => { setBusy(true); setNotice(""); try { await leadsApi.update(Number(lead.id), { ...lead, dateToFollowup: date, outreachInternalNote: note }); setNotice(`Follow-up saved for ${lead.name}.`); setDrawer(null); await load(); } finally { setBusy(false); } }} /></SideDrawer>
    <SideDrawer open={drawer?.kind === "reply"} onClose={() => setDrawer(null)} title="Open reply" summary="Capture a reply for this lead. Nothing is sent and no AI runs on open."><ReplyDrawer lead={drawer?.kind === "reply" ? drawer.lead : undefined} busy={busy} onCancel={() => setDrawer(null)} onConversation={(lead) => { setDrawer(null); onOpenConversation(Number(lead.id), "reply"); }} onSave={async (lead, reply, channel) => { setBusy(true); setNotice(""); try { await conversationsApi.captureReply(Number(lead.id), reply, channel); setNotice(`Reply captured for ${lead.name}.`); setDrawer(null); await load(); } finally { setBusy(false); } }} /></SideDrawer>
  </section>;
}

function UsersIcon() { return <span className="leadStatusDot" aria-hidden="true" />; }

function activeFilterEntries(filters: LeadFilterState) {
  return (Object.entries(filters) as [keyof LeadFilterState, string][])
    .filter(([, value]) => Boolean(value))
    .map(([key, value]) => ({ key, label: key === "queue" ? queueMeta[value as QueueKey]?.title || value : `${labelForFilter(key)}: ${value}` }));
}

function labelForFilter(key: keyof LeadFilterState) {
  const labels: Record<keyof LeadFilterState, string> = { queue: "Queue", priority: "Priority", category: "Category", message: "Message", followup: "Follow-up", company: "Company", intelligence: "Intelligence", platform: "Platform", status: "Status" };
  return labels[key];
}

function leadSubtitle(lead: OperationalLead) {
  return [lead.accountName || lead.company, lead.jobTitle].filter(Boolean).join(" · ") || "Company or role incomplete";
}

function MessageActionDrawer({ lead, kind, busy, onAutomation, onOpen, onConversation, onSaveImproved }: { lead?: OperationalLead; kind?: "message" | "improve"; busy: boolean; onAutomation: () => void; onOpen: () => void; onConversation: (lead: OperationalLead) => void; onSaveImproved: (lead: OperationalLead, message: string) => Promise<void> }) {
  const [phase, setPhase] = useState<"idle" | "generating" | "review">("idle");
  const [improvedMsg, setImprovedMsg] = useState("");
  const [improveReason, setImproveReason] = useState("");
  const [improveError, setImproveError] = useState("");
  const [quality, setQuality] = useState<ContentQualityResult | null>(null);
  const [qualityBusy, setQualityBusy] = useState(false);
  const [qualityNotice, setQualityNotice] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    setPhase("idle");
    setImprovedMsg("");
    setImproveReason("");
    setImproveError("");
    setQuality(null);
    setQualityNotice("");
  }, [lead?.id, kind]);
  if (!lead) return null;
  const incomplete = lead.intelligenceGaps.length > 0;
  const currentMessage = lead.msg || "";

  const generate = async () => {
    setPhase("generating");
    setImproveError("");
    setQualityNotice("");
    try {
      const result = await api<{ message: string; reason: string }>("/ai/improve-message", { method: "POST", body: { leadId: lead.id, message: lead.msg || "" } });
      setImprovedMsg(result.message || "");
      setImproveReason(result.reason || "");
      setPhase("review");
    } catch (err) {
      setImproveError(err instanceof Error ? err.message : String(err));
      setPhase("idle");
    }
  };

  const runQualityCheck = async () => {
    const content = (improvedMsg || currentMessage).trim();
    if (!content) {
      setImproveError("No reviewable content is attached to this item yet. Add or save message content before running quality checks.");
      return;
    }
    setQualityBusy(true);
    setImproveError("");
    setQualityNotice("");
    try {
      const result = await contentQualityApi.check({
        contentType: "outreach_message",
        entityType: "lead",
        entityId: Number(lead.id),
        relatedContentId: Number(lead.id),
        content,
        channel: normalizeChannel(lead.platform),
        sourceFacts: { leadName: lead.name, companyName: lead.accountName || lead.company || "", role: lead.jobTitle || "", confidence: lead.confidence || "" },
        controls: { autoSend: false, sendConfirmed: false, deliveryMode: normalizeChannel(lead.platform) === "email" ? "confirmation_only" : normalizeChannel(lead.platform) === "manual" ? "internal" : "copy_only" }
      });
      setQuality(result);
      setQualityNotice("Deterministic quality check complete. No AI review ran.");
    } catch (err) {
      setImproveError(err instanceof Error ? err.message : String(err));
    } finally {
      setQualityBusy(false);
    }
  };

  const copyDraft = async () => {
    await navigator.clipboard.writeText(improvedMsg);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return <div className="messageActionDrawer">
    <LeadDrawerHeader lead={lead} />
    {incomplete && <div className="contextWarning"><b>Intelligence context is incomplete</b><p>The message can be prepared, but review these gaps first: {lead.intelligenceGaps.slice(0, 4).join(", ")}.</p></div>}
    {kind === "improve" && lead.qualityReasons.length > 0 && <div><span className="uiEyebrow">Why improvement is needed</span><ul className="drawerReasonList">{lead.qualityReasons.map((reason) => <li key={reason}>{reason}</li>)}</ul></div>}
    {kind === "improve" && <div className="drawerContextSummary"><span>Company</span><b>{lead.accountName || lead.company || "Company incomplete"}</b><span>Message quality</span><b>{lead.qualityReasons.length ? "Needs improvement" : "Not checked in this queue"}</b><span>Channel</span><b>{normalizeChannel(lead.platform)}</b></div>}
    <div className="drawerMessagePreview"><b>Current message</b><p>{lead.msg || "No message has been prepared."}</p></div>
    {kind === "improve" ? (
      phase === "idle" ? (
        <div className="moduleActions">
          <button onClick={() => void runQualityCheck()} disabled={qualityBusy || !currentMessage.trim()}>{qualityBusy ? "Checking..." : "Run Quality Check"}</button>
          {lead.msg ? <button className="primary" onClick={() => void generate()}>Generate improved draft</button> : <p className="compactEmpty">No message to improve yet. Open the lead profile to create one.</p>}
        </div>
      ) : phase === "generating" ? (
        <p className="compactEmpty">Generating improved draft...</p>
      ) : (
        <div className="reviewDraftBlock">
          {improveReason && <div className="contextWarning"><b>Why improved</b><p>{improveReason}</p></div>}
          <label>Improved draft - edit before use:<textarea value={improvedMsg} onChange={(e) => setImprovedMsg(e.target.value)} /></label>
          <div className="moduleActions"><button onClick={() => void runQualityCheck()} disabled={qualityBusy || !improvedMsg.trim()}>{qualityBusy ? "Checking..." : "Run Quality Check"}</button><button className="primary" onClick={() => void onSaveImproved(lead, improvedMsg.trim())} disabled={busy || !improvedMsg.trim()}>Save reviewed draft</button><button onClick={() => void copyDraft()}>{copied ? "Copied!" : "Copy improved draft"}</button><button onClick={() => { setPhase("idle"); setImproveError(""); }}>Back</button></div>
        </div>
      )
    ) : (
      <div className="moduleActions"><button className="primary" onClick={onAutomation}>Open message workflow</button></div>
    )}
    {quality && <div className="drawerQualitySummary"><b>Quality result</b><p>{quality.status} · score {quality.score ?? "—"} · {quality.checkedBy}</p>{[...quality.blockedReasons, ...quality.issues, ...quality.warnings].slice(0, 4).map((item) => <span key={item}>{item}</span>)}</div>}
    {qualityNotice && <p className="inlineActionNotice">{qualityNotice}</p>}
    {improveError && <p className="inlineActionError">{improveError}</p>}
    <div className="moduleActions"><button onClick={() => onConversation(lead)}>Open full conversation</button><button onClick={onOpen}>Open lead profile</button></div>
  </div>;
}

function FollowupDrawer({ lead, busy, onSave, onConversation, onCancel }: { lead?: OperationalLead; busy: boolean; onSave: (lead: OperationalLead, date: string, note: string) => Promise<void>; onConversation: (lead: OperationalLead) => void; onCancel: () => void }) {
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    setDate(lead?.dateToFollowup || "");
    setNote(lead?.outreachInternalNote || "");
  }, [lead?.id, lead?.dateToFollowup, lead?.outreachInternalNote]);
  if (!lead) return null;
  return <div className="leadScopedDrawer">
    <LeadDrawerHeader lead={lead} />
    <dl><div><dt>Current follow-up</dt><dd>{followupState(lead)}{lead.dateToFollowup ? ` · ${lead.dateToFollowup}` : ""}</dd></div><div><dt>Message state</dt><dd>{messageState(lead)}</dd></div></dl>
    <label>Follow-up date<input type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
    <label>Note<textarea rows={5} value={note} onChange={(event) => setNote(event.target.value)} placeholder="Context to review before following up" /></label>
    <div className="drawerButtonRow"><button onClick={onCancel}>Cancel</button><button onClick={() => onConversation(lead)}>Open conversation</button><button className="primary" disabled={busy || !date} onClick={() => void onSave(lead, date, note)}>Save follow-up</button></div>
  </div>;
}

function ReplyDrawer({ lead, busy, onSave, onConversation, onCancel }: { lead?: OperationalLead; busy: boolean; onSave: (lead: OperationalLead, reply: string, channel: string) => Promise<void>; onConversation: (lead: OperationalLead) => void; onCancel: () => void }) {
  const [reply, setReply] = useState("");
  const [channel, setChannel] = useState("linkedin");
  useEffect(() => {
    setReply(lead?.answer || "");
    setChannel(normalizeChannel(lead?.platform));
  }, [lead?.id, lead?.answer, lead?.platform]);
  if (!lead) return null;
  return <div className="leadScopedDrawer">
    <LeadDrawerHeader lead={lead} />
    <div className="drawerMessagePreview"><b>Recent message context</b><p>{lead.msg || "No current message is available for this lead."}</p></div>
    <label>Reply channel<select value={channel} onChange={(event) => setChannel(event.target.value)}><option value="linkedin">LinkedIn</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="manual">Manual note</option></select></label>
    <label>Reply text<textarea rows={8} value={reply} onChange={(event) => setReply(event.target.value)} placeholder="Paste or type the lead reply here" /></label>
    <div className="drawerButtonRow"><button onClick={onCancel}>Cancel</button><button onClick={() => onConversation(lead)}>Open full conversation</button><button className="primary" disabled={busy || !reply.trim()} onClick={() => void onSave(lead, reply.trim(), channel)}>Save reply</button></div>
  </div>;
}

function LeadDrawerHeader({ lead }: { lead: OperationalLead }) {
  return <div className="leadDrawerHeader"><span className="uiEyebrow">Selected lead</span><h3>{lead.name || "Unnamed lead"}</h3><p>{leadSubtitle(lead)}</p></div>;
}

function normalizeChannel(value?: string) {
  const channel = String(value || "linkedin").toLowerCase();
  return channel.includes("mail") ? "email" : channel.includes("whats") ? "whatsapp" : channel.includes("manual") ? "manual" : "linkedin";
}
