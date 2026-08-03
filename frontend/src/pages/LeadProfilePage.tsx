import { useCallback, useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { api } from "../api/client";
import { conversationsApi } from "../api/conversations.api";
import { leadsApi } from "../api/leads.api";
import {
  SourceEvidenceList
} from "../components/leads";
import { confidenceLabel, intelligenceSections, plain, sections, short, widgetPreview, type IntelligenceKind } from "../components/leads/lead-display";
import { EmptyState, GlassModal, SideDrawer } from "../components/ui";
import { CommunicationTimeline } from "../components/messages";
import { type CompletionItem } from "../components/intelligence";
import {
  ActionWidget,
  CommandWidget,
  ContextWidget,
  EntityHeader,
  IntelligenceWidget,
  TrustCenter,
  type IntelligenceTab
} from "../components/workspace";
import type { AuditItem, AuditRun, DecisionBrief, Lead, SourceEvidence } from "../types/lead";
import type { CommunicationEvent } from "../types/conversation";

type DetailKind = "intelligence" | null;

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
  const [companyB3, setCompanyB3] = useState("");
  const [companyHasB3, setCompanyHasB3] = useState(false);
  const [auditRuns, setAuditRuns] = useState<AuditRun[] | null>(null);
  const [communicationEvents, setCommunicationEvents] = useState<CommunicationEvent[]>([]);
  const [detail, setDetail] = useState<DetailKind>(null);
  const [drawer, setDrawer] = useState<"message" | "improve" | "evidence" | "audit" | "timeline" | "brief" | "more" | null>(null);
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
      setCompanyB3(results[5].status === "fulfilled" ? results[5].value?.b3?.snapshot || results[5].value?.b3?.card || "" : "");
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

  const commandDecision = previewValue(
    brief?.payload?.decision || brief?.payload?.recommended_action || lead.priorityAction,
    lead.answer ? "Respond to the lead" : "Advance this relationship"
  );
  const commandWhy = previewValue(
    brief?.payload?.best_angle || brief?.summary || lead.p3Snapshot || lead.p3Card,
    completion[0]?.why || "Review the cached lead context before acting."
  );
  const commandNext = previewValue(
    brief?.payload?.next_action || lead.lifecycleAction || lead.priorityAction,
    completion[0]?.action || "Review the outreach path"
  );
  const intelligenceTabs: IntelligenceTab[] = [
    {
      id: "overview",
      label: "Overview",
      status: { label: briefComplete ? "Reviewed" : "Needs review", tone: briefComplete ? "success" : "warning" },
      items: [
        { label: "Current angle", value: previewValue(brief?.payload?.best_angle || lead.p3Snapshot || lead.p3Card, "Needs review") },
        { label: "Opportunity", value: previewValue(lead.inofitOffer || companyInofit || lead.priorityAction, "Needs review") },
        { label: "Risk", value: previewValue(lead.evidenceLimitations || weak?.reason, "Validate assumptions") },
        { label: "Evidence", value: sourceTypesLabel(evidence) },
        { label: "Confidence", value: confidenceLabel(lead.confidence) }
      ]
    }
  ];
  const currentStage = lead.answer ? "Reply received" : lead.dateMsgSent ? "Awaiting reply" : lead.status || "Outreach needed";
  const eventActivity = communicationEvents.slice(-3).reverse().map((event) => ({
    label: event.summary || event.subject || event.type.replace(/_/g, " "),
    detail: event.sentAt || event.createdAt,
    tone: event.requiresResponse ? "warning" as const : event.direction === "inbound" ? "info" as const : "success" as const
  }));
  const sourceTypes = [...new Set(evidence.map((item) => item.source_type).filter(Boolean))];

  return <section className="workspaceSystemPage leadWorkspacePage">
    <EntityHeader
      eyebrow="Lead workspace"
      title={lead.name}
      subtitle={[lead.jobTitle || lead.roleTitle, lead.company || lead.accountName].filter(Boolean).join(" · ")}
      badges={[
        { label: lead.priorityLevel || lead.priorityRank || "Unranked", tone: lead.priorityLevel || lead.priorityRank ? "accent" : "neutral" },
        { label: lead.answer ? "Replied" : lead.status || "Open", tone: lead.answer ? "success" : "info" },
        ...(lead.platform ? [{ label: lead.platform, tone: "neutral" as const }] : [])
      ]}
      stage={currentStage}
      actions={<>
        <button className="primary" onClick={() => setDrawer("message")}>Send message</button>
        <button onClick={() => onNavigate("meetings")}>Meeting</button>
        <button onClick={() => setDrawer("more")}>More</button>
      </>}
    />
    <CommandWidget
      decision={commandDecision}
      why={commandWhy}
      nextAction={commandNext}
      primaryAction={<button className="primary" onClick={() => setDrawer("message")}>Send</button>}
      secondaryActions={<><button onClick={() => onNavigate("meetings")}>Meeting</button><button onClick={() => setDrawer("brief")}>Brief</button></>}
    />
    {actionErrorCopy(allIssues)}
    <div className="workspacePrimaryGrid">
      <ContextWidget
        title="Person snapshot"
        question="Who is this person?"
        items={[
          { label: "Name", value: lead.name },
          { label: "Role", value: lead.jobTitle || lead.roleTitle || "Needs review" },
          { label: "Company", value: lead.company || lead.accountName || "Needs match" },
          { label: "Relationship", value: lead.answer ? "Replied" : lead.dateMsgSent ? "Contacted" : "Not contacted", tone: lead.answer ? "success" : "neutral" },
          { label: "Priority", value: lead.priorityLevel || lead.priorityRank || "Unranked", tone: "accent" },
          { label: "Opportunity", value: previewValue(brief?.payload?.best_angle || lead.priorityAction, "Needs review") }
        ]}
        onOpen={lead.primaryCompanyId ? () => onOpenCompany(lead.primaryCompanyId!) : undefined}
      />
      <IntelligenceWidget tabs={intelligenceTabs} onOpen={() => setDetail("intelligence")} />
      <ActionWidget
        title="Outreach action"
        question="What message can be executed now?"
        status={{ label: lead.msg ? weak ? "Review required" : "Ready" : "Missing", tone: lead.msg ? weak ? "warning" : "success" : "warning" }}
        items={[
          { label: "Channel", value: lead.platform || "Manual" },
          { label: "Message status", value: lead.dateMsgSent ? "Sent" : lead.msg ? weak ? "Review required" : "Ready" : "Missing" },
          { label: "Follow-up", value: lead.dateToFollowup || "Not scheduled" },
        ]}
        preview={short(lead.msg, 110, "No reviewed message is available.")}
        onOpen={() => setDrawer("message")}
        actions={<>
          {lead.msg && <button onClick={() => navigator.clipboard.writeText(lead.msg || "")}>Copy</button>}
          <button onClick={() => setDrawer("improve")}><Sparkles size={14} />Improve</button>
          <button onClick={() => onNavigate("meetings")}>Schedule</button>
          <button className="primary" onClick={() => setDrawer("message")}>Send</button>
        </>}
      />
    </div>
    <TrustCenter
      activity={eventActivity.length ? eventActivity : [{ label: "No communication recorded", detail: "Open the message action to begin", tone: "neutral" }]}
      evidenceCount={evidence.length}
      sources={sourceTypes}
      confidence={confidenceLabel(lead.confidence || brief?.payload?.confidence)}
      auditStatus={!auditAvailable ? "Not run" : allIssues.length ? `${allIssues.length} open` : "Clear"}
      relationships={<div className="workspaceRelationshipLinks">
        {related.filter((item) => item.id !== lead.id).slice(0, 3).map((item) => <button key={item.id} onClick={() => item.id && onOpenLead(item.id)}>{item.name}</button>)}
        {!related.filter((item) => item.id !== lead.id).length && <span>No related leads</span>}
      </div>}
      onOpenEvidence={() => setDrawer("evidence")}
      onOpenTimeline={() => setDrawer("timeline")}
      onOpenAudit={() => setDrawer("audit")}
    />

    <GlassModal open={detail === "intelligence"} onClose={() => setDetail(null)} title="Full lead intelligence" summary="P3, Company B3, and Offer Fit · cached content only"><div className="workspaceDetailStack"><section><h3>P3 — Person intelligence</h3><ReadableReport text={lead.p3Snapshot || lead.p3Card} kind="leadP3" /></section><section><h3>Company B3</h3><ReadableReport text={companyB3 || lead.b3Snapshot || lead.b3Card} kind="companyB3" /></section><section><h3>Offer Fit</h3><ReadableReport text={lead.inofitOffer || companyInofit} kind="leadInofit" /></section></div></GlassModal>
    <SideDrawer open={drawer === "message"} onClose={() => setDrawer(null)} title="Outreach message" summary={`${lead.platform || "Channel not set"} · ${lead.dateMsgSent || "Not sent"}`}><div className="drawerMessage">{short(lead.msg, 1800, "No message has been prepared yet.")}</div><div className="moduleActions">{lead.msg && <button onClick={() => navigator.clipboard.writeText(lead.msg || "")}>Copy message</button>}<button onClick={() => setDrawer("improve")}><Sparkles size={15} />Improve</button>{lead.msg && !lead.dateMsgSent && <button className="primary" onClick={async () => { await leadsApi.markSent(id); setDrawer(null); await load(); }}>Mark sent</button>}</div></SideDrawer>
    <SideDrawer open={drawer === "improve"} onClose={() => setDrawer(null)} title="Message improvement" summary="Review guidance only · message is never overwritten automatically"><ReadableReport text={improvement?.summary || improvement?.payload?.recommended_action || weak?.recommended_action} empty="No cached improvement brief is available. Open Lead Automation to create one explicitly." /></SideDrawer>
    <SideDrawer open={drawer === "evidence"} onClose={() => setDrawer(null)} title="Source evidence" summary="Verified and inferred sources are separated"><SourceEvidenceList evidence={evidence} /></SideDrawer>
    <SideDrawer open={drawer === "audit"} onClose={() => setDrawer(null)} title="Audit items" summary={`${allIssues.length} unresolved item${allIssues.length === 1 ? "" : "s"}`}><div className="auditDrawerList">{allIssues.map((item) => <article key={item.id}><span className="uiChip tone-warning">{item.issue_type}</span><h3>{item.reason}</h3><p>{item.recommended_action}</p></article>)}</div></SideDrawer>
    <SideDrawer open={drawer === "timeline"} onClose={() => setDrawer(null)} title="Communication history" summary={`${communicationEvents.length} recorded event${communicationEvents.length === 1 ? "" : "s"}`}><CommunicationTimeline events={communicationEvents} /></SideDrawer>
    <SideDrawer open={drawer === "brief"} onClose={() => setDrawer(null)} title="Decision brief" summary="Cached decision support · no AI runs on open"><ReadableReport text={brief?.summary || brief?.payload} empty="No decision brief is available." /></SideDrawer>
    <SideDrawer open={drawer === "more"} onClose={() => setDrawer(null)} title="More lead actions" summary="Existing local actions"><div className="moduleActions"><button onClick={() => lead.primaryCompanyId && onOpenCompany(lead.primaryCompanyId)} disabled={!lead.primaryCompanyId}>Open company</button><button onClick={() => setDrawer("audit")}>Quality & audit</button><button onClick={() => window.print()}>Print / export</button>{lead.dateMsgSent && !lead.answer && <button onClick={async () => { await leadsApi.markReplied(id); setDrawer(null); await load(); }}>Mark replied</button>}</div></SideDrawer>
  </section>;
}

function previewValue(value: unknown, fallback: string) {
  const preview = widgetPreview(value, { maxSentence: 145, maxBullets: 0 });
  return preview.state === "ready" ? preview.summary : fallback;
}

function sourceTypesLabel(evidence: SourceEvidence[]) {
  const labels = [...new Set(evidence.map((item) => item.source_type).filter(Boolean))].slice(0, 2);
  return labels.length ? labels.join(" + ") : "Needs evidence";
}

function actionErrorCopy(items: AuditItem[]) {
  const blocked = items.find((item) => /blocked/i.test(item.severity) || /blocked/i.test(item.issue_type));
  return blocked ? <div className="inlineActionError">{short(blocked.reason, 180, "Content requires review before use.")}</div> : null;
}

function ReadableReport({ text, empty = "No cached detail is available.", kind }: { text?: unknown; empty?: string; kind?: IntelligenceKind }) {
  const content = plain(text, "").trim();
  if (!content) return <EmptyState title={empty} />;
  const items = kind ? intelligenceSections(text, kind) : sections(text).map((item, index) => ({ key: `${item.title}-${index}`, ...item }));
  return <div className="readableReport">{items.map((item) => <section key={item.key}><h3>{item.title}</h3><p>{item.body}</p></section>)}</div>;
}
