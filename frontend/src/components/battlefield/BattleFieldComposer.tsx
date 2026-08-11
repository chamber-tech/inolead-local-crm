import { ArrowUp, FileText, FolderOpen, Plus, ShieldCheck, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../../types/lead";
import type { IntakeSource } from "../../types/newBattlefield";

export function BattleFieldComposer({ lang, onRecordReply, onNewBattlefield }: { lang: Lang; onRecordReply: () => void; onNewBattlefield: (source:IntakeSource) => void }) {
  const fa = lang === "fa"; const [value, setValue] = useState(""); const [launcher,setLauncher]=useState(false); const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const focus = () => input.current?.focus();
    window.addEventListener("inolead:focus-battlefield-composer", focus);
    return () => window.removeEventListener("inolead:focus-battlefield-composer", focus);
  }, []);
  return <section className="bfComposer" aria-label={fa ? "Composer فضای BattleField" : "BattleField composer"}>
    <div className="bfComposerInput"><div className="bfComposerLauncher"><button aria-expanded={launcher} aria-label={fa ? "بازکردن ورودی BattleField" : "Open BattleField intake"} onClick={()=>setLauncher(value=>!value)}><Plus size={18} /></button>{launcher&&<div role="menu">{[["blank",Plus,"New BattleField"],["single_pdf",FileText,"One PDF"],["multiple_pdfs",FileText,"Multiple PDFs"],["existing_lead",UserRound,"Existing Lead"],["manual_person",UserRound,"Manual Person"],["drafts",FolderOpen,"Intake drafts"]].map(([source,Icon,label]:any)=><button role="menuitem" key={source} onClick={()=>{setLauncher(false);onNewBattlefield(source)}}><Icon size={15}/>{label}</button>)}</div>}</div><textarea ref={input} rows={1} value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) event.preventDefault(); }} placeholder={fa ? "از InoLead درباره این BattleField بپرسید…" : "Ask InoLead about this BattleField…"} /><button className="bfComposerSend" disabled aria-label={fa ? "AI Composer هنوز فعال نیست" : "AI Composer is not active yet"}><ArrowUp size={17} /></button></div>
    <footer><span><ShieldCheck size={13} />{fa ? "AI Composer در فاز بعد فعال می‌شود؛ تایپ هیچ درخواست شبکه‌ای ایجاد نمی‌کند." : "Explicit AI Composer is not active yet; typing sends no network request."}</span><button onClick={onRecordReply}>{fa ? "ثبت پاسخ ورودی" : "Record inbound reply"}</button></footer>
  </section>;
}
