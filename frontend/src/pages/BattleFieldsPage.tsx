import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle, ArrowRight, CheckCircle2, Clock3, Crosshair, Database, FileWarning,
  History, Layers3, Link2, LockKeyhole, Pin, RefreshCw, Search, ShieldCheck, SlidersHorizontal,
  Users, XCircle
} from "lucide-react";
import { battlefieldsApi, createLocalBattleFieldActor, newCommandIdentity } from "../api/battlefields.api";
import { ApiError } from "../types/api";
import type {
  ActionRequestPresentation, ActivationPresentation, BattleFieldCapability, BattleFieldDetail,
  BattleFieldListItem, CommandAuditPresentation, MappingCandidate, MappingIssuePresentation,
  MappingStatus, OperatorConflict, OperatorSummary
} from "../types/battlefields";
import type { Lang } from "../types/lead";
import { messageOf } from "../utils/errors";
import { EmptyState, GlassModal, SideDrawer, StatusChip } from "../components/ui";
import "../styles/battlefields-review.css";

type OperatorTab = "overview" | "battlefields" | "mapping" | "operations";
type ConfirmState =
  | { kind: "resolve"; issue: MappingIssuePresentation; candidate: MappingCandidate; reason: string; identity: ReturnType<typeof newCommandIdentity> }
  | { kind: "disposition"; action: "ignore" | "defer" | "reopen"; issue: MappingIssuePresentation; reason: string; identity: ReturnType<typeof newCommandIdentity> }
  | { kind: "activation"; capability: ActivationPresentation; enabled: boolean; reason: string; identity: ReturnType<typeof newCommandIdentity> };

const stages = ["Preparing", "Ready for Outreach", "Outreach Drafted", "Sent", "Awaiting Reply", "Reply Received",
  "Meeting Proposed", "Meeting Scheduled", "Meeting Held", "Follow-up", "Proposal Drafted", "Proposal Sent",
  "Negotiation", "Won", "Lost", "Nurture"];

