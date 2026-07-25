import { useMemo, useState } from "react";
import { CalendarDays, Search, X } from "lucide-react";
import type { ConversationItem } from "../../types/conversation";
import { formatLocalDateTime } from "../../utils/dateTime";

export type ConversationQueueGroup = "all_active" | "needs_first_message" | "draft_not_sent" | "sent_waiting_reply" |
  "follow_up_due" | "reply_received" | "needs_response" | "meeting_opportunity" | "proposal_handoff" | "blocked";
type ConversationRefinement = "all" | "quality_warning" | "has_email" | "has_linkedin" | "missing_contact";

export const queueDefinitions: Array<{key:ConversationQueueGroup;label:string}> = [
  {key:"all_active",label:"All active"},
  {key:"needs_first_message",label:"Needs first message"},
  {key:"draft_not_sent",label:"Draft not sent"},
  {key:"sent_waiting_reply",label:"Sent, waiting reply"},
  {key:"follow_up_due",label:"Follow-up due"},
  {key:"reply_received",label:"Reply received"},
  {key:"needs_response",label:"Needs response"},
  {key:"meeting_opportunity",label:"Meeting opportunity"},
  {key:"proposal_handoff",label:"Proposal / handoff"},
  {key:"blocked",label:"Blocked / missing data"}
];

const refinements: Array<{key:ConversationRefinement;label:string}> = [
  {key:"all",label:"Any"},{key:"quality_warning",label:"Quality"},{key:"has_email",label:"Email"},
  {key:"has_linkedin",label:"LinkedIn"},{key:"missing_contact",label:"Missing contact"}
];

export function conversationGroupFor(itemOrState: ConversationItem | string): ConversationQueueGroup {
  const state = typeof itemOrState === "string" ? itemOrState : itemOrState.lifecycleState;
  return queueDefinitions.some(group => group.key === state) ? state as ConversationQueueGroup : "all_active";
}

export function conversationInGroup(item: ConversationItem, group: ConversationQueueGroup) {
  const lifecycle = item.engagementLifecycle;
  if (group === "all_active") return true;
  if (group === "reply_received") return Boolean(lifecycle?.hasReplyAfterOutbound);
  if (group === "meeting_opportunity") return Boolean(lifecycle?.hasMeetingOpportunity);
  if (group === "proposal_handoff") return Boolean(lifecycle?.hasProposalHandoff);
  if (group === "blocked") return Boolean(lifecycle?.blockers?.length);
  if (group === "follow_up_due") return lifecycle?.followUpState === "due_today" || lifecycle?.followUpState === "overdue";
  return lifecycle?.state === group;
}

