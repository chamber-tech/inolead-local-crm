import { useEffect, useState } from "react";
import type { CommunicationEvent } from "../../types/conversation";

export function MessageReviewDrawer({ event, fallback, onSave, onReplace, onGenerate, busy }: { event?:CommunicationEvent|null;fallback:string;onSave:(body:string,subject:string)=>void;onReplace:(body:string,subject:string)=>void;onGenerate?:()=>void;busy:boolean }) {
  const [body,setBody]=useState(event?.body||fallback);const [subject,setSubject]=useState(event?.subject||"");
  useEffect(()=>{setBody(event?.body||fallback);setSubject(event?.subject||"");},[event,fallback]);
  return <div className="messageEditor">{!body&&onGenerate&&<div className="explicitGeneration"><b>No draft exists</b><span>Generate from P3, company B3, InoFit, and the current lead context.</span><button className="primary" onClick={onGenerate} disabled={busy}>{busy?"Generating...":"Generate AI draft"}</button></div>}<label>Subject <input value={subject} onChange={e=>setSubject(e.target.value)} placeholder="Optional for email"/></label><label>Message <textarea value={body} onChange={e=>setBody(e.target.value)} rows={14}/></label><p>Saving keeps this as the reviewed current draft. Replace creates a new version and preserves the previous one.</p><div className="drawerButtonRow"><button onClick={()=>onSave(body,subject)} disabled={busy||!body.trim()}>Save reviewed draft</button>{event&&<button className="primary" onClick={()=>onReplace(body,subject)} disabled={busy||!body.trim()}>Replace with new version</button>}</div></div>;
}
