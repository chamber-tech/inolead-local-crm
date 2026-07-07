import { useCallback, useEffect, useMemo, useState } from "react";
import { Archive, Filter, LayoutGrid, List, Search, Table2, Workflow } from "lucide-react";
import { api } from "../api/client";
import { leadsApi } from "../api/leads.api";
import { LeadBulkActions, LeadDeckView, LeadFilters, LeadListView, LeadTableView, LeadWorkQueue, emptyFilters, matchesFilters, type LeadFilterState } from "../components/leads";
import type { LeadActionHandlers } from "../components/leads/LeadOperationalCard";
import { buildOperationalLead, queueMeta, queueOrder, searchable, type OperationalLead } from "../components/leads/lead-operations";
import { EmptyState, SideDrawer } from "../components/ui";
import type { AuditItem } from "../types/lead";

type View="queue"|"deck"|"list"|"table";
export function AllLeadsPage({onOpenLead,onOpenCompany,onNavigate}:{onOpenLead:(id:number)=>void;onOpenCompany:(id:number)=>void;onNavigate:(page:string)=>void}){
  const [leads,setLeads]=useState<OperationalLead[]>([]);const [loading,setLoading]=useState(true);const [error,setError]=useState("");const [query,setQuery]=useState("");const [view,setView]=useState<View>("queue");const [filters,setFilters]=useState<LeadFilterState>(emptyFilters);const [filtersOpen,setFiltersOpen]=useState(false);const [selected,setSelected]=useState(new Set<number>());const [drawer,setDrawer]=useState<{kind:"message"|"improve";lead:OperationalLead}|null>(null);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
  const load=useCallback(async()=>{setLoading(true);setError("");try{const [leadRows,contexts,audit]=await Promise.all([leadsApi.list(),leadsApi.operationalContext(),leadsApi.latestAuditItems()]);const contextMap=new Map(contexts.map(item=>[item.leadId,item]));const byLead=new Map<number,AuditItem[]>();audit.items.forEach(item=>{if(!["lead","message"].includes(item.entity_type))return;byLead.set(item.entity_id,[...(byLead.get(item.entity_id)||[]),item]);});setLeads(leadRows.map(lead=>buildOperationalLead(lead,contextMap.get(Number(lead.id)),byLead.get(Number(lead.id))||[],audit.available)));}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setLoading(false);}},[]);useEffect(()=>{load();},[load]);
  const visible=useMemo(()=>leads.filter(lead=>(!query||searchable(lead).includes(query.toLowerCase()))&&matchesFilters(lead,filters)),[leads,query,filters]);
  const activeCount=useMemo(()=>leads.filter(lead=>!["archived","nurture","inactive"].includes(String(lead.status||"active").toLowerCase())).length,[leads]);
  const archivedCount=useMemo(()=>leads.filter(lead=>String(lead.status||"active").toLowerCase()==="archived").length,[leads]);
  const select=(id:number,checked:boolean)=>setSelected(current=>{const next=new Set(current);checked?next.add(id):next.delete(id);return next;});
  const markSent=async(lead:OperationalLead)=>{if(!window.confirm(`Mark ${lead.name}'s message as sent?`))return;await leadsApi.markSent(Number(lead.id));await load();};
  const markReplied=async(lead:OperationalLead)=>{if(!window.confirm(`Mark ${lead.name} as replied?`))return;await leadsApi.markReplied(Number(lead.id));await load();};
  const archive=async(lead:OperationalLead)=>{const restore=lead.status==="archived";if(!window.confirm(`${restore?"Restore":"Archive / nurture"} ${lead.name}?`))return;restore?await leadsApi.restore(Number(lead.id)):await leadsApi.archive(Number(lead.id));await load();};
  const actions:LeadActionHandlers={onOpen:lead=>onOpenLead(Number(lead.id)),onCompany:lead=>lead.primaryCompanyId&&onOpenCompany(lead.primaryCompanyId),onMessage:lead=>setDrawer({kind:"message",lead}),onImprove:lead=>setDrawer({kind:"improve",lead}),onMarkSent:markSent,onMarkReplied:markReplied,onFollowup:()=>onNavigate("meetings"),onArchive:archive};
  const bulkArchive=async()=>{if(!selected.size||!window.confirm(`Archive ${selected.size} selected leads?`))return;setBusy(true);try{await Promise.all([...selected].map(id=>leadsApi.archive(id)));setSelected(new Set());await load();}finally{setBusy(false);}};
  const bulkAudit=async()=>{if(!selected.size)return;setBusy(true);try{await leadsApi.auditSelected([...selected]);setNotice(`Audit completed for ${selected.size} selected leads.`);setSelected(new Set());await load();}finally{setBusy(false);}};
  const exportSelected=()=>{const rows=leads.filter(lead=>selected.has(Number(lead.id)));const csv=[["Name","Company","Role","Priority","Category","Status"],...rows.map(lead=>[lead.name,lead.accountName||lead.company||"",lead.jobTitle||"",lead.priorityLevel||"",lead.contactCategory||"",lead.status||""])].map(row=>row.map(value=>`"${String(value).replace(/"/g,'""')}"`).join(",")).join("\n");const url=URL.createObjectURL(new Blob([csv],{type:"text/csv"}));const link=document.createElement("a");link.href=url;link.download="inolead-selected-leads.csv";link.click();URL.revokeObjectURL(url);};
  if(loading)return <div className="profileLoading"><span/><b>Loading operational lead workspace…</b></div>;if(error)return <EmptyState title="All Leads unavailable" description={error}/>;
  return <section className="allLeadsPage"><header className="allLeadsHeader"><div><span className="uiEyebrow">Operational lead management</span><h1>All Leads</h1><p>CRM view with priority, outreach, intelligence, and sync status.</p></div><div className="leadTotals"><b>{leads.length}</b><span>leads</span></div></header><div className="allLeadsToolbar"><label><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search name, company, role, location, message…"/></label><div className="leadViewSwitch">{[["queue",Workflow,"Work Queue"],["deck",LayoutGrid,"Deck"],["list",List,"List"],["table",Table2,"Table"]].map(([key,Icon,label]:any)=><button key={key} className={view===key?"active":""} onClick={()=>setView(key)}><Icon size={15}/>{label}</button>)}</div><button className="filterTrigger" onClick={()=>setFiltersOpen(true)}><Filter size={15}/>Filters</button></div><div className="leadStatusTabs" aria-label="Lead status views"><button className={!filters.status?"active":""} onClick={()=>setFilters({...filters,status:""})}><UsersIcon/>All <b>{leads.length}</b></button><button className={filters.status==="Active"?"active":""} onClick={()=>setFilters({...filters,status:"Active"})}>Active <b>{activeCount}</b></button><button className={filters.status==="Archived"?"active":""} onClick={()=>setFilters({...filters,status:"Archived"})}><Archive size={14}/>Archived <b>{archivedCount}</b></button></div><div className="queueSummary">{queueOrder.map(key=><button key={key} onClick={()=>{setView("queue");setQuery("");}}><span>{queueMeta[key].title}</span><b>{leads.filter(lead=>lead.queue===key).length}</b></button>)}</div>{notice&&<div className="allLeadsNotice">{notice}</div>}<LeadBulkActions count={selected.size} busy={busy} onClear={()=>setSelected(new Set())} onArchive={bulkArchive} onAudit={bulkAudit} onExport={exportSelected}/><div className="allLeadsBody"><LeadFilters value={filters} onChange={setFilters} mobileOpen={filtersOpen} onClose={()=>setFiltersOpen(false)}/><main>{view==="queue"&&<LeadWorkQueue leads={visible} actions={actions} selected={selected} onSelect={select}/>} {view==="deck"&&<LeadDeckView leads={visible} actions={actions} selected={selected} onSelect={select}/>} {view==="list"&&<LeadListView leads={visible} actions={actions} selected={selected} onSelect={select}/>} {view==="table"&&<LeadTableView leads={visible} actions={actions} selected={selected} onSelect={select}/>} {!visible.length&&<EmptyState title="No leads match" description="Adjust search or filters."/>}</main></div>
    <SideDrawer open={Boolean(drawer)} onClose={()=>setDrawer(null)} title={drawer?.kind==="improve"?"Improve message":"Create message"} summary={drawer?.kind==="improve"?"Review lead context and improve the current draft. No auto-send.":"No AI or sending happens automatically"}><MessageActionDrawer lead={drawer?.lead} kind={drawer?.kind} onAutomation={()=>{setDrawer(null);onNavigate("automation")}} onOpen={()=>drawer?.lead&&onOpenLead(Number(drawer.lead.id))}/></SideDrawer>
  </section>;
}

