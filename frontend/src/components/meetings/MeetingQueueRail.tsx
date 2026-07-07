import { CalendarCheck2, CalendarClock, CalendarPlus2, CheckCircle2, ClipboardCheck, FileText, Handshake, MessageSquareReply, NotebookPen, Presentation, ScrollText, Sparkles } from "lucide-react";
import type { MeetingQueueKey, MeetingWorkspaceItem } from "../../types/meeting";

const queueMeta:Record<MeetingQueueKey,{label:string;icon:any}>={
  replied_needs_meeting:{label:"Replied / Needs meeting",icon:MessageSquareReply},
  meeting_opportunity:{label:"Meeting opportunities",icon:Handshake},
  meeting_proposed:{label:"Proposed meetings",icon:CalendarPlus2},
  meeting_scheduled:{label:"Scheduled meetings",icon:CalendarClock},
  prep_needed:{label:"Prep needed",icon:NotebookPen},brief_ready:{label:"Brief ready",icon:ClipboardCheck},
  meeting_today:{label:"Today",icon:CalendarCheck2},summary_needed:{label:"Summary needed",icon:FileText},
  transcript_available:{label:"Transcript / notes",icon:ScrollText},post_meeting_follow_up:{label:"Post-meeting follow-up",icon:Sparkles},
  handoff:{label:"Proposal / presentation",icon:Presentation},completed:{label:"Completed / archived",icon:CheckCircle2}
};

export function MeetingQueueRail({items,queues,active,selectedKey,onQueue,onSelect}:{items:MeetingWorkspaceItem[];queues:Array<{key:MeetingQueueKey;count:number;reason:string}>;active:MeetingQueueKey;selectedKey?:string;onQueue:(key:MeetingQueueKey)=>void;onSelect:(item:MeetingWorkspaceItem)=>void}){
  const visible=items.filter(item=>item.operationalState===active);
  return <aside className="meetingQueueRail">
    <nav>{queues.map(queue=>{const meta=queueMeta[queue.key];const Icon=meta.icon;return <button key={queue.key} className={queue.key===active?"active":""} onClick={()=>onQueue(queue.key)} title={queue.reason}><Icon size={14}/><span>{meta.label}</span><b>{queue.count}</b></button>;})}</nav>
    <div className="meetingQueueItems">{visible.length?visible.map(item=><button key={item.key} className={item.key===selectedKey?"selected":""} onClick={()=>onSelect(item)}><span className="meetingInitial">{initials(item.leadName)}</span><span><b>{item.leadName}</b><small>{item.companyName||"Company not linked"}</small><em>{item.nextAction}</em></span></button>):<p>No items in this queue.</p>}</div>
  </aside>;
}
function initials(value:string){return value.split(/\s+/).slice(0,2).map(part=>part[0]).join("").toUpperCase()||"M";}
