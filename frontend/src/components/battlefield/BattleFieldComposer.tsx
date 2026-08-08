import { ArrowUp, Plus, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Lang } from "../../types/lead";

export function BattleFieldComposer({ lang, onRecordReply }: { lang: Lang; onRecordReply: () => void }) {
  const fa = lang === "fa"; const [value, setValue] = useState(""); const input = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const focus = () => input.current?.focus();
    window.addEventListener("inolead:focus-battlefield-composer", focus);
    return () => window.removeEventListener("inolead:focus-battlefield-composer", focus);
  }, []);
  return <section className="bfComposer" aria-label={fa ? "Composer فضای BattleField" : "BattleField composer"}>
    <div className="bfComposerInput"><button disabled aria-label={fa ? "افزودن Context؛ هنوز فعال نیست" : "Add context; not active yet"}><Plus size={18} /></button><textarea ref={input} rows={1} value={value} onChange={(event) => setValue(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey) event.preventDefault(); }} placeholder={fa ? "از InoLead درباره این BattleField بپرسید…" : "Ask InoLead about this BattleField…"} /><button className="bfComposerSend" disabled aria-label={fa ? "AI Composer هنوز فعال نیست" : "AI Composer is not active yet"}><ArrowUp size={17} /></button></div>
    <footer><span><ShieldCheck size={13} />{fa ? "AI Composer در فاز بعد فعال می‌شود؛ تایپ هیچ درخواست شبکه‌ای ایجاد نمی‌کند." : "Explicit AI Composer is not active yet; typing sends no network request."}</span><button onClick={onRecordReply}>{fa ? "ثبت پاسخ ورودی" : "Record inbound reply"}</button></footer>
  </section>;
}
