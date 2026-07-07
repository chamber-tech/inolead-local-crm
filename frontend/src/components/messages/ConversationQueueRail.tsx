import { CheckCircle2, Clock3, FilePenLine, MailQuestion, MessageCircleReply, MessageSquareWarning, Send, Sparkles, Target, TimerReset } from "lucide-react";
import type { ConversationItem, ConversationState } from "../../types/conversation";

export const queueDefinitions: Array<{key:ConversationState;label:string;icon:any}> = [
  {key:"needs_message",label:"Needs Message",icon:MailQuestion},{key:"draft_available",label:"Draft Available",icon:FilePenLine},
  {key:"needs_improvement",label:"Needs Improvement",icon:MessageSquareWarning},{key:"ready_to_send",label:"Ready to Send",icon:Send},
  {key:"awaiting_reply",label:"Awaiting Reply",icon:Clock3},{key:"reply_received",label:"Reply Received",icon:MessageCircleReply},
  {key:"needs_response",label:"Needs Response",icon:Sparkles},{key:"follow_up_needed",label:"Follow-up Needed",icon:TimerReset},
  {key:"follow_up_drafted",label:"Follow-up Drafted",icon:CheckCircle2},{key:"meeting_opportunity",label:"Commercial Handoff",icon:Target}
];

export function ConversationQueueRail({ items, active, selectedId, onQueue, onSelect }: { items: ConversationItem[]; active: ConversationState; selectedId?: number; onQueue: (value:ConversationState)=>void; onSelect:(item:ConversationItem)=>void }) {
  const visible=items.filter(item=>item.conversationState===active);
  return <aside className="conversationQueueRail">
    <div className="queueTabs">{queueDefinitions.map(({key,label,icon:Icon})=><button key={key} className={active===key?"active":""} onClick={()=>onQueue(key)}><Icon size={15}/><span>{label}</span><b>{items.filter(item=>item.conversationState===key).length}</b></button>)}</div>
    <div className="conversationLeadList">{visible.length?visible.map(item=><button key={item.id} className={selectedId===item.id?"selected":""} onClick={()=>onSelect(item)}><span className="leadInitial">{item.name.slice(0,2).toUpperCase()}</span><span><b>{item.name}</b><small>{item.jobTitle||"Role not set"} · {item.accountName||item.company||"No company"}</small><em>{item.nextAction}</em></span></button>):<p className="compactEmpty">No conversations in this queue.</p>}</div>
  </aside>;
}