export function BattleFieldsPage({ lang, initialReview, onReviewConsumed, onOpenLead, onOpenCompany, onNavigate, onOpenConversation, onOpenWorkspace }: {
  lang: Lang;
  initialReview?: { kind: "mapping" | "audit"; id: number } | null;
  onReviewConsumed?: () => void;
  onOpenLead: (id: number) => void;
  onOpenCompany: (id: number) => void;
  onNavigate: (page: string) => void;
  onOpenConversation: (leadId: number, intent?: "reply" | "followUp" | "viewConversation") => void;
  onOpenWorkspace: (battlefieldId: number) => void;
}) {
  const labels = copyFor(lang);
  const [tab, setTab] = useState<OperatorTab>("overview");
  const [summary, setSummary] = useState<OperatorSummary | null>(null);
  const [battlefields, setBattlefields] = useState<BattleFieldListItem[]>([]);
  const [battlefieldTotal, setBattlefieldTotal] = useState(0);
  const [mappingIssues, setMappingIssues] = useState<MappingIssuePresentation[]>([]);
  const [mappingTotal, setMappingTotal] = useState(0);
  const [activation, setActivation] = useState<ActivationPresentation[]>([]);
  const [actionRequests, setActionRequests] = useState<ActionRequestPresentation[]>([]);
  const [audit, setAudit] = useState<CommandAuditPresentation[]>([]);
  const [selectedBattlefield, setSelectedBattlefield] = useState<BattleFieldDetail | null>(null);
  const [selectedIssue, setSelectedIssue] = useState<MappingIssuePresentation | null>(null);
  const [selectedCandidate, setSelectedCandidate] = useState<number | null>(null);
  const [expandedRequest, setExpandedRequest] = useState<number | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [conflict, setConflict] = useState<OperatorConflict | null>(null);
  const [banner, setBanner] = useState<{ tone: "success" | "error" | "warning"; text: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [battlefieldOffset, setBattlefieldOffset] = useState(0);
  const [mappingOffset, setMappingOffset] = useState(0);
  const [mappingStatus, setMappingStatus] = useState<MappingStatus>("open");
  const [filters, setFilters] = useState({ search: "", stage: "", pinned: "", reviewRequired: "" });
  const [focusedReview, setFocusedReview] = useState<{ kind: "mapping" | "audit"; id: number } | null>(null);

  const loadSummary = useCallback(async () => setSummary(await battlefieldsApi.summary()), []);
  const loadBattlefields = useCallback(async () => {
    const result = await battlefieldsApi.list({ ...filters, pinned: filters.pinned || undefined,
      reviewRequired: filters.reviewRequired || undefined, limit: 50, offset: battlefieldOffset });
    setBattlefields(result.items);
    setBattlefieldTotal(result.page.total);
  }, [filters, battlefieldOffset]);
  const loadMapping = useCallback(async () => {
    const result = await battlefieldsApi.mappingIssues({ status: mappingStatus, limit: 50, offset: mappingOffset });
    setMappingIssues(result.items);
    setMappingTotal(result.page.total);
  }, [mappingStatus, mappingOffset]);
  const loadOperations = useCallback(async () => {
    const [activationResult, requestsResult, auditResult] = await Promise.all([
      battlefieldsApi.activation(), battlefieldsApi.actionRequests({ limit: 60 }), battlefieldsApi.commandAudit()
    ]);
    setActivation(activationResult.items);
    setActionRequests(requestsResult.items);
    setAudit(auditResult.items);
  }, []);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    setBanner(null);
    try {
      await Promise.all([loadSummary(), loadBattlefields(), loadMapping(), loadOperations()]);
    } catch (error) {
      setBanner({ tone: "error", text: messageOf(error, labels.loadError) });
    } finally {
      setLoading(false);
    }
  }, [labels.loadError, loadBattlefields, loadMapping, loadOperations, loadSummary]);

  useEffect(() => { void refreshAll(); }, [refreshAll]);
  useEffect(() => {
    if (!initialReview) return;
    setFocusedReview(initialReview);
    if (initialReview.kind === "mapping") {
      setTab("mapping");
      void battlefieldsApi.mappingIssue(initialReview.id).then((issue) => {
        setSelectedIssue(issue); setSelectedCandidate(null); setConflict(null);
      }).catch((error) => setBanner({ tone: "error", text: messageOf(error, labels.loadError) }));
    } else {
      setTab("overview");
    }
    onReviewConsumed?.();
  }, [initialReview, labels.loadError, onReviewConsumed]);

  async function openBattlefield(id: number) {
    setDetailLoading(true);
    try {
      setSelectedBattlefield(await battlefieldsApi.detail(id));
    } catch (error) {
      setBanner({ tone: "error", text: messageOf(error, labels.loadError) });
    } finally { setDetailLoading(false); }
  }

  async function reloadIssue(id: number) {
    try {
      const current = await battlefieldsApi.mappingIssue(id);
      setSelectedIssue(current);
      setMappingIssues((items) => items.map((item) => item.id === id ? current : item));
      setSelectedCandidate(null);
      setConfirm(null);
      setConflict(null);
    } catch (error) {
      setBanner({ tone: "error", text: messageOf(error, labels.loadError) });
    }
  }

  function openIssue(issue: MappingIssuePresentation) {
    setSelectedIssue(issue);
    setSelectedCandidate(null);
    setConflict(null);
  }

  function prepareResolve() {
    if (!selectedIssue || selectedCandidate === null) return;
    const candidate = selectedIssue.candidates[selectedCandidate];
    if (!candidate?.valid) return;
    setConfirm({ kind: "resolve", issue: selectedIssue, candidate, reason: "",
      identity: newCommandIdentity(`mapping-resolve-${selectedIssue.id}`) });
  }

  function prepareDisposition(action: "ignore" | "defer" | "reopen") {
    if (!selectedIssue) return;
    setConfirm({ kind: "disposition", action, issue: selectedIssue, reason: "",
      identity: newCommandIdentity(`mapping-${action}-${selectedIssue.id}`) });
  }

  function prepareActivation(item: ActivationPresentation) {
    if (!item.editable) return;
    setConfirm({ kind: "activation", capability: item, enabled: !item.enabled, reason: "",
      identity: newCommandIdentity(`activation-${item.capability}`) });
  }

  async function executeConfirmed() {
    if (!confirm || submitting || !confirm.reason.trim()) return;
    setSubmitting(true);
    setConflict(null);
    try {
      if (confirm.kind === "resolve") {
        await battlefieldsApi.resolveMapping(confirm.issue.id, {
          candidate: confirm.candidate,
          expectedStatus: confirm.issue.expectedStatus,
          expectedUpdatedAt: confirm.issue.expectedUpdatedAt,
          candidateSetHash: confirm.issue.candidateSetHash,
          idempotencyKey: confirm.identity.idempotencyKey,
          actor: createLocalBattleFieldActor(confirm.identity.correlationId),
          reason: confirm.reason.trim()
        });
      } else if (confirm.kind === "disposition") {
        await battlefieldsApi.mappingDisposition(confirm.issue.id, confirm.action, {
          expectedStatus: confirm.issue.expectedStatus,
          expectedUpdatedAt: confirm.issue.expectedUpdatedAt,
          idempotencyKey: confirm.identity.idempotencyKey,
          actor: createLocalBattleFieldActor(confirm.identity.correlationId),
          reason: confirm.reason.trim()
        });
      } else {
        await battlefieldsApi.changeActivation(confirm.capability.capability, {
          enabled: confirm.enabled,
          expectedEnabled: confirm.capability.enabled,
          expectedVersion: confirm.capability.version,
          idempotencyKey: confirm.identity.idempotencyKey,
          actor: createLocalBattleFieldActor(confirm.identity.correlationId),
          reason: confirm.reason.trim()
        });
      }
      const issueId = confirm.kind === "activation" ? null : confirm.issue.id;
      setConfirm(null);
      setSelectedIssue(null);
      setSelectedCandidate(null);
      setBanner({ tone: "success", text: labels.commandComplete });
      await refreshAll();
      if (issueId) setMappingOffset(0);
    } catch (error) {
      setConflict(classifyConflict(error, labels));
    } finally { setSubmitting(false); }
  }

  function openRelated(kind: string, id: number) {
    if (kind === "lead") onOpenLead(id);
    else if (kind === "company") onOpenCompany(id);
    else if (kind === "conversation") onOpenConversation(id, "viewConversation");
    else if (kind === "meeting") onNavigate("meetings");
    else if (kind === "artifact") onNavigate("proposals");
    else if (kind === "battlefield") onOpenWorkspace(id);
  }

  const mappingEnabled = activation.find((item) => item.capability === "mapping_resolution")?.enabled === true;
  const adaptersEnabled = activation.find((item) => item.capability === "compatibility_adapters")?.enabled === true;
  const tabs: Array<{ key: OperatorTab; label: string; icon: typeof Crosshair }> = [
    { key: "overview", label: labels.overview, icon: Layers3 },
    { key: "battlefields", label: labels.battlefields, icon: Crosshair },
    { key: "mapping", label: labels.mapping, icon: Link2 },
    { key: "operations", label: labels.operations, icon: ShieldCheck }
  ];

  return <div className="battlefieldsReviewPage" aria-busy={loading}>
    <header className="battlefieldsOperatorHeader">
      <div><span className="uiEyebrow">{labels.operatorEyebrow}</span><h1>{labels.title}</h1><p>{labels.subtitle}</p></div>
      <button className="bfRefreshButton" onClick={() => void refreshAll()} disabled={loading}>
        <RefreshCw size={16} className={loading ? "spin" : ""} />{labels.refresh}
      </button>
    </header>

    {banner && <div className={`bfBanner ${banner.tone}`} role="status">{banner.tone === "success" ? <CheckCircle2 size={17} /> : <AlertTriangle size={17} />}<span>{banner.text}</span></div>}
    {focusedReview?.kind === "audit" && <div className="bfBanner warning" role="status"><FileWarning size={17} /><span>{labels.auditFocus} #{focusedReview.id}</span><button onClick={() => onNavigate("audit")}>{labels.openAuditCompatibility}</button></div>}

    <nav className="bfSegmentedNav" aria-label={labels.sections}>
      {tabs.map(({ key, label, icon: Icon }) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)} aria-current={tab === key ? "page" : undefined}><Icon size={15} />{label}</button>)}
    </nav>

    {tab === "overview" && <Overview summary={summary} labels={labels} onNavigate={setTab} loading={loading} />}

    {tab === "battlefields" && <section className="bfWorkspacePanel">
      <div className="bfPanelHeader"><div><h2>{labels.battlefields}</h2><p>{battlefieldTotal} {labels.records}</p></div></div>
      <div className="bfFilters">
        <label className="bfSearch"><Search size={15} /><input value={filters.search} onChange={(event) => { setBattlefieldOffset(0); setFilters((value) => ({ ...value, search: event.target.value })); }} placeholder={labels.search} /></label>
        <select aria-label={labels.stage} value={filters.stage} onChange={(event) => { setBattlefieldOffset(0); setFilters((value) => ({ ...value, stage: event.target.value })); }}><option value="">{labels.allStages}</option>{stages.map((stage) => <option key={stage}>{stage}</option>)}</select>
        <select aria-label={labels.pinned} value={filters.pinned} onChange={(event) => { setBattlefieldOffset(0); setFilters((value) => ({ ...value, pinned: event.target.value })); }}><option value="">{labels.anyPin}</option><option value="true">{labels.pinned}</option><option value="false">{labels.notPinned}</option></select>
        <select aria-label={labels.reviewRequired} value={filters.reviewRequired} onChange={(event) => { setBattlefieldOffset(0); setFilters((value) => ({ ...value, reviewRequired: event.target.value })); }}><option value="">{labels.anyReview}</option><option value="true">{labels.reviewRequired}</option><option value="false">{labels.reviewedSeed}</option></select>
      </div>
      <BattleFieldRows items={battlefields} loading={loading} labels={labels} onOpen={openBattlefield} onOpenWorkspace={onOpenWorkspace} />
      <Pager offset={battlefieldOffset} total={battlefieldTotal} labels={labels} onChange={setBattlefieldOffset} />
    </section>}

    {tab === "mapping" && <section className="bfMappingLayout">
      <div className="bfWorkspacePanel">
        <div className="bfPanelHeader"><div><h2>{labels.mapping}</h2><p>{mappingTotal} {labels.records}</p></div>{!mappingEnabled && <button className="bfInlineWarning" onClick={() => setTab("operations")}><LockKeyhole size={14} />{labels.mappingDisabled}</button>}</div>
        <div className="bfFilters bfStatusFilters">{(["open", "deferred", "ignored", "resolved"] as MappingStatus[]).map((status) => <button key={status} className={mappingStatus === status ? "active" : ""} onClick={() => { setMappingOffset(0); setMappingStatus(status); }}>{labels.status[status]}</button>)}</div>
        <MappingRows items={mappingIssues} loading={loading} labels={labels} onOpen={openIssue} />
        <Pager offset={mappingOffset} total={mappingTotal} labels={labels} onChange={setMappingOffset} />
      </div>
      <aside className="bfReviewGuide"><FileWarning size={20} /><h3>{labels.reviewGuide}</h3><p>{labels.reviewGuideText}</p><ul><li>{labels.noAutoResolve}</li><li>{labels.noFirstCandidate}</li><li>{labels.strongConfirmation}</li></ul></aside>
    </section>}

    {tab === "operations" && <Operations activation={activation} requests={actionRequests} audit={audit}
      expandedRequest={expandedRequest} onExpand={setExpandedRequest} onActivation={prepareActivation} labels={labels} />}

    <SideDrawer open={Boolean(selectedBattlefield)} onClose={() => setSelectedBattlefield(null)}
      title={selectedBattlefield ? `${selectedBattlefield.battlefield.leadName || selectedBattlefield.battlefield.leadLabel} • ${selectedBattlefield.battlefield.opportunityTitle || selectedBattlefield.battlefield.opportunityLabel}` : labels.battlefieldDetail}
      summary={labels.readOnlyDetail} actions={selectedBattlefield && <button className="bfOpenWorkspace" onClick={() => onOpenWorkspace(selectedBattlefield.battlefield.id)}>{labels.openWorkspace}<ArrowRight size={14} /></button>} className="battlefieldDetailDrawer">
      {detailLoading ? <LoadingState /> : selectedBattlefield && <BattleFieldDetailView detail={selectedBattlefield} labels={labels}
        onOpenLead={onOpenLead} onOpenCompany={onOpenCompany} onOpenConversation={onOpenConversation} />}
    </SideDrawer>

    <SideDrawer open={Boolean(selectedIssue)} onClose={() => { setSelectedIssue(null); setSelectedCandidate(null); setConflict(null); }}
      title={selectedIssue?.entityLabel || labels.mappingDetail} summary={selectedIssue?.reasonLabel} className="mappingReviewDrawer">
      {selectedIssue && <MappingDetail issue={selectedIssue} selectedCandidate={selectedCandidate} onSelectCandidate={setSelectedCandidate}
        mappingEnabled={mappingEnabled} adaptersEnabled={adaptersEnabled} labels={labels} onResolve={prepareResolve}
        onDisposition={prepareDisposition} onRelated={openRelated} onFocusActivation={() => { setSelectedIssue(null); setTab("operations"); }} />}
    </SideDrawer>

    <GlassModal open={Boolean(confirm)} onClose={() => { if (!submitting) { setConfirm(null); setConflict(null); } }}
      title={confirmationTitle(confirm, labels)} summary={labels.confirmSummary} className="bfConfirmationModal">
      {confirm && <div className="bfConfirmationBody">
        <ConfirmationReview state={confirm} labels={labels} />
        <label className="bfReasonField"><span>{labels.reason}</span><textarea value={confirm.reason} rows={3} autoFocus
          onChange={(event) => setConfirm({ ...confirm, reason: event.target.value } as ConfirmState)} placeholder={labels.reasonPlaceholder} /></label>
        {conflict && <div className={`bfConflict ${conflict.kind}`} role="alert"><AlertTriangle size={18} /><div><strong>{conflict.title}</strong><p>{conflict.message}</p>{conflict.reloadAvailable && confirm.kind !== "activation" && <button onClick={() => void reloadIssue(confirm.issue.id)}>{labels.reloadCurrent}</button>}{conflict.focusActivation && <button onClick={() => { setConfirm(null); setConflict(null); setSelectedIssue(null); setTab("operations"); }}>{labels.openActivation}</button>}</div></div>}
        <div className="bfConfirmActions"><button onClick={() => { setConfirm(null); setConflict(null); }} disabled={submitting}>{labels.cancel}</button><button className="primary" onClick={() => void executeConfirmed()} disabled={submitting || !confirm.reason.trim()}>{submitting ? labels.executing : labels.confirmAction}</button></div>
      </div>}
    </GlassModal>
  </div>;
}

