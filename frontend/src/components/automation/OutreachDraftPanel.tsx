import { ArrowUpRight, Mail, MessageCircle, MessageSquareText } from "lucide-react";
import type { OutreachResult } from "../../types/automation";
import { excerpt, hasValue, reportText } from "./AutomationResultPreview";

export function OutreachDraftPanel({ outreach, onDetails }: { outreach: OutreachResult; onDetails: () => void }) {
  const primary = outreach.linkedin || outreach.email || outreach.whatsapp;
  const channels = [
    { key: "LinkedIn", icon: MessageSquareText, value: outreach.linkedin },
    { key: "Email", icon: Mail, value: outreach.email },
    { key: "WhatsApp", icon: MessageCircle, value: outreach.whatsapp }
  ].filter((item) => hasValue(item.value));
  return <article className="automationOutreachPanel">
    <header><div><span className="uiEyebrow">Draft outreach</span><h2>{outreach.primaryChannel || channels[0]?.key || "Message"}</h2></div><span className="outreachSalutation">{outreach.salutationChoice || "Personalized opening"}</span></header>
    <blockquote>{excerpt(primary, 520) || "No message was generated."}</blockquote>
    <div className="outreachChannelRow">{channels.map(({ key, icon: Icon }) => <span key={key}><Icon size={14} /> {key}</span>)}</div>
    <button className="textAction" onClick={onDetails}>Review and copy full draft <ArrowUpRight size={15} /></button>
    <span className="srOnly">{reportText(primary)}</span>
  </article>;
}
