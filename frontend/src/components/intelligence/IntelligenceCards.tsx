import type { ReactNode } from "react";
import { CalendarCheck, Check, FileText, Mail, Network, ShieldAlert } from "lucide-react";
import { AIChip, GlassPanel, SideDrawer, StatusChip } from "../ui";
import { Deck } from "./Deck";

export function InsightCard({ title, text, tag, icon }: { title: string; text: string; tag?: string; icon?: ReactNode }) {
  return <article className="insightCardPremium"><header><span>{icon || <Check size={15} />}</span>{tag && <AIChip>{tag}</AIChip>}</header><h3>{title}</h3><p>{text}</p></article>;
}

export function IntelligenceCarousel({ items, onOpen, label = "Intelligence carousel" }: {
  items: Array<{ id: string | number; title: string; text: string; tag?: string }>;
  onOpen?: (item: { id: string | number; title: string; text: string; tag?: string }) => void;
  label?: string;
}) {
  return <Deck items={items} onOpen={onOpen} label={label} renderItem={(item) => <InsightCard title={item.title} text={item.text} tag={item.tag} />} />;
}

export function SourceEvidenceDrawer({ open, onClose, sources }: { open: boolean; onClose: () => void; sources: Array<{ id: string | number; title: string; source?: string; confidence?: string; excerpt?: string }> }) {
  return <SideDrawer open={open} onClose={onClose} title="Source evidence" summary={`${sources.length} evidence items`}>
    <div className="evidenceList">{sources.map((source) => <GlassPanel key={source.id} importance="low"><header><FileText size={16} /><strong>{source.title}</strong><StatusChip status={source.confidence} /></header>{source.source && <small>{source.source}</small>}{source.excerpt && <p>{source.excerpt}</p>}</GlassPanel>)}</div>
  </SideDrawer>;
}

export function MessagePreviewCard({ channel, message, status, actions }: { channel: string; message?: string; status?: string; actions?: ReactNode }) {
  return <GlassPanel className="messagePreviewCard"><header><span><Mail size={16} /><strong>{channel}</strong></span><StatusChip status={status} /></header><p>{message || "No message prepared yet."}</p>{actions && <footer>{actions}</footer>}</GlassPanel>;
}

export function MeetingPrepCard({ title, startsAt, goal, questions = [], actions }: { title: string; startsAt?: string; goal?: string; questions?: string[]; actions?: ReactNode }) {
  return <GlassPanel importance="high" className="meetingPrepCard"><header><CalendarCheck size={18} /><div><h3>{title}</h3>{startsAt && <time>{startsAt}</time>}</div></header>{goal && <p>{goal}</p>}{questions.length > 0 && <ul>{questions.slice(0, 3).map((question) => <li key={question}>{question}</li>)}</ul>}{actions && <footer>{actions}</footer>}</GlassPanel>;
}

export function RelationshipMapWidget({ company, people, risk }: { company: string; people: Array<{ id: string | number; name: string; status?: string }>; risk?: string }) {
  return <GlassPanel className="relationshipMapWidget"><header><Network size={18} /><div><span className="uiEyebrow">Relationship map</span><h3>{company}</h3></div>{risk && <ShieldAlert size={17} />}</header><div className="relationshipNodes">{people.map((person) => <div key={person.id}><span>{person.name.slice(0, 2).toUpperCase()}</span><small>{person.name}</small><StatusChip status={person.status} /></div>)}</div></GlassPanel>;
}