export function ConversationQueueRail({ items, active, selectedId, onQueue, onSelect, onOpenCalendar }: {
  items: ConversationItem[]; active: ConversationQueueGroup; selectedId?: number;
  onQueue: (value:ConversationQueueGroup)=>void; onSelect:(item:ConversationItem)=>void; onOpenCalendar:()=>void;
}) {
  const [search,setSearch]=useState("");
  const [refinement,setRefinement]=useState<ConversationRefinement>("all");
  const visible=useMemo(()=>{
    const query=search.trim().toLowerCase();
    const filtered=items.filter(item=>conversationInGroup(item,active)&&matchesRefinement(item,refinement)&&matchesSearch(item,query));
    const selected=items.find(item=>item.id===selectedId);
    if(selected&&!conversationInGroup(selected,active)&&matchesRefinement(selected,refinement)&&matchesSearch(selected,query))return [selected,...filtered];
    return filtered;
  },[items,active,selectedId,search,refinement]);
  const selectedMoved=Boolean(visible[0]?.id===selectedId&&!conversationInGroup(visible[0],active));
  return <aside className="conversationQueueRail">
    <div className="lifecycleFilterBar">
      <label><span>Lifecycle</span><select aria-label="Conversation lifecycle filter" data-conversation-lifecycle-filter value={active} onChange={event=>onQueue(event.target.value as ConversationQueueGroup)}>{queueDefinitions.map(option=><option key={option.key} value={option.key}>{option.label} · {items.filter(item=>conversationInGroup(item,option.key)).length}</option>)}</select></label>
      <button className="followUpCalendarButton" onClick={onOpenCalendar} aria-label="Follow-up calendar" title="Follow-up calendar"><CalendarDays size={13}/><span>Calendar</span></button>
    </div>
    <div className="conversationQueueTools">
      <label><Search size={13}/><input aria-label="Search conversation leads" value={search} onChange={event=>setSearch(event.target.value)} placeholder="Search lead or company"/>{search&&<button aria-label="Clear conversation search" onClick={()=>setSearch("")}><X size={12}/></button>}</label>
      <div className="conversationTagFilters" aria-label="Conversation refinements">{refinements.map(option=><button key={option.key} data-conversation-filter={option.key} aria-pressed={refinement===option.key} className={refinement===option.key?"active":""} onClick={()=>setRefinement(option.key)}>{option.label}</button>)}</div>
      {(search||refinement!=="all")&&<button className="clearConversationFilters" onClick={()=>{setSearch("");setRefinement("all");}}>Clear</button>}
    </div>
    <div className="conversationLeadList">{visible.length?visible.map((item,index)=>{
      const lifecycle=item.engagementLifecycle;
      const moved=selectedMoved&&index===0;
      return <button key={item.id} data-conversation-lead-id={item.id} className={`${selectedId===item.id?"selected":""} ${moved?"selectedMoved":""}`} onClick={()=>onSelect(item)}>
        <span className="leadInitial">{initials(item.name)}</span>
        <span className="conversationQueueCopy">
          <span className="conversationQueueName"><b>{item.name}</b>{moved&&<i>Pinned · {lifecycle?.label||"moved"}</i>}</span>
          <small>{item.accountName||item.company||"No company"}</small>
          <span className="conversationLifecycleLine"><i className="primary">{lifecycle?.label||"Review conversation"}</i><i>{channelName(lifecycle?.recommendedChannel||item.platform)}</i></span>
          <span className="conversationLastEvent">{timingLine(item)}</span>
          <em>{item.nextAction}</em>
        </span>
      </button>;
    }):<p className="compactEmpty">No conversations match this lifecycle and refinement.</p>}</div>
  </aside>;
}

function matchesSearch(item:ConversationItem,query:string){return !query||[item.name,item.accountName,item.company].some(value=>String(value||"").toLowerCase().includes(query));}
function matchesRefinement(item:ConversationItem,refinement:ConversationRefinement){
  if(refinement==="all")return true;
  if(refinement==="quality_warning")return Boolean(item.qualityIssues?.length)||["warning","blocked"].includes(String(item.currentDraft?.quality?.status||""));
  if(refinement==="has_email")return Boolean(item.email);
  if(refinement==="has_linkedin")return Boolean(item.linkedinUrl)||String(item.platform||"").toLowerCase().includes("linkedin");
  return !item.email&&!item.linkedinUrl&&!item.phone;
}
function timingLine(item:ConversationItem){
  const lifecycle=item.engagementLifecycle;
  if(lifecycle?.followUpDueAt&&lifecycle.followUpState!=="answered")return `${followUpLabel(lifecycle.followUpState,lifecycle.overdueDays)} · ${formatLocalDateTime(lifecycle.followUpDueAt)}`;
  if(lifecycle?.latestReplyAt)return `Reply · ${formatLocalDateTime(lifecycle.latestReplyAt)}`;
  if(lifecycle?.latestOutboundAt)return `Outbound · ${formatLocalDateTime(lifecycle.latestOutboundAt)}`;
  return item.currentDraft?"Reviewable draft · not delivered":"No outbound event yet";
}
function followUpLabel(state:string,days:number){return state==="due_today"?"Due today":state==="overdue"?`Overdue ${Math.max(1,days)}d`:"Follow-up upcoming";}
function channelName(value?:string){const text=String(value||"").toLowerCase();return text.includes("mail")?"Email":text.includes("whats")?"WhatsApp":text.includes("linked")?"LinkedIn":"Manual";}
function initials(value:string){return value.split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase()||"?";}
