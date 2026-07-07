import { useState } from "react";
import { Sparkles } from "lucide-react";

export function SuggestedResponsePanel({ defaultChannel, onGenerate, busy }: { defaultChannel:string;onGenerate:(channel:string,instruction:string)=>void;busy:boolean }) {
  const [channel,setChannel]=useState(defaultChannel||"linkedin");const [instruction,setInstruction]=useState("");
  return <div className="generationPanel"><p>This uses the captured reply, P3, company B3, InoFit, and outreach history. It creates a review draft only.</p><label>Channel<select value={channel} onChange={e=>setChannel(e.target.value)}><option value="linkedin">LinkedIn</option><option value="email">Email</option><option value="whatsapp">WhatsApp</option></select></label><label>Optional direction<textarea rows={4} value={instruction} onChange={e=>setInstruction(e.target.value)} placeholder="For example: answer the question and suggest two meeting times"/></label><button className="primary" onClick={()=>onGenerate(channel,instruction)} disabled={busy}><Sparkles size={15}/>{busy?"Generating...":"Generate suggested response"}</button></div>;
}
