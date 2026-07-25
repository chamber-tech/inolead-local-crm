import { Building2, CheckCircle2, Clock3, ExternalLink, Mail, MessageCircle, Presentation, Route, ShieldCheck, Target, UserRound, Video } from "lucide-react";
import type { CommunicationEvent, ConversationItem, HandoffKind } from "../../types/conversation";
import { normalizeExternalUrl } from "../../utils/externalLinks";
import { eventOccurredAt, formatLocalDateTime, timestampValue } from "../../utils/dateTime";

type ContextRailProps = {
  item:ConversationItem;events:CommunicationEvent[];relatedLeads:ConversationItem[];busy:boolean;
  onHandoff:(kind:HandoffKind)=>void;onOpenLead:()=>void;onOpenCompany:()=>void;onSelectRelated:(item:ConversationItem)=>void;
  onCreateOutreach:()=>void;onReviewDraft:()=>void;onCaptureReply:()=>void;onGenerateResponse:()=>void;onGenerateFollowUp:()=>void;
  onOpenMeetings:()=>void;onOpenProposals:()=>void;
};

export function ConversationContextRail(props:ContextRailProps) {
  const {item,events,relatedLeads,busy}=props;
  const ordered=[...events].sort((a,b)=>timeOf(b)-timeOf(a));
  const latest=ordered[0]||item.latestEvent||null;
  const activeDraft=ordered.find(event=>event.isCurrentDraft)||item.currentDraft||null;
  const sent=ordered.filter(isOutboundDelivery);const replies=ordered.filter(event=>event.type==="lead_reply"||event.direction==="inbound");
  const action=nextAction(props,Boolean(sent.length),Boolean(replies.length),activeDraft);
  const quality=activeDraft?.quality||item.currentDraft?.quality||null;
  const missing=missingContext(item);
  return <aside className="conversationContextRail">
    <section className="conversationIdentity"><span className="uiEyebrow">Lead + account</span><h2>{item.name}</h2><p>{item.jobTitle||"Role not set"} · {item.accountName||item.company||"Company not set"}</p><div className="contactLinks">{item.linkedinUrl&&<a href={normalizeExternalUrl(item.linkedinUrl)} target="_blank" rel="noreferrer"><ExternalLink size={13}/>LinkedIn</a>}{item.phone&&<a href={`https://wa.me/${item.phone.replace(/\D/g,"")}`} target="_blank" rel="noreferrer"><MessageCircle size={13}/>WhatsApp</a>}{item.email&&<a href={`mailto:${item.email}`}><Mail size={13}/>Email</a>}</div><div className="contextActions"><button onClick={props.onOpenLead}>Full lead profile</button>{item.primaryCompanyId&&<button onClick={props.onOpenCompany}><Building2 size={13}/>Company</button>}</div></section>

    <section className="conversationOpsCard"><header><span><Route size={14}/>Conversation lifecycle</span><b>{item.engagementLifecycle?.label||humanize(item.conversationState)}</b></header><dl><div><dt>Latest outbound</dt><dd>{item.engagementLifecycle?.latestOutboundAt?formatLocalDateTime(item.engagementLifecycle.latestOutboundAt):"Not delivered"}</dd></div><div><dt>Latest reply</dt><dd>{item.engagementLifecycle?.latestReplyAt?formatLocalDateTime(item.engagementLifecycle.latestReplyAt):"None"}</dd></div><div><dt>Active drafts</dt><dd>{ordered.filter(event=>event.isCurrentDraft).length}</dd></div><div><dt>Channel</dt><dd>{channelName(item.engagementLifecycle?.recommendedChannel||item.platform)}</dd></div></dl><p><b>Next:</b> {item.nextAction}</p></section>

    <section className="conversationProgressCard"><header><span><Target size={14}/>Channel progress</span></header><div className="channelProgress">{channelSteps(item,ordered).map(step=><div key={step.label} data-state={step.state}><i>{step.state==="done"?<CheckCircle2 size={11}/>:step.state==="active"?<Clock3 size={11}/>:<span/>}</i><b>{step.label}</b><small>{step.caption}</small></div>)}</div></section>

    <section className="conversationNextAction"><span className="uiEyebrow">Next best action</span><h3>{action.label}</h3><p>{action.reason}</p><button className="primary" onClick={action.run} disabled={busy}>{action.label}</button></section>

    <section className="conversationFollowupCard"><header><span><Clock3 size={14}/>Follow-up guidance</span><b data-state={item.engagementLifecycle?.followUpState}>{followUpStateLabel(item)}</b></header><p>{followupGuidance(item,sent,replies)}</p>{item.engagementLifecycle?.followUpDueAt&&<small>Due {formatDate(item.engagementLifecycle.followUpDueAt)} · {channelName(item.engagementLifecycle.recommendedChannel)}</small>}</section>

    <section className="relatedConversationLeads"><header><span><Building2 size={14}/>Related company leads</span><b>{relatedLeads.length}</b></header>{relatedLeads.length?<div>{relatedLeads.slice(0,4).map(lead=><button key={lead.id} onClick={()=>props.onSelectRelated(lead)}><i>{initials(lead.name)}</i><span><b>{lead.name}</b><small>{humanize(lead.lifecycleState||lead.conversationState)}</small></span></button>)}</div>:<p>No other conversation lead is linked to this company.</p>}</section>

    <section className="conversationTimelineSnapshot"><header><span><Clock3 size={14}/>Timeline snapshot</span></header>{ordered.length?<ol>{ordered.slice(0,5).map(event=><li key={event.id}><i/><span><b>{eventLabel(event)}</b><small>{formatLocalDateTime(eventOccurredAt(event))}</small></span></li>)}</ol>:<p>No conversation events recorded yet.</p>}</section>

    <section className="conversationReadinessCard"><header><span><ShieldCheck size={14}/>Readiness & quality</span><b data-status={quality?.status||"not_checked"}>{quality?.status?humanize(quality.status):"Not checked"}</b></header><p>{quality?quality.status==="blocked"?"The current draft is blocked and cannot be sent or finalized.":quality.status==="warning"?"Review warnings before approving this draft.":"The current draft passed its latest quality check.":activeDraft?"Run the deterministic quality check before approval.":"Create a draft before running message quality."}</p>{missing.length?<small>Missing: {missing.join(" · ")}</small>:<small>Core P3, B3, InoFit, and message context is available.</small>}</section>

    <section className="handoffPanel"><span className="uiEyebrow">Commercial handoff</span><p>Record a next action only. Nothing external is created.</p><button onClick={()=>props.onHandoff("meeting_opportunity")} disabled={busy}><Video size={14}/>Meeting</button><button onClick={()=>props.onHandoff("proposal_opportunity")} disabled={busy}><Target size={14}/>Proposal</button><button onClick={()=>props.onHandoff("presentation_needed")} disabled={busy}><Presentation size={14}/>Presentation</button></section>
  </aside>;
}

