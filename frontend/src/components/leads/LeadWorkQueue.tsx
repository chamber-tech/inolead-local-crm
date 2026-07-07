import { useState } from "react";
import { ChevronDown } from "lucide-react";
import type { OperationalLead, QueueKey } from "./lead-operations";
import { queueMeta, queueOrder } from "./lead-operations";
import { LeadOperationalCard, type LeadActionHandlers } from "./LeadOperationalCard";

export function LeadQueueSection({queue,leads,actions,selected,onSelect}:{queue:QueueKey;leads:OperationalLead[];actions:LeadActionHandlers;selected:Set<number>;onSelect:(id:number,checked:boolean)=>void}){const [open,setOpen]=useState(queue!=="archive");if(!leads.length)return null;return <section className={`leadQueueSection queue-${queue}`}><button className="queueSectionHead" onClick={()=>setOpen(!open)} aria-expanded={open}><span><ChevronDown size={16}/><b>{queueMeta[queue].title}</b><small>{queueMeta[queue].description}</small></span><strong>{leads.length}</strong></button>{open&&<div className="queueLeadRows">{leads.map(lead=><LeadOperationalCard key={lead.id} lead={lead} actions={actions} selected={selected.has(Number(lead.id))} onSelect={checked=>onSelect(Number(lead.id),checked)} compact/>)}</div>}</section>}

export function LeadWorkQueue({leads,actions,selected,onSelect}:{leads:OperationalLead[];actions:LeadActionHandlers;selected:Set<number>;onSelect:(id:number,checked:boolean)=>void}){return <div className="leadWorkQueue">{queueOrder.map(queue=><LeadQueueSection key={queue} queue={queue} leads={leads.filter(lead=>lead.queue===queue)} actions={actions} selected={selected} onSelect={onSelect}/>)}</div>}
