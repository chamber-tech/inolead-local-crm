import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, MessageSquareText } from "lucide-react";
import type { ConversationItem } from "../../types/conversation";
import { formatLocalDateTime, localDateKey, parseLocalTimestamp } from "../../utils/dateTime";

export function FollowUpCalendar({items,onOpen}:{items:ConversationItem[];onOpen:(item:ConversationItem)=>void}) {
  const today=new Date();
  const [month,setMonth]=useState(()=>new Date(today.getFullYear(),today.getMonth(),1));
  const [selectedDay,setSelectedDay]=useState(()=>localDateKey(today));
  const dueItems=useMemo(()=>items.filter(item=>Boolean(item.engagementLifecycle?.followUpDueAt)&&item.engagementLifecycle?.followUpState!=="answered"),[items]);
  const byDay=useMemo(()=>{const result=new Map<string,ConversationItem[]>();for(const item of dueItems){const key=localDateKey(item.engagementLifecycle?.followUpDueAt);if(key)result.set(key,[...(result.get(key)||[]),item]);}return result;},[dueItems]);
  const cells=monthCells(month);
  const selectedItems=byDay.get(selectedDay)||[];
  const move=(delta:number)=>{const next=new Date(month.getFullYear(),month.getMonth()+delta,1);setMonth(next);setSelectedDay(localDateKey(next));};
  return <div className="followUpCalendar" data-followup-calendar>
    <header><button aria-label="Previous month" onClick={()=>move(-1)}><ChevronLeft size={15}/></button><div><span className="uiEyebrow">Internal CRM calendar</span><h3>{new Intl.DateTimeFormat(undefined,{month:"long",year:"numeric"}).format(month)}</h3></div><button aria-label="Next month" onClick={()=>move(1)}><ChevronRight size={15}/></button></header>
    <div className="calendarWeekdays">{weekdayLabels().map(day=><span key={day}>{day}</span>)}</div>
    <div className="calendarMonthGrid">{cells.map(cell=>{const key=localDateKey(cell);const count=byDay.get(key)?.length||0;const outside=cell.getMonth()!==month.getMonth();return <button key={key} data-calendar-day={key} data-today={key===localDateKey(today)} className={`${outside?"outside":""} ${selectedDay===key?"selected":""}`} onClick={()=>setSelectedDay(key)}><span>{cell.getDate()}</span>{count>0&&<b>{count}</b>}</button>;})}</div>
    <section className="calendarDayAgenda"><header><div><span className="uiEyebrow">Follow-ups on</span><h4>{formatDay(selectedDay)}</h4></div><b>{selectedItems.length}</b></header>{selectedItems.length?<div>{selectedItems.map(item=><article key={item.id}><span className="calendarLeadInitial">{initials(item.name)}</span><div><b>{item.name}</b><small>{item.accountName||item.company||"No company"} · {channelName(item.engagementLifecycle?.recommendedChannel)}</small><em data-state={item.engagementLifecycle?.followUpState}>{statusLabel(item)}</em><p>{item.nextAction}</p></div><button onClick={()=>onOpen(item)}><MessageSquareText size={12}/>Open</button></article>)}</div>:<p className="compactEmpty">No follow-ups are due on this local calendar day.</p>}</section>
    <footer>Dates use your browser timezone. This calendar never sends messages or creates Google events.</footer>
  </div>;
}

function monthCells(month:Date){const first=new Date(month.getFullYear(),month.getMonth(),1);const start=new Date(first);start.setDate(first.getDate()-first.getDay());return Array.from({length:42},(_,index)=>{const value=new Date(start);value.setDate(start.getDate()+index);return value;});}
function weekdayLabels(){const base=new Date(2026,0,4);return Array.from({length:7},(_,index)=>new Intl.DateTimeFormat(undefined,{weekday:"short"}).format(new Date(base.getFullYear(),base.getMonth(),base.getDate()+index)));}
function formatDay(key:string){const date=parseLocalTimestamp(key);return date?new Intl.DateTimeFormat(undefined,{weekday:"short",month:"short",day:"numeric",year:"numeric"}).format(date):"Selected day";}
function statusLabel(item:ConversationItem){const lifecycle=item.engagementLifecycle;if(lifecycle?.followUpState==="due_today")return"Due today";if(lifecycle?.followUpState==="overdue")return`Overdue · ${Math.max(1,lifecycle.overdueDays)}d`;return lifecycle?.followUpDueAt?`Upcoming · ${formatLocalDateTime(lifecycle.followUpDueAt)}`:"Upcoming";}
function channelName(value?:string){return value==="email"?"Email":value==="whatsapp"?"WhatsApp":value==="linkedin"?"LinkedIn":"Manual";}
function initials(value:string){return value.split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join("").toUpperCase()||"?";}