function Overview({ summary, labels, onNavigate, loading }: { summary: OperatorSummary | null; labels: ReturnType<typeof copyFor>; onNavigate: (tab: OperatorTab) => void; loading: boolean }) {
  if (loading && !summary) return <LoadingState />;
  if (!summary) return <EmptyState title={labels.noData} description={labels.noDataText} />;
  const metrics = [
    { label: labels.totalBattlefields, value: summary.battlefields.total, icon: Crosshair, tab: "battlefields" as const },
    { label: labels.openMappingCount, value: summary.mappingIssues.open, icon: Link2, tab: "mapping" as const },
    { label: labels.stageReview, value: summary.mappingIssues.stageReview, icon: FileWarning, tab: "mapping" as const },
    { label: labels.unresolvedRequests, value: summary.actionRequests.unresolved, icon: Clock3, tab: "operations" as const },
    { label: labels.failedRequests, value: summary.actionRequests.failed, icon: XCircle, tab: "operations" as const },
    { label: labels.disabledCapabilities, value: summary.disabledCapabilities.length, icon: LockKeyhole, tab: "operations" as const }
  ];
  return <div className="bfOverview">
    <section className="bfSummaryStrip">{metrics.map(({ label, value, icon: Icon, tab }) => <button key={label} onClick={() => onNavigate(tab)}><Icon size={17} /><span>{label}</span><strong>{value}</strong></button>)}</section>
    <div className="bfOverviewGrid">
      <section className="bfOverviewLead"><span className="uiEyebrow">{labels.nextReview}</span><h2>{summary.mappingIssues.open ? labels.mappingNeedsAttention : labels.queueClear}</h2><p>{summary.mappingIssues.open ? labels.mappingAttentionText : labels.queueClearText}</p><button className="primary" onClick={() => onNavigate("mapping")}>{labels.openMapping}<ArrowRight size={15} /></button></section>
      <section className="bfSafetyCard"><ShieldCheck size={22} /><div><h3>{labels.safetyBoundary}</h3><p>{labels.safetyText}</p><dl><div><dt>{labels.reads}</dt><dd>{labels.alwaysOn}</dd></div><div><dt>{labels.externalExecutors}</dt><dd>{labels.unavailable}</dd></div></dl></div></section>
      <section className="bfLegacyNote"><Database size={18} /><div><strong>{labels.legacyDebt}</strong><p>{labels.legacyDebtText}</p></div></section>
    </div>
  </div>;
}

