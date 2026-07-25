import { Archive, CalendarClock, CalendarPlus2, ClipboardCheck, Handshake, Sparkles } from "lucide-react";
import type { MeetingQueueKey, MeetingWorkspaceItem } from "../../types/meeting";

export type MeetingQueueGroup = "needs_meeting" | "proposed" | "scheduled" | "prep" | "post_meeting" | "done";

export const meetingQueueDefinitions: Array<{key:MeetingQueueGroup;label:string;icon:any;states:MeetingQueueKey[]}> = [
  {key:"needs_meeting",label:"Needs meeting",icon:Handshake,states:["replied_needs_meeting","meeting_opportunity"]},
  {key:"proposed",label:"Proposed",icon:CalendarPlus2,states:["meeting_proposed"]},
  {key:"scheduled",label:"Scheduled",icon:CalendarClock,states:["meeting_scheduled","meeting_today"]},
  {key:"prep",label:"Prep",icon:ClipboardCheck,states:["prep_needed","brief_ready"]},
  {key:"post_meeting",label:"Post-meeting",icon:Sparkles,states:["summary_needed","transcript_available","post_meeting_follow_up","handoff"]},
  {key:"done",label:"Done",icon:Archive,states:["completed"]}
];

export function meetingGroupFor(state:MeetingQueueKey):MeetingQueueGroup {
  return meetingQueueDefinitions.find(group=>group.states.includes(state))?.key||"needs_meeting";
}

export function meetingInGroup(item:MeetingWorkspaceItem,group:MeetingQueueGroup) {
  return meetingQueueDefinitions.find(definition=>definition.key===group)?.states.includes(item.operationalState)||false;
}

export function MeetingQueueRail({items,active,selectedKey,onQueue,onSelect}:{items:MeetingWorkspaceItem[];active:MeetingQueueGroup;selectedKey?:string;onQueue:(key:MeetingQueueGroup)=>void;onSelect:(item:MeetingWorkspaceItem)=>void}){
  const visible=items.filter(item=>meetingInGroup(item,active));
  return <aside className="meetingQueueRail">
    <nav>{meetingQueueDefinitions.map(({key,label,icon:Icon})=>{const count=items.filter(item=>meetingInGroup(item,key)).length;return <button key={key} className={key===active?"active":""} onClick={()=>onQueue(key)}><Icon size={14}/><span>{label}</span><b>{count}</b></button>;})}</nav>
    <div className="meetingQueueItems">{visible.length?visible.map(item=><button key={item.key} className={item.key===selectedKey?"selected":""} onClick={()=>onSelect(item)}><span className="meetingInitial">{initials(item.leadName)}</span><span><b>{item.leadName}</b><small>{item.companyName||"Company not linked"}</small><span className="meetingItemTags">{meetingTags(item).map(tag=><i key={tag}>{tag}</i>)}</span><em>{item.nextAction}</em></span></button>):<p>No items in this queue.</p>}</div>
  </aside>;
}
function meetingTags(item:MeetingWorkspaceItem){const tags=[label(item.operationalState),item.briefId?(item.briefReviewed?"Brief reviewed":"Brief ready"):"Brief missing",item.transcriptCount?"Notes available":"",item.savedSummaryCount?"Summary saved":""];return [...new Set(tags.filter(Boolean))].slice(0,3);}
function label(value:string){return value.replace(/_/g," ").replace(/\b\w/g,letter=>letter.toUpperCase());}
function initials(value:string){return value.split(/\s+/).slice(0,2).map(part=>part[0]).join("").toUpperCase()||"M";}
