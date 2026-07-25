import { useCallback, useEffect, useState } from "react";
import { FileSearch, Sparkles } from "lucide-react";
import { api } from "../api/client";
import { conversationsApi } from "../api/conversations.api";
import { leadsApi } from "../api/leads.api";
import {
  CompanyB3Panel, CompanyContextCard, LeadAuditStatus, LeadDecisionBrief, LeadInoFitPanel,
  LeadIntelligenceCard, LeadProfileHeader, OutreachPlaybook, P3Carousel, RelatedLeadsPanel, SourceEvidenceList
} from "../components/leads";
import { intelligenceSections, plain, sections, short, type IntelligenceKind } from "../components/leads/lead-display";
import { EmptyState, GlassModal, SideDrawer } from "../components/ui";
import { CommunicationTimeline } from "../components/messages";
import { IntelligenceCompletionStack, type CompletionItem } from "../components/intelligence";
import type { AuditItem, AuditRun, DecisionBrief, Lead, SourceEvidence } from "../types/lead";
import type { CommunicationEvent } from "../types/conversation";

type DetailKind = "p3" | "b3" | "inofit" | null;

export function LeadProfilePage({ id, onOpenLead, onOpenCompany, onNavigate, onOpenAutomation }: {
  id: number; onOpenLead: (id: number) => void; onOpenCompany: (id: number) => void; onNavigate: (page: string) => void; onOpenAutomation?: (leadId?: number | null) => void;
}) {
  const [lead, setLead] = useState<Lead | null>(null);
  const [brief, setBrief] = useState<DecisionBrief | null>(null);
  const [briefs, setBriefs] = useState<DecisionBrief[]>([]);
  const [related, setRelated] = useState<Lead[]>([]);
  const [audit, setAudit] = useState<AuditItem[]>([]);
  const [evidence, setEvidence] = useState<SourceEvidence[]>([]);
  const [companyInofit, setCompanyInofit] = useState("");
  const [companyHasB3, setCompanyHasB3] = useState(false);
  const [auditRuns, setAuditRuns] = useState<AuditRun[] | null>(null);
  const [communicationEvents, setCommunicationEvents] = useState<CommunicationEvent[]>([]);
  const [detail, setDetail] = useState<DetailKind>(null);
  const [drawer, setDrawer] = useState<"message" | "improve" | "evidence" | "audit" | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const leadData = await leadsApi.get(id); setLead(leadData);
      const results = await Promise.allSettled([
        leadsApi.decisionBrief(id), leadsApi.briefs(id), leadsApi.auditItems(id), leadsApi.evidence(id),
        leadData.primaryCompanyId ? leadsApi.related(leadData.primaryCompanyId) : Promise.resolve([]),
        leadData.primaryCompanyId ? api<any>(`/companies/${leadData.primaryCompanyId}`) : Promise.resolve(null),
        leadsApi.auditRuns(), conversationsApi.detail(id)
      ]);
      setBrief(results[0].status === "fulfilled" ? results[0].value : null);
      setBriefs(results[1].status === "fulfilled" ? results[1].value : []);
      setAudit(results[2].status === "fulfilled" ? results[2].value : []);
      setEvidence(results[3].status === "fulfilled" ? results[3].value : []);
      setRelated(results[4].status === "fulfilled" ? results[4].value as Lead[] : []);
      setCompanyInofit(results[5].status === "fulfilled" ? results[5].value?.inofit?.offer || "" : "");
      setCompanyHasB3(results[5].status === "fulfilled" ? Boolean(results[5].value?.b3) : false);
      setAuditRuns(results[6].status === "fulfilled" ? results[6].value : null);
      setCommunicationEvents(results[7].status === "fulfilled" ? results[7].value.events : []);
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)); }
    finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="profileLoading"><span /><b>Loading lead intelligence…</b></div>;
  if (error || !lead) return <EmptyState title="Lead profile unavailable" description={error || "Lead not found."} />;
  const weak = audit.find((item) => ["Weak Message", "Missing Message"].includes(item.issue_type));
  const improvement = briefs.find((item) => item.payload && (item as any).brief_type === "message_improvement") || briefs.find((item) => /message/i.test(item.title));
  const detailText = detail === "p3" ? lead.p3Snapshot || lead.p3Card : detail === "b3" ? lead.b3Snapshot || lead.b3Card : lead.inofitOffer;
  const briefComplete = Boolean(brief?.payload?.best_angle && brief?.payload?.next_action);
  const completion: CompletionItem[] = [
    !lead.p3Snapshot && !lead.p3Card && { id:"p3", title:"Missing P3", why:"Communication guidance and opening angle are unavailable.", action:"Run the lead intelligence workflow.", requiresAi:true, onAction:()=>onOpenAutomation ? onOpenAutomation(id) : onNavigate("automation"), actionLabel:"Open automation" },
    !lead.inofitOffer && { id:"lead-fit", title:"Missing Lead Entry InoFit", why:"The lead-specific offer path is not defined.", action:"Generate after company context is confirmed.", requiresAi:true, onAction:()=>onOpenAutomation ? onOpenAutomation(id) : onNavigate("automation"), actionLabel:"Open automation" },
    !lead.msg && { id:"message", title:"Missing outreach message", why:"The lead is not ready for first outreach.", action:"Prepare a message before sending.", requiresAi:true, onAction:()=>setDrawer("improve"), actionLabel:"Review message" },
    !lead.primaryCompanyId && { id:"company", title:"Missing primary company", why:"Account context cannot be reused safely.", action:"Confirm the company match.", onAction:()=>onOpenAutomation ? onOpenAutomation(id) : onNavigate("automation"), actionLabel:"Match company" },
    !briefComplete && { id:"brief", title:"Missing or incomplete Decision Brief", why:"The next action cannot be trusted yet.", action:"Refresh deterministic intelligence through audit.", onAction:()=>setDrawer("audit"), actionLabel:"View quality" },
    !evidence.length && { id:"evidence", title:"Missing source evidence", why:"Public facts and inferences cannot be reviewed.", action:"Attach or recover verified evidence.", onAction:()=>setDrawer("evidence"), actionLabel:"View evidence" },
    Boolean(lead.primaryCompanyId) && !companyHasB3 && { id:"company-b3", title:"Missing Company B3", why:"Business context is incomplete for this account.", action:"Generate B3 from the Company Profile.", requiresAi:true, onAction:()=>onOpenCompany(Number(lead.primaryCompanyId)), actionLabel:"Open company" },
    Boolean(lead.primaryCompanyId) && !companyInofit && { id:"company-fit", title:"Missing Company InoFit", why:"The account-level offer map is not available.", action:"Generate it after Company B3.", requiresAi:true, onAction:()=>onOpenCompany(Number(lead.primaryCompanyId)), actionLabel:"Open company" }
  ].filter(Boolean) as CompletionItem[];
  const localIssues = completion.map((item,index):AuditItem=>({id:-(index+1),entity_type:"lead",entity_id:id,issue_type:item.title,severity:"medium",reason:item.title,recommended_action:item.action,status:"open"}));
  const allIssues = [...audit, ...localIssues.filter((local)=>!audit.some((item)=>item.reason.toLowerCase().includes(local.issue_type.replace(/^Missing /,"" ).toLowerCase())||item.issue_type===local.issue_type))];
  const auditAvailable = Boolean(auditRuns?.length);
  const auditDate = auditRuns?.[0]?.completed_at || auditRuns?.[0]?.created_at;

  return <section className="leadIntelligencePage">
    <LeadProfileHeader lead={lead} auditCount={audit.length} onMessage={() => setDrawer("message")} onImprove={() => setDrawer("improve")} onMeeting={() => onNavigate("meetings")} onCompany={() => lead.primaryCompanyId && onOpenCompany(lead.primaryCompanyId)} onExport={() => window.print()} />
    {briefComplete && <LeadDecisionBrief brief={brief} />}
    <div className="leadCockpitGrid">
      <div className="leadCockpitMain">
        {(lead.p3Snapshot || lead.p3Card) && <P3Carousel text={lead.p3Snapshot || lead.p3Card} onOpen={() => setDetail("p3")} />}
        {lead.inofitOffer && <LeadInoFitPanel lead={lead} onOpen={() => setDetail("inofit")} />}
      </div>
      <aside className="leadCockpitRail">
        <OutreachPlaybook lead={lead} qualityIssue={weak} onImprove={() => setDrawer("improve")} onMarkSent={async () => { await leadsApi.markSent(id); await load(); }} onMarkReplied={async () => { await leadsApi.markReplied(id); await load(); }} />
        <RelatedLeadsPanel leads={related} currentId={lead.id} onOpen={onOpenLead} />
        <button className="evidenceLauncher" onClick={() => setDrawer("evidence")}><FileSearch size={17} /><span><b>Source evidence</b><small>{evidence.length} cached source{evidence.length === 1 ? "" : "s"} · hidden by default</small></span></button>
      </aside>
    </div>
    <div className="leadLowerContextGrid">
      <section className="leadCommunicationTimeline"><header><div><span className="uiEyebrow">Communication history</span><h2>Lead timeline</h2></div><span className="uiChip tone-neutral">{communicationEvents.length}</span></header><CommunicationTimeline events={communicationEvents} /></section>
      {((lead.primaryCompanyId && companyHasB3) || (!lead.primaryCompanyId && (lead.b3Snapshot || lead.b3Card))) && <CompanyB3Panel lead={lead} onOpen={() => setDetail("b3")} />}
    </div>
    <div className="leadProfilePrimaryGrid"><LeadIntelligenceCard lead={lead} /><CompanyContextCard lead={lead} companyInofit={companyInofit} onOpen={() => lead.primaryCompanyId && onOpenCompany(lead.primaryCompanyId)} /><LeadAuditStatus items={allIssues} auditAvailable={auditAvailable} auditDate={auditDate} onOpen={() => setDrawer("audit")} /></div>
    <IntelligenceCompletionStack items={completion} />

    <GlassModal open={Boolean(detail)} onClose={() => setDetail(null)} title={detail === "p3" ? "Full P3" : detail === "b3" ? (lead.primaryCompanyId ? "Company B3" : "Legacy B3") : "Lead Entry InoFit"} summary="Cached intelligence · no AI runs on open"><ReadableReport text={detailText} kind={detail === "p3" ? "leadP3" : detail === "b3" ? "companyB3" : "leadInofit"} /></GlassModal>
    <SideDrawer open={drawer === "message"} onClose={() => setDrawer(null)} title="Outreach message" summary={`${lead.platform || "Channel not set"} · ${lead.dateMsgSent || "Not sent"}`}><div className="drawerMessage">{short(lead.msg, 1800, "No message has been prepared yet.")}</div><div className="moduleActions">{lead.msg && <button onClick={() => navigator.clipboard.writeText(lead.msg || "")}>Copy message</button>}<button onClick={() => setDrawer("improve")}><Sparkles size={15} />Improve</button>{lead.msg && !lead.dateMsgSent && <button className="primary" onClick={async () => { await leadsApi.markSent(id); setDrawer(null); await load(); }}>Mark sent</button>}</div></SideDrawer>
    <SideDrawer open={drawer === "improve"} onClose={() => setDrawer(null)} title="Message improvement" summary="Review guidance only · message is never overwritten automatically"><ReadableReport text={improvement?.summary || improvement?.payload?.recommended_action || weak?.recommended_action} empty="No cached improvement brief is available. Open Lead Automation to create one explicitly." /></SideDrawer>
    <SideDrawer open={drawer === "evidence"} onClose={() => setDrawer(null)} title="Source evidence" summary="Verified and inferred sources are separated"><SourceEvidenceList evidence={evidence} /></SideDrawer>
    <SideDrawer open={drawer === "audit"} onClose={() => setDrawer(null)} title="Audit items" summary={`${allIssues.length} unresolved item${allIssues.length === 1 ? "" : "s"}`}><div className="auditDrawerList">{allIssues.map((item) => <article key={item.id}><span className="uiChip tone-warning">{item.issue_type}</span><h3>{item.reason}</h3><p>{item.recommended_action}</p></article>)}</div></SideDrawer>
  </section>;
}

function ReadableReport({ text, empty = "No cached detail is available.", kind }: { text?: unknown; empty?: string; kind?: IntelligenceKind }) {
  const content = plain(text, "").trim();
  if (!content) return <EmptyState title={empty} />;
  const items = kind ? intelligenceSections(text, kind) : sections(text).map((item, index) => ({ key: `${item.title}-${index}`, ...item }));
  return <div className="readableReport">{items.map((item) => <section key={item.key}><h3>{item.title}</h3><p>{item.body}</p></section>)}</div>;
}