function BattleFieldRows({ items, loading, labels, onOpen, onOpenWorkspace }: { items: BattleFieldListItem[]; loading: boolean; labels: ReturnType<typeof copyFor>; onOpen: (id: number) => void; onOpenWorkspace: (id: number) => void }) {
  if (loading && !items.length) return <LoadingState />;
  if (!items.length) return <EmptyState title={labels.noBattlefields} description={labels.noBattlefieldsText} />;
  return <div className="bfRows">{items.map((item) => <div className="bfRow" key={item.id}>
    <div className="bfIdentity"><span className="bfLeadLine">{item.pinned && <Pin size={12} />}<strong>{item.leadLabel}</strong><small>BF-{item.id}</small></span><span>{item.companyLabel}</span><p>{item.opportunityLabel}</p></div>
    <div className="bfRowStage"><StatusChip status={item.lifecycleStage} /><small>{item.language}</small></div>
    <div className="bfRowSignals">{item.reviewRequired && <span className="warning">{labels.reviewRequired}</span>}{item.openMappingIssueCount > 0 && <span>{item.openMappingIssueCount} {labels.mappingShort}</span>}{item.unresolvedActionRequestCount > 0 && <span>{item.unresolvedActionRequestCount} {labels.actionsShort}</span>}</div>
    <time>{formatDate(item.lastActivityAt)}</time><div className="bfRowActions"><button onClick={() => onOpen(item.id)}>{labels.details}</button><button className="primary" onClick={() => onOpenWorkspace(item.id)}>{labels.workspace}</button></div>
  </div>)}</div>;
}

function MappingRows({ items, loading, labels, onOpen }: { items: MappingIssuePresentation[]; loading: boolean; labels: ReturnType<typeof copyFor>; onOpen: (issue: MappingIssuePresentation) => void }) {
  if (loading && !items.length) return <LoadingState />;
  if (!items.length) return <EmptyState title={labels.noMappingIssues} description={labels.noMappingIssuesText} />;
  return <div className="bfRows">{items.map((issue) => <button className="bfRow mapping" key={issue.id} onClick={() => onOpen(issue)}>
    <div className="bfIdentity"><span className="bfLeadLine"><strong>{issue.entityLabel}</strong><small>{humanize(issue.entityType)}</small></span><p>{issue.reasonLabel}</p></div>
    <StatusChip status={labels.status[issue.status]} />
    <div className="bfRowSignals"><span>{issue.candidateCount} {labels.candidates}</span>{issue.stale && <span className="warning">{labels.changed}</span>}{issue.canResolve && <span className="ready">{labels.exactReview}</span>}</div>
    <time>{formatDate(issue.updatedAt)}</time><ArrowRight size={16} />
  </button>)}</div>;
}

function MappingDetail({ issue, selectedCandidate, onSelectCandidate, mappingEnabled, adaptersEnabled, labels, onResolve, onDisposition, onRelated, onFocusActivation }: {
  issue: MappingIssuePresentation; selectedCandidate: number | null; onSelectCandidate: (index: number) => void;
  mappingEnabled: boolean; adaptersEnabled: boolean; labels: ReturnType<typeof copyFor>; onResolve: () => void;
  onDisposition: (action: "ignore" | "defer" | "reopen") => void; onRelated: (kind: string, id: number) => void; onFocusActivation: () => void;
}) {
  const adaptersRequired = issue.entityType !== "lead";
  return <div className="mappingDetail">
    <section className="bfDetailSummary"><StatusChip status={labels.status[issue.status]} /><dl><div><dt>{labels.affectedRecord}</dt><dd>{issue.entityLabel}</dd></div><div><dt>{labels.reason}</dt><dd>{issue.reasonLabel}</dd></div><div><dt>{labels.sourceContext}</dt><dd>{issue.sourceContext}</dd></div><div><dt>{labels.lastChanged}</dt><dd>{formatDate(issue.updatedAt)}</dd></div></dl></section>
    {issue.currentAssignment && <div className="bfCurrentAssignment"><CheckCircle2 size={16} /><div><strong>{labels.currentAssignment}</strong><p>{issue.currentAssignment.label}</p></div></div>}
    {issue.conflictReason && <div className="bfConflict business"><AlertTriangle size={17} /><div><strong>{labels.reviewConstraint}</strong><p>{issue.conflictReason}</p></div></div>}
    {(!mappingEnabled || (adaptersRequired && !adaptersEnabled)) && <button className="bfActivationRequired" onClick={onFocusActivation}><LockKeyhole size={16} /><span><strong>{labels.activationRequired}</strong><small>{!mappingEnabled ? labels.enableMapping : labels.enableAdapters}</small></span></button>}
    <section><div className="bfSectionHeading"><h3>{labels.candidates}</h3><span>{issue.candidateCount}</span></div>
      {!issue.candidates.length ? <EmptyState title={labels.noCandidates} description={labels.noCandidatesText} /> : <div className="bfCandidates">{issue.candidates.map((candidate, index) => <label key={`${candidate.leadId}-${candidate.companyId}-${candidate.opportunityId}`} className={`${selectedCandidate === index ? "selected" : ""} ${!candidate.valid ? "invalid" : ""}`}>
        <input type="radio" name={`mapping-candidate-${issue.id}`} checked={selectedCandidate === index} disabled={!candidate.valid} onChange={() => onSelectCandidate(index)} />
        <span><strong>{candidate.leadLabel}</strong><small>{candidate.companyLabel}</small><b>{candidate.opportunityLabel}</b><em>{candidate.battlefieldId ? `BF-${candidate.battlefieldId}` : labels.createdOnConfirm}</em>{candidate.invalidReason && <i>{candidate.invalidReason}</i>}</span>
      </label>)}</div>}
    </section>
    {issue.relatedLinks.length > 0 && <div className="bfRelatedLinks">{issue.relatedLinks.map((link) => <button key={`${link.kind}-${link.id}`} onClick={() => onRelated(link.kind, link.id)}><Link2 size={13} />{link.label}</button>)}</div>}
    <div className="bfDrawerActions">
      {issue.status === "resolved" ? <div className="bfResolvedNotice"><LockKeyhole size={16} /><span>{labels.resolvedCannotReopen}</span></div> : <>
        {issue.status === "ignored" || issue.status === "deferred" ? <button onClick={() => onDisposition("reopen")}>{labels.reopen}</button> : <><button onClick={() => onDisposition("ignore")}>{labels.ignore}</button><button onClick={() => onDisposition("defer")}>{labels.defer}</button></>}
        <button className="primary" onClick={onResolve} disabled={!issue.canResolve || selectedCandidate === null || !mappingEnabled || (adaptersRequired && !adaptersEnabled)}>{labels.reviewAndResolve}</button>
      </>}
    </div>
  </div>;
}

