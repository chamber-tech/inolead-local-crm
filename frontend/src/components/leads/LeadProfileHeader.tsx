import { Building2, CalendarPlus, FileDown, Linkedin, Mail, MapPin, MoreHorizontal, Send, Sparkles } from "lucide-react";
import type { Lead } from "../../types/lead";
import { PriorityChip, StatusChip } from "../ui";
import { initials } from "./lead-display";
import { normalizeExternalUrl } from "../../utils/externalLinks";

export function LeadProfileHeader({ lead, auditCount, onMessage, onImprove, onMeeting, onCompany, onExport }: {
  lead: Lead; auditCount: number; onMessage: () => void; onImprove: () => void; onMeeting: () => void; onCompany: () => void; onExport: () => void;
}) {
  return <>
    <section className="leadHero glassPanel">
      <div className="leadHeroIdentity"><div className="leadHeroAvatar">{initials(lead.name)}</div><div><span className="uiEyebrow">Lead intelligence cockpit</span><h1>{lead.name || "Unnamed lead"}</h1><p>{[lead.jobTitle, lead.accountName || lead.company].filter(Boolean).join(" · ") || "Role and company not available"}</p><div className="leadHeroMeta">{lead.location && <span><MapPin size={14} />{lead.location}</span>}{lead.linkedinUrl && <a href={normalizeExternalUrl(lead.linkedinUrl)} target="_blank" rel="noreferrer"><Linkedin size={14} />LinkedIn</a>}{lead.email && <a href={`mailto:${lead.email}`}><Mail size={14} />Email</a>}</div></div></div>
      <div className="leadHeroMetrics"><div><b>{lead.priorityScore || 0}</b><span>Score</span></div><PriorityChip level={lead.priorityLevel} /><StatusChip status={lead.status} /><span className="uiChip tone-neutral">{lead.contactCategory || "Unclassified"}</span>{auditCount > 0 && <span className="uiChip tone-warning">{auditCount} audit issue{auditCount === 1 ? "" : "s"}</span>}</div>
    </section>
    <div className="leadTopActions">
      <button className="primary" onClick={onMessage}><Send size={16} />Send message</button>
      <button onClick={onImprove}><Sparkles size={16} />Improve</button>
      <button onClick={onMeeting}><CalendarPlus size={16} />Meeting</button>
      <button onClick={onCompany} disabled={!lead.primaryCompanyId}><Building2 size={16} />Open company</button>
      <button onClick={onExport}><FileDown size={16} />Export</button>
      <button className="iconButton" aria-label="More lead actions"><MoreHorizontal size={17} /></button>
    </div>
  </>;
}
