import { Building2, ExternalLink, Mail, MessageCircle, Presentation, Target, Video } from "lucide-react";
import type { CommunicationEvent, ConversationItem, HandoffKind } from "../../types/conversation";
import { intelligenceSections, short } from "../leads/lead-display";
import { CommunicationTimeline } from "./CommunicationTimeline";

export function ConversationContextRail({ item, events, busy, onHandoff, onOpenLead, onOpenCompany }: { item:ConversationItem;events:CommunicationEvent[];busy:boolean;onHandoff:(kind:HandoffKind)=>void;onOpenLead:()=>void;onOpenCompany:()=>void }) {
  const context = conversationContextSections(item);
  return <aside className="conversationContextRail">
    <section><span className="uiEyebrow">Lead + account context</span><h2>{item.name}</h2><div className="contactLinks">{item.linkedinUrl&&<a href={item.linkedinUrl} target="_blank" rel="noreferrer"><ExternalLink size={14}/>LinkedIn</a>}{item.phone&&<a href={`https://wa.me/${item.phone.replace(/\D/g,"")}`} target="_blank" rel="noreferrer"><MessageCircle size={14}/>WhatsApp</a>}{item.email&&<a href={`mailto:${item.email}`}><Mail size={14}/>Email</a>}</div><dl><div><dt>Company</dt><dd>{item.accountName||item.company||"Not set"}</dd></div><div><dt>Role</dt><dd>{item.jobTitle||"Not set"}</dd></div><div><dt>Priority</dt><dd>{item.priorityLevel||"P4"} · {item.priorityScore||0}</dd></div></dl><div className="contextActions"><button onClick={onOpenLead}>Full lead profile</button>{item.primaryCompanyId&&<button onClick={onOpenCompany}><Building2 size={14}/>Company profile</button>}</div></section>
    <section><span className="uiEyebrow">Lead + Account Context</span><div className="conversationContextGrid">{context.map((section)=><article key={section.key}><b>{section.title}</b><p>{section.body}</p></article>)}</div></section>
    <section className="handoffPanel"><span className="uiEyebrow">Meeting / Proposal Handoff</span><p>Record a commercial handoff and next action only. No artifact is generated.</p><button onClick={()=>onHandoff("meeting_opportunity")} disabled={busy}><Video size={15}/>Meeting Opportunity</button><button onClick={()=>onHandoff("proposal_opportunity")} disabled={busy}><Target size={15}/>Proposal Opportunity</button><button onClick={()=>onHandoff("presentation_needed")} disabled={busy}><Presentation size={15}/>Presentation Needed</button></section>
    <section><span className="uiEyebrow">Communication timeline</span><CommunicationTimeline events={events}/></section>
  </aside>;
}

function conversationContextSections(item: ConversationItem) {
  const missing = [
    !(item.p3Snapshot || item.p3Card) && "P3",
    !(item.b3Snapshot || item.b3Card) && "Company B3",
    !item.inofitOffer && "Lead Entry InoFit",
    !item.msg && "outreach draft"
  ].filter(Boolean).join(", ") || "No major intelligence gaps visible.";
  return intelligenceSections({
    currentStage: item.lifecycleState || item.conversationState || "Review required",
    whyThisLeadMatters: item.priorityAction || item.outreachInternalNote || short(item.p3Snapshot || item.p3Card, 280, "P3 guidance is not available yet."),
    accountContext: short(item.b3Snapshot || item.b3Card, 280, "Company context is limited. Review before sending."),
    bestMessageAngle: item.inofitOffer || item.priorityAction || "Use verified role/company context and keep the message specific.",
    risksInMessage: item.evidenceLimitations || "Avoid unsupported familiarity, invented company facts, or overly broad CRM/AI claims.",
    recommendedTone: short(item.p3Snapshot || item.p3Card, 180, "Calm, specific, executive, and optional."),
    missingIntelligence: missing,
    nextBestAction: item.nextAction || "Create or review a message draft explicitly."
  }, "conversationContext");
}
