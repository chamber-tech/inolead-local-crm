import { useState } from "react";

export function ReplyCaptureDrawer({ onSave, busy }: { onSave:(body:string,channel:string)=>void;busy:boolean }) {
  const [body,setBody]=useState("");const [channel,setChannel]=useState("linkedin");
  return <div className="replyCapture"><label>Reply channel<select value={channel} onChange={e=>setChannel(e.target.value)}><option value="linkedin">LinkedIn</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option><option value="phone">Phone</option><option value="manual">Other / manual</option></select></label><label>Lead reply<textarea rows={11} value={body} onChange={e=>setBody(e.target.value)} placeholder="Paste the received reply here"/></label><button className="primary" onClick={()=>onSave(body,channel)} disabled={busy||!body.trim()}>{busy?"Saving…":"Save reply to timeline"}</button></div>;
}