function Operations({ activation, requests, audit, expandedRequest, onExpand, onActivation, labels }: {
  activation: ActivationPresentation[]; requests: ActionRequestPresentation[]; audit: CommandAuditPresentation[];
  expandedRequest: number | null; onExpand: (id: number | null) => void; onActivation: (item: ActivationPresentation) => void; labels: ReturnType<typeof copyFor>;
}) {
  return <div className="bfOperationsGrid">
    <section className="bfWorkspacePanel bfActivationPanel"><div className="bfPanelHeader"><div><h2>{labels.activation}</h2><p>{labels.activationIntro}</p></div></div><div className="bfCapabilityList">{activation.map((item) => <article key={item.capability} className={item.availability === "hard_disabled" ? "hardDisabled" : ""}><div className="bfCapabilityIcon">{item.enabled ? <CheckCircle2 size={17} /> : <LockKeyhole size={17} />}</div><div><strong>{item.label}</strong><p>{item.explanation}</p><small>{labels.version} {item.version} • {formatDate(item.updatedAt)} • {item.actor.label}</small>{item.reason && <em>{item.reason}</em>}</div><div className="bfCapabilityControl"><StatusChip status={item.availability === "hard_disabled" ? labels.unavailable : item.enabled ? labels.enabled : labels.disabled} />{item.editable && <button onClick={() => onActivation(item)}>{item.enabled ? labels.deactivate : labels.activate}</button>}</div></article>)}</div></section>
    <section className="bfWorkspacePanel bfRequestsPanel"><div className="bfPanelHeader"><div><h2>{labels.actionRequests}</h2><p>{labels.requestIntro}</p></div></div>{!requests.length ? <EmptyState title={labels.noRequests} /> : <div className="bfRequestList">{requests.map((request) => <article key={request.id} className={request.status === "failed" ? "failed" : ""}><button className="bfRequestHeader" onClick={() => onExpand(expandedRequest === request.id ? null : request.id)}><span><strong>{humanize(request.requestType)}</strong><small>{request.battlefieldLabel}</small></span><StatusChip status={request.status} /><ArrowRight size={15} /></button><p>{request.payloadSummary}</p>{expandedRequest === request.id && <div className="bfRequestDetail"><dl><div><dt>{labels.category}</dt><dd>{request.category}</dd></div><div><dt>{labels.confirmation}</dt><dd>{request.confirmationLevel}</dd></div><div><dt>{labels.actor}</dt><dd>{request.actor.label} • {request.actor.source}</dd></div><div><dt>{labels.reason}</dt><dd>{request.reason}</dd></div><div><dt>{labels.created}</dt><dd>{formatDate(request.createdAt)}</dd></div>{request.failureCode && <div><dt>{labels.failure}</dt><dd>{request.failureCode}: {request.failureMessage}</dd></div>}</dl><h4>{labels.attempts}</h4>{!request.attempts.length ? <p>{labels.noAttempts}</p> : request.attempts.map((attempt) => <div className="bfAttempt" key={attempt.attemptNumber}><strong>#{attempt.attemptNumber} • {attempt.status}</strong><span>{attempt.actor.label}</span><small>{formatDate(attempt.startedAt)} → {formatDate(attempt.completedAt)}</small><em>{attempt.resultCode || attempt.failureCode || labels.noResult}</em></div>)}</div>}</article>)}</div>}</section>
    <section className="bfWorkspacePanel bfAuditPanel"><div className="bfPanelHeader"><div><h2>{labels.commandHistory}</h2><p>{labels.auditIntro}</p></div></div>{!audit.length ? <EmptyState title={labels.noAudit} /> : <div className="bfAuditList">{audit.map((item) => <article key={item.id}><History size={15} /><div><strong>{item.summary}</strong><p>{humanize(item.commandType)} • {item.target}</p><small>{item.actor.label} • {formatDate(item.createdAt)}</small></div><StatusChip status={item.resultCode || item.status} /></article>)}</div>}</section>
  </div>;
}

function BattleFieldDetailView({ detail, labels, onOpenLead, onOpenCompany, onOpenConversation }: { detail: BattleFieldDetail; labels: ReturnType<typeof copyFor>; onOpenLead: (id: number) => void; onOpenCompany: (id: number) => void; onOpenConversation: (id: number, intent?: "viewConversation") => void }) {
  const battlefield = detail.battlefield as BattleFieldDetail["battlefield"] & { leadName?: string; companyName?: string; opportunityTitle?: string; leadId: number; companyId: number };
  return <div className="bfDetailView">
    <div className="bfDetailHeader"><StatusChip status={battlefield.lifecycleStage} />{battlefield.reviewRequired && <span className="bfReviewFlag"><FileWarning size={13} />{labels.reviewRequired}</span>}</div>
    <dl className="bfIdentityGrid"><div><dt>{labels.lead}</dt><dd><button onClick={() => onOpenLead(battlefield.leadId)}>{battlefield.leadName || battlefield.leadLabel}</button></dd></div><div><dt>{labels.company}</dt><dd><button onClick={() => onOpenCompany(battlefield.companyId)}>{battlefield.companyName || battlefield.companyLabel}</button></dd></div><div><dt>{labels.opportunity}</dt><dd>{battlefield.opportunityTitle || battlefield.opportunityLabel}</dd></div><div><dt>{labels.language}</dt><dd>{battlefield.language}</dd></div><div><dt>{labels.created}</dt><dd>{formatDate(battlefield.createdAt)}</dd></div><div><dt>{labels.updated}</dt><dd>{formatDate(battlefield.updatedAt)}</dd></div></dl>
    <section className="bfSeedCard"><span className="uiEyebrow">{labels.seedReason}</span><p>{battlefield.initialStageSeedReason || labels.noSeedReason}</p></section>
    {detail.stageSuggestion && <section className="bfSuggestionCard"><SlidersHorizontal size={17} /><div><strong>{labels.readOnlySuggestion}: {detail.stageSuggestion.suggestedStage}</strong><p>{detail.stageSuggestion.reason}</p><small>{labels.suggestionNotApplied}</small></div></section>}
    <section><div className="bfSectionHeading"><h3>{labels.recentTimeline}</h3><button onClick={() => onOpenConversation(battlefield.leadId, "viewConversation")}>{labels.openConversation}</button></div>{!detail.timeline.length ? <EmptyState title={labels.noTimeline} /> : <div className="bfTimelineList">{detail.timeline.map((event) => <article key={event.id}><span /><div><strong>{humanize(event.type)}</strong><p>{event.summary || event.subject || labels.recordedEvent}</p><small>{event.channel} • {event.status} • {formatDate(event.createdAt)}</small></div></article>)}</div>}</section>
    <section><div className="bfSectionHeading"><h3>{labels.relatedReview}</h3><span>{detail.mappingIssues.length}</span></div>{detail.mappingIssues.length ? detail.mappingIssues.map((issue) => <div className="bfCompactIssue" key={issue.id}><strong>{issue.entityLabel}</strong><span>{issue.reasonLabel}</span><StatusChip status={issue.status} /></div>) : <p className="bfMuted">{labels.noRelatedReview}</p>}</section>
  </div>;
}

function ConfirmationReview({ state, labels }: { state: ConfirmState; labels: ReturnType<typeof copyFor> }) {
  if (state.kind === "activation") return <div className="bfConfirmReview"><LockKeyhole size={20} /><dl><div><dt>{labels.capability}</dt><dd>{state.capability.label}</dd></div><div><dt>{labels.currentState}</dt><dd>{state.capability.enabled ? labels.enabled : labels.disabled}</dd></div><div><dt>{labels.resultingState}</dt><dd>{state.enabled ? labels.enabled : labels.disabled}</dd></div><div><dt>{labels.version}</dt><dd>{state.capability.version}</dd></div></dl></div>;
  if (state.kind === "disposition") return <div className="bfConfirmReview"><FileWarning size={20} /><dl><div><dt>{labels.affectedRecord}</dt><dd>{state.issue.entityLabel}</dd></div><div><dt>{labels.currentState}</dt><dd>{labels.status[state.issue.status]}</dd></div><div><dt>{labels.action}</dt><dd>{humanize(state.action)}</dd></div></dl></div>;
  return <div className="bfConfirmReview strong"><AlertTriangle size={20} /><p>{labels.strongMutationWarning}</p><dl><div><dt>{labels.affectedRecord}</dt><dd>{state.issue.entityLabel}</dd></div><div><dt>{labels.lead}</dt><dd>{state.candidate.leadLabel}</dd></div><div><dt>{labels.company}</dt><dd>{state.candidate.companyLabel}</dd></div><div><dt>{labels.opportunity}</dt><dd>{state.candidate.opportunityLabel}</dd></div><div><dt>{labels.resultingAssignment}</dt><dd>{state.candidate.battlefieldId ? `BF-${state.candidate.battlefieldId}` : labels.createdOnConfirm}</dd></div></dl></div>;
}

function Pager({ offset, total, labels, onChange }: { offset: number; total: number; labels: ReturnType<typeof copyFor>; onChange: (offset: number) => void }) {
  if (total <= 50) return null;
  return <div className="bfPager"><button disabled={offset === 0} onClick={() => onChange(Math.max(0, offset - 50))}>{labels.previous}</button><span>{offset + 1}–{Math.min(offset + 50, total)} / {total}</span><button disabled={offset + 50 >= total} onClick={() => onChange(offset + 50)}>{labels.next}</button></div>;
}

function LoadingState() { return <div className="bfLoading"><RefreshCw className="spin" size={20} /><span>Loading local review data…</span></div>; }

function classifyConflict(error: unknown, labels: ReturnType<typeof copyFor>): OperatorConflict {
  if (!(error instanceof ApiError)) return { kind: "network", title: labels.requestFailed, message: messageOf(error), reloadAvailable: false };
  if (error.status === 404) return { kind: "missing", title: labels.recordMissing, message: labels.recordMissingText, reloadAvailable: true };
  if (error.status === 409) return { kind: "stale", title: labels.stateChanged, message: conflictMessage(error.code, labels), reloadAvailable: true };
  if (error.status === 422 && ["BATTLEFIELD_COMMAND_DISABLED", "EXTERNAL_EXECUTORS_DISABLED"].includes(error.code)) return { kind: "disabled", title: labels.capabilityDisabled, message: messageOf(error), reloadAvailable: false, focusActivation: true };
  if (error.status === 422) return { kind: "business", title: labels.ruleBlocked, message: messageOf(error), reloadAvailable: false };
  return { kind: "invalid", title: labels.invalidRequest, message: messageOf(error), reloadAvailable: false };
}

function conflictMessage(code: string, labels: ReturnType<typeof copyFor>) {
  if (code === "MAPPING_CANDIDATES_CHANGED") return labels.candidatesChanged;
  if (code === "ENTITY_ALREADY_MAPPED" || code === "ENTITY_MAPPING_CONFLICT") return labels.alreadyMapped;
  if (code === "IDEMPOTENCY_KEY_CONFLICT") return labels.replayConflict;
  if (code === "STALE_ACTIVATION_STATE") return labels.activationChanged;
  return labels.stateChangedText;
}

function confirmationTitle(state: ConfirmState | null, labels: ReturnType<typeof copyFor>) {
  if (!state) return labels.confirmAction;
  if (state.kind === "resolve") return labels.confirmResolution;
  if (state.kind === "activation") return state.enabled ? labels.confirmActivation : labels.confirmDeactivation;
  return `${labels.confirmAction}: ${humanize(state.action)}`;
}

function formatDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function humanize(value: string) { return String(value || "").replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase()); }

function copyFor(lang: Lang) {
  const fa = lang === "fa";
  return {
    operatorEyebrow: fa ? "مرکز عملیات محلی" : "Local operations center", title: fa ? "بازبینی BattleFields" : "BattleFields Review",
    subtitle: fa ? "بررسی هویت، نگاشت و فرمان‌ها بدون اجرای خودکار AI یا تغییر خارجی." : "Inspect identity, mapping, and local commands without automatic AI or external execution.",
    refresh: fa ? "تازه‌سازی" : "Refresh", sections: fa ? "بخش‌های BattleFields" : "BattleFields sections",
    overview: fa ? "نمای کلی" : "Overview", battlefields: "BattleFields", mapping: fa ? "بازبینی نگاشت" : "Mapping Review", operations: fa ? "عملیات" : "Operations",
    loadError: fa ? "داده‌های بازبینی بارگذاری نشد." : "Review data could not be loaded.", commandComplete: fa ? "فرمان محلی با موفقیت ثبت شد." : "Local command completed and was recorded.",
    records: fa ? "رکورد" : "records", search: fa ? "جستجوی لید، شرکت یا فرصت" : "Search Lead, Company, or Opportunity",
    stage: fa ? "مرحله" : "Stage", allStages: fa ? "همه مراحل" : "All Stages", pinned: fa ? "سنجاق‌شده" : "Pinned", notPinned: fa ? "بدون سنجاق" : "Not pinned", anyPin: fa ? "همه وضعیت‌های سنجاق" : "Any pin state",
    reviewRequired: fa ? "نیازمند بازبینی" : "Review required", reviewedSeed: fa ? "Seed بازبینی‌شده" : "Seed reviewed", anyReview: fa ? "همه وضعیت‌های بازبینی" : "Any review state",
    status: { open: fa ? "باز" : "Open", deferred: fa ? "به‌تعویق‌افتاده" : "Deferred", ignored: fa ? "نادیده‌گرفته‌شده" : "Ignored", resolved: fa ? "حل‌شده" : "Resolved" } as Record<MappingStatus, string>,
    mappingDisabled: fa ? "فرمان نگاشت غیرفعال است" : "Mapping commands disabled", reviewGuide: fa ? "قاعده بازبینی" : "Review rule",
    reviewGuideText: fa ? "هر مورد باید با هویت کامل لید، شرکت و فرصت بررسی شود." : "Every issue must be reviewed against the complete Lead, Company, and Opportunity identity.",
    noAutoResolve: fa ? "بدون حل خودکار" : "No automatic resolution", noFirstCandidate: fa ? "بدون انتخاب اولین Candidate" : "Never select the first candidate implicitly", strongConfirmation: fa ? "تأیید قوی برای Resolution" : "Strong confirmation for resolution",
    mappingShort: fa ? "نگاشت" : "mapping", actionsShort: fa ? "فرمان" : "actions", candidates: fa ? "Candidateها" : "Candidates", changed: fa ? "تغییر یافته" : "Changed", exactReview: fa ? "قابل بررسی دقیق" : "Exact review available",
    totalBattlefields: fa ? "کل BattleFields" : "Total BattleFields", openMappingCount: fa ? "نگاشت‌های باز" : "Open Mapping Issues", stageReview: fa ? "بازبینی Stage" : "Stage review issues", unresolvedRequests: fa ? "درخواست‌های باز" : "Unresolved requests", failedRequests: fa ? "درخواست‌های ناموفق" : "Failed requests", disabledCapabilities: fa ? "قابلیت‌های غیرفعال" : "Disabled capabilities",
    nextReview: fa ? "اقدام بعدی" : "Next review", mappingNeedsAttention: fa ? "صف نگاشت نیازمند توجه است" : "Mapping queue needs attention", mappingAttentionText: fa ? "موارد را یکی‌یکی و بدون حدس بررسی کنید." : "Review records one at a time without guessing identity.", queueClear: fa ? "صف باز خالی است" : "Open queue is clear", queueClearText: fa ? "هیچ Resolution خودکاری انجام نشده است." : "No automatic resolution has occurred.", openMapping: fa ? "باز کردن صف" : "Open Mapping Review",
    safetyBoundary: fa ? "مرز ایمنی" : "Safety boundary", safetyText: fa ? "خواندن همیشه فعال است؛ Mutationهای محلی مستقل و تأییدمحور هستند." : "Reads stay available; local mutations are independently activated and confirmation-driven.", reads: fa ? "خواندن" : "Reads", alwaysOn: fa ? "همیشه فعال" : "Always on", externalExecutors: fa ? "Executor خارجی" : "External executors", unavailable: fa ? "غیرقابل‌دسترس" : "Unavailable",
    legacyDebt: fa ? "بدهی داده Legacy" : "Separate Legacy data debt", legacyDebtText: fa ? "۱۵ خطای Foreign Key تاریخی متعلق به جریان نگاشت BattleFields نیستند." : "The 15 historical foreign-key violations are not BattleFields Mapping failures.",
    noData: fa ? "داده‌ای موجود نیست" : "No operator data", noDataText: fa ? "اتصال Backend را بررسی و دوباره تازه‌سازی کنید." : "Check the Backend connection and refresh explicitly.",
    noBattlefields: fa ? "BattleFieldی پیدا نشد" : "No BattleFields found", noBattlefieldsText: fa ? "فیلترها را تغییر دهید؛ هیچ تولید خودکاری اجرا نمی‌شود." : "Adjust filters. No enrichment or generation runs automatically.",
    noMappingIssues: fa ? "موردی در این صف نیست" : "No issues in this queue", noMappingIssuesText: fa ? "وضعیت دیگری را انتخاب کنید یا دستی تازه‌سازی کنید." : "Choose another status or refresh explicitly.",
    auditFocus: fa ? "یافته دقیق کیفیت داده از Today" : "Exact data-quality finding from Today", openAuditCompatibility: fa ? "باز کردن نمای ممیزی" : "Open Audit compatibility view",
    battlefieldDetail: fa ? "جزئیات BattleField" : "BattleField detail", readOnlyDetail: fa ? "نمای خواندنی؛ باز شدن این پنل AI اجرا نمی‌کند." : "Read-only detail. Opening this drawer does not run AI.", mappingDetail: fa ? "جزئیات نگاشت" : "Mapping detail",
    openWorkspace: fa ? "باز کردن Workspace" : "Open Workspace", workspace: fa ? "Workspace" : "Workspace", details: fa ? "جزئیات" : "Details",
    affectedRecord: fa ? "رکورد تحت‌تأثیر" : "Affected record", reason: fa ? "دلیل" : "Reason", sourceContext: fa ? "زمینه منبع" : "Source context", lastChanged: fa ? "آخرین تغییر" : "Last changed", currentAssignment: fa ? "نگاشت فعلی" : "Current assignment",
    reviewConstraint: fa ? "محدودیت بازبینی" : "Review constraint", activationRequired: fa ? "فعال‌سازی لازم است" : "Activation required", enableMapping: fa ? "ابتدا Mapping Resolution را فعال کنید." : "Activate Mapping Resolution first.", enableAdapters: fa ? "Compatibility Adapters برای این رکورد لازم است." : "Compatibility Adapters are required for this record.",
    noCandidates: fa ? "Candidate دقیقی موجود نیست" : "No exact candidates", noCandidatesText: fa ? "این مورد باید بدون حدس باز بماند." : "Keep this issue reviewable; do not guess an identity.", createdOnConfirm: fa ? "پس از تأیید ساخته می‌شود" : "Created only on confirmation",
    resolvedCannotReopen: fa ? "Resolution تکمیل‌شده بدون Workflow مستقل Remapping قابل بازگشایی نیست." : "A completed resolution cannot be reopened without a separate remapping workflow.", reopen: fa ? "بازگشایی" : "Reopen", ignore: fa ? "نادیده گرفتن" : "Ignore", defer: fa ? "تعویق" : "Defer", reviewAndResolve: fa ? "بازبینی و Resolve" : "Review & Resolve",
    activation: fa ? "فعال‌سازی فرمان‌ها" : "Command activation", activationIntro: fa ? "هر قابلیت محلی مستقل و با تأیید تغییر می‌کند." : "Each local capability changes independently after confirmation.", version: fa ? "نسخه" : "Version", enabled: fa ? "فعال" : "Enabled", disabled: fa ? "غیرفعال" : "Disabled", activate: fa ? "فعال‌کردن" : "Activate", deactivate: fa ? "غیرفعال‌کردن" : "Deactivate",
    actionRequests: fa ? "Action Requestها" : "Action Requests", requestIntro: fa ? "Payloadها به خلاصه‌های تایپ‌شده تبدیل شده‌اند." : "Stored payloads are projected into typed summaries.", noRequests: fa ? "درخواستی ثبت نشده" : "No Action Requests", category: fa ? "دسته" : "Category", confirmation: fa ? "سطح تأیید" : "Confirmation", actor: fa ? "عامل" : "Actor", created: fa ? "ایجاد" : "Created", failure: fa ? "خطا" : "Failure", attempts: fa ? "تلاش‌ها" : "Attempts", noAttempts: fa ? "تلاشی ثبت نشده است." : "No execution attempts recorded.", noResult: fa ? "بدون نتیجه" : "No result",
    commandHistory: fa ? "تاریخچه فرمان" : "Command history", auditIntro: fa ? "فعالیت محلی قابل‌انتساب و خواندنی." : "Readable, attributable local command activity.", noAudit: fa ? "تاریخچه‌ای موجود نیست" : "No command history",
    lead: fa ? "لید" : "Lead", company: fa ? "شرکت" : "Company", opportunity: fa ? "فرصت" : "Opportunity", language: fa ? "زبان کاری" : "Working language", updated: fa ? "به‌روزرسانی" : "Updated", seedReason: fa ? "دلیل Seed اولیه" : "Initial seed reason", noSeedReason: fa ? "دلیلی ثبت نشده است." : "No seed reason recorded.",
    readOnlySuggestion: fa ? "پیشنهاد فقط‌خواندنی Stage" : "Read-only Stage suggestion", suggestionNotApplied: fa ? "این پیشنهاد اعمال نشده و برای تغییر نیازمند Action Request تأییدشده است." : "This suggestion is not applied. A confirmed Action Request is required.", recentTimeline: fa ? "Timeline اخیر" : "Recent Timeline", openConversation: fa ? "باز کردن Conversation" : "Open Conversation", noTimeline: fa ? "رویدادی ثبت نشده" : "No Timeline events", recordedEvent: fa ? "رویداد ثبت‌شده" : "Recorded event", relatedReview: fa ? "بازبینی‌های مرتبط" : "Related review", noRelatedReview: fa ? "مورد مرتبطی وجود ندارد." : "No related review items.",
    confirmSummary: fa ? "هیچ عملی قبل از تأیید صریح انجام نمی‌شود." : "Nothing changes until you explicitly confirm.", reasonPlaceholder: fa ? "دلیل قابل‌خواندن این تصمیم را ثبت کنید…" : "Record a readable reason for this decision…", cancel: fa ? "لغو" : "Cancel", confirmAction: fa ? "تأیید اقدام" : "Confirm action", executing: fa ? "در حال ثبت…" : "Recording…",
    capability: fa ? "قابلیت" : "Capability", currentState: fa ? "وضعیت فعلی" : "Current state", resultingState: fa ? "وضعیت نهایی" : "Resulting state", action: fa ? "اقدام" : "Action", strongMutationWarning: fa ? "این یک Mutation محلی قوی است. هویت کامل را قبل از تأیید بررسی کنید." : "This is a strong local mutation. Review the complete identity before confirming.", resultingAssignment: fa ? "نگاشت نهایی" : "Resulting assignment",
    reloadCurrent: fa ? "بارگذاری وضعیت فعلی" : "Reload current state", openActivation: fa ? "باز کردن Activation" : "Open Activation", requestFailed: fa ? "درخواست انجام نشد" : "Request did not complete", recordMissing: fa ? "رکورد موجود نیست" : "Record unavailable", recordMissingText: fa ? "رکورد حذف یا جابه‌جا شده است؛ وضعیت فعلی را دوباره بارگذاری کنید." : "The record was removed or moved. Reload current state.", stateChanged: fa ? "وضعیت تغییر کرده است" : "State changed", stateChangedText: fa ? "رکورد پس از بازبینی تغییر کرده؛ فرمان به‌صورت خودکار تکرار نشد." : "The record changed after review. The command was not replayed automatically.", capabilityDisabled: fa ? "قابلیت غیرفعال است" : "Capability disabled", ruleBlocked: fa ? "قاعده کسب‌وکار مانع شد" : "Business rule blocked the command", invalidRequest: fa ? "درخواست نامعتبر" : "Invalid request",
    candidatesChanged: fa ? "Candidateها تغییر کرده‌اند. وضعیت فعلی را بارگذاری و دوباره بررسی کنید." : "Candidates changed. Reload and review the current set.", alreadyMapped: fa ? "رکورد قبلاً نگاشت شده است. هیچ Remapping خودکاری انجام نشد." : "The record is already mapped. No automatic remapping occurred.", replayConflict: fa ? "این کلید قبلاً برای Payload دیگری استفاده شده است. یک تلاش بازبینی جدید آغاز کنید." : "This key belongs to a different payload. Start a new reviewed attempt.", activationChanged: fa ? "نسخه Activation تغییر کرده است. وضعیت فعلی را بارگذاری کنید." : "Activation version changed. Reload current state.",
    confirmResolution: fa ? "تأیید Resolution نگاشت" : "Confirm Mapping Resolution", confirmActivation: fa ? "تأیید فعال‌سازی" : "Confirm activation", confirmDeactivation: fa ? "تأیید غیرفعال‌سازی" : "Confirm deactivation", previous: fa ? "قبلی" : "Previous", next: fa ? "بعدی" : "Next"
  };
}