function UsersIcon(){return <span className="leadStatusDot" aria-hidden="true"/>}

function MessageActionDrawer({lead,kind,onAutomation,onOpen}:{lead?:OperationalLead;kind?:"message"|"improve";onAutomation:()=>void;onOpen:()=>void}){
  const [phase,setPhase]=useState<"idle"|"generating"|"review">("idle");
  const [improvedMsg,setImprovedMsg]=useState("");
  const [improveReason,setImproveReason]=useState("");
  const [improveError,setImproveError]=useState("");
  const [copied,setCopied]=useState(false);
  if(!lead)return null;
  const incomplete=lead.intelligenceGaps.length>0;

  const generate=async()=>{
    setPhase("generating");setImproveError("");
    try{
      const result=await api<{message:string;reason:string}>("/ai/improve-message",{method:"POST",body:{leadId:lead.id,message:lead.msg||""}});
      setImprovedMsg(result.message||"");setImproveReason(result.reason||"");setPhase("review");
    }catch(err){
      setImproveError(err instanceof Error?err.message:String(err));setPhase("idle");
    }
  };

  const copyDraft=async()=>{
    await navigator.clipboard.writeText(improvedMsg);
    setCopied(true);setTimeout(()=>setCopied(false),2500);
  };

  return <div className="messageActionDrawer">
    {incomplete&&<div className="contextWarning"><b>Intelligence context is incomplete</b><p>The message can be prepared, but review these gaps first: {lead.intelligenceGaps.slice(0,4).join(", ")}.</p></div>}
    {kind==="improve"&&lead.qualityReasons.length>0&&<div><span className="uiEyebrow">Why improvement is needed</span><ul style={{margin:"5px 0 0",paddingInlineStart:"18px",fontSize:"12px",lineHeight:1.5}}>{lead.qualityReasons.map(reason=><li key={reason}>{reason}</li>)}</ul></div>}
    <div className="drawerMessagePreview"><b>Current message</b><p>{lead.msg||"No message has been prepared."}</p></div>
    {kind==="improve"?(
      phase==="idle"?(
        <div className="moduleActions">
          {lead.msg
            ?<button className="primary" onClick={()=>void generate()}>Generate Improved Draft</button>
            :<p style={{margin:0,fontSize:"12px",color:"var(--text-muted)"}}>No message to improve yet. Open the lead profile to create one.</p>
          }
          {improveError&&<p style={{margin:0,fontSize:"12px",color:"#a33228"}}>{improveError}</p>}
        </div>
      ):phase==="generating"?(
        <p style={{margin:0,fontSize:"12px",color:"var(--text-muted)"}}>Generating improved draft\u2026</p>
      ):(
        <div style={{display:"grid",gap:"10px"}}>
          {improveReason&&<div className="contextWarning"><b>Why improved</b><p>{improveReason}</p></div>}
          <div><label style={{display:"block",marginBottom:"5px",fontSize:"11px",fontWeight:700,color:"var(--text-muted)"}}>Improved draft — edit before use:</label><textarea style={{width:"100%",minHeight:"130px",padding:"8px",fontSize:"12px",lineHeight:1.55,border:"1px solid var(--border-soft)",borderRadius:"6px",resize:"vertical",fontFamily:"inherit",boxSizing:"border-box"}} value={improvedMsg} onChange={e=>setImprovedMsg(e.target.value)}/></div>
          <div className="moduleActions">
            <button className="primary" onClick={()=>void copyDraft()}>{copied?"Copied!":"Copy Improved Draft"}</button>
            <button onClick={()=>{setPhase("idle");setImproveError("");}}>Back</button>
          </div>
        </div>
      )
    ):(
      <div className="moduleActions"><button className="primary" onClick={onAutomation}>Open message workflow</button></div>
    )}
    <div className="moduleActions"><button onClick={onOpen}>Open Full Lead Profile</button></div>
  </div>;
}