function nextAction(props:ContextRailProps,hasSent:boolean,hasReply:boolean,draft:CommunicationEvent|null){
  const state=props.item.lifecycleState||props.item.conversationState;
  if(state==="proposal_handoff")return{label:"Open proposal studio",reason:"A proposal or sales artifact handoff is ready for review.",run:props.onOpenProposals};
  if(state==="meeting_opportunity")return{label:"Open meetings",reason:"The conversation is ready for a meeting workflow.",run:props.onOpenMeetings};
  if(hasReply&&state==="needs_response")return{label:props.item.engagementLifecycle?.hasResponseDraft?"Review response draft":"Generate response",reason:"A captured lead reply needs a reviewed response draft.",run:props.item.engagementLifecycle?.hasResponseDraft?props.onReviewDraft:props.onGenerateResponse};
  if(props.item.conversationState==="needs_response"&&!hasReply)return{label:"Capture reply",reason:"The lead is flagged for response, but no inbound reply is stored in the timeline yet.",run:props.onCaptureReply};
  if(state==="follow_up_due")return{label:"Generate follow-up",reason:"Three days passed after the latest outbound and no later reply is recorded.",run:props.onGenerateFollowUp};
  if(draft)return{label:"Review current draft",reason:"A draft exists and should be edited and quality-checked before use.",run:props.onReviewDraft};
  if(!hasSent)return{label:"Create outreach",reason:"No confirmed first outreach exists for this lead.",run:props.onCreateOutreach};
  return{label:"Capture reply",reason:"Outreach is recorded; capture the next inbound response when it arrives.",run:props.onCaptureReply};
}
function channelSteps(item:ConversationItem,events:CommunicationEvent[]){
  const channelState=(channel:string)=>{const matching=events.filter(event=>normalizeChannel(event.channel)===channel);if(matching.some(event=>event.type==="lead_reply"))return{state:"done",caption:"Replied"};if(matching.some(isSent)||matching.some(event=>event.type==="message_copied"))return{state:"done",caption:"Sent / copied"};if(matching.some(event=>event.isCurrentDraft))return{state:"active",caption:"Draft ready"};return{state:"idle",caption:"Not started"};};
  const commercial=events.some(event=>/proposal|presentation|scope|deck/.test(event.type))?{state:"active",caption:"Proposal handoff"}:events.some(event=>/meeting/.test(event.type))?{state:"active",caption:"Meeting stage"}:{state:"idle",caption:"Not started"};
  return [{label:"LinkedIn",...channelState("linkedin")},{label:"Email",...channelState("email")},{label:"WhatsApp",...channelState("whatsapp")},{label:"Meeting / proposal",...commercial}];
}
function followupGuidance(item:ConversationItem,sent:CommunicationEvent[],replies:CommunicationEvent[]){const lifecycle=item.engagementLifecycle;if(lifecycle?.followUpState==="answered")return"A later reply cancels the no-reply follow-up cycle. Prepare a response instead.";if(!sent.length)return"Deliver the first reviewed outreach before a follow-up date can be calculated.";if(lifecycle?.followUpState==="due_today"||lifecycle?.followUpState==="overdue")return`Follow-up is due through ${channelName(lifecycle.recommendedChannel)}. Generation remains an explicit review-first action.`;if(replies.length)return"A reply is recorded; no automatic follow-up will be created.";return"The three-day response window is still open. Nothing will be generated or sent automatically.";}
function missingContext(item:ConversationItem){return [!(item.p3Snapshot||item.p3Card)&&"P3",!(item.b3Snapshot||item.b3Card)&&"B3",!item.inofitOffer&&"InoFit",!item.msg&&!item.currentDraft&&"message review"].filter(Boolean) as string[];}
function isSent(event:CommunicationEvent){return event.status==="sent"||event.type.endsWith("_sent");}
function isOutboundDelivery(event:CommunicationEvent){return isSent(event)||["message_copied","manual_delivery_recorded","gmail_sent"].includes(event.type);}
function eventLabel(event:CommunicationEvent){if(event.type==="message_copied")return`Copied for manual ${channelName(event.channel)} delivery`;if(event.type==="lead_reply")return"Lead reply captured";if(event.isCurrentDraft)return`${channelName(event.channel)} draft ready`;return humanize(event.type);}
function normalizeChannel(value?:string){const text=String(value||"").toLowerCase();return text.includes("mail")?"email":text.includes("whats")?"whatsapp":"linkedin";}
function channelName(value?:string){const channel=normalizeChannel(value);return channel==="email"?"Email":channel==="whatsapp"?"WhatsApp":"LinkedIn";}
function timeOf(event:CommunicationEvent){return timestampValue(eventOccurredAt(event));}
function formatDate(value:string){return formatLocalDateTime(value,"Date unavailable");}
function followUpStateLabel(item:ConversationItem){const lifecycle=item.engagementLifecycle;if(!lifecycle)return"Not scheduled";if(lifecycle.followUpState==="due_today")return"Due today";if(lifecycle.followUpState==="overdue")return`Overdue ${Math.max(1,lifecycle.overdueDays)}d`;if(lifecycle.followUpState==="upcoming")return"Upcoming";if(lifecycle.followUpState==="answered")return"Answered";return"Not scheduled";}
function humanize(value:string){return String(value||"Not set").replace(/_/g," ").replace(/\b\w/g,letter=>letter.toUpperCase());}
function initials(value:string){return value.split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase()||<UserRound size={12}/>;}
