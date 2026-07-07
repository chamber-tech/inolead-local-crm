import { useState } from "react";
import { Sparkles } from "lucide-react";

export function FollowUpGeneratorPanel({ originalChannel, available, onGenerate, busy }: { originalChannel:string;available:{email:boolean;whatsapp:boolean;linkedin:boolean};onGenerate:(channel:string)=>void;busy:boolean }) {
  const alternate=originalChannel==="linkedin"&&available.email?"email":originalChannel!=="whatsapp"&&available.whatsapp?"whatsapp":originalChannel||"linkedin";const [channel,setChannel]=useState(alternate);
  return <div className="generationPanel"><p>Use an alternate channel when it is genuinely available. Otherwise keep the original channel.</p><label>Follow-up channel<select value={channel} onChange={e=>setChannel(e.target.value)}>{available.linkedin&&<option value="linkedin">LinkedIn</option>}{available.email&&<option value="email">Email</option>}{available.whatsapp&&<option value="whatsapp">WhatsApp</option>}</select></label><button className="primary" onClick={()=>onGenerate(channel)} disabled={busy}><Sparkles size={15}/>{busy?"Generating...":"Generate follow-up draft"}</button></div>;
}
