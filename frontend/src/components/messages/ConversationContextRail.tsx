import { Building2, ExternalLink, Mail, MessageCircle, Presentation, Target, Video } from "lucide-react";
import type { CommunicationEvent, ConversationItem, HandoffKind } from "../../types/conversation";
import { CommunicationTimeline } from "./CommunicationTimeline";

export function ConversationContextRail({ item, events, busy, onHandoff, onOpenLead, onOpenCompany }: { item:ConversationItem;events:CommunicationEvent[];busy:boolean;onHandoff:(kind:HandoffKind)=>void;onOpenLead:()=>void;onOpenCompany:()=>void }) {
  return <aside className="conversationContextRail">
    <section><span className="uiEyebrow">Lead + account context</span><h2>{item.name}</h2><div className="contactLinks">{item.linkedinUrl&&<a href={item.linkedinUrl} target="_blank" rel="noreferrer"><ExternalLink size={14}/>LinkedIn</a>}{item.phone&&<a href={`https://wa.me/${item.phone.replace(/\D/g,"")}`} target="_blank" rel="noreferrer"><MessageCircle size={14}/>WhatsApp</a>}{item.email&&<a href={`mailto:${item.email}`}><Mail size={14}/>Email</a>}</div><dl><div><dt>Company</dt><dd>{item.accountName||item.company||"Not set"}</dd></div><div><dt>Role</dt><dd>{item.jobTitle||"Not set"}</dd></div><div><dt>Priority</dt><dd>{item.priorityLevel||"P4"} · {item.priorityScore||0}</dd></div></dl><div className="contextActions"><button onClick={onOpenLead}>Full lead profile</button>{item.primaryCompanyId&&<button onClick={onOpenCompany}><Building2 size={14}/>Company profile</button>}</div></section>
    <section><span className="uiEyebrow">Why this angle</span><p>{plainSummary(item.p3Snapshot)||item.outreachInternalNote||"P3 guidance is not available yet."}</p><small>{plainSummary(item.b3Snapshot)||item.inofitOffer||"Company context is limited. Review before sending."}</small></section>
    <section className="handoffPanel"><span className="uiEyebrow">Meeting / Proposal Handoff</span><p>Record a commercial handoff and next action only. No artifact is generated.</p><button onClick={()=>onHandoff("meeting_opportunity")} disabled={busy}><Video size={15}/>Meeting Opportunity</button><button onClick={()=>onHandoff("proposal_opportunity")} disabled={busy}><Target size={15}/>Proposal Opportunity</button><button onClick={()=>onHandoff("presentation_needed")} disabled={busy}><Presentation size={15}/>Presentation Needed</button></section>
    <section><span className="uiEyebrow">Communication timeline</span><CommunicationTimeline events={events}/></section>
  </aside>;
}
function plainSummary(value?:string){return String(value||"").replace(/[#*_`>|]/g,"").replace(/\s+/g," ").trim().slice(0,260);}
