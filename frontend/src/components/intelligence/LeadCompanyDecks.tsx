import { Building2, UserRound } from "lucide-react";
import { PriorityChip, StatusChip } from "../ui";
import { Deck } from "./Deck";
import type { CompanyDeckItem, LeadDeckItem } from "./types";

export function LeadDeckCard({ lead }: { lead: LeadDeckItem }) {
  return <article className="entityDeckCard"><div className="entityAvatar"><UserRound size={19} /></div><div className="entityDeckCopy"><h3>{lead.name}</h3><p>{[lead.role, lead.company].filter(Boolean).join(" · ")}</p><div><PriorityChip level={lead.priority} /><StatusChip status={lead.status} />{typeof lead.score === "number" && <span className="scoreText">{lead.score}/100</span>}</div>{lead.nextAction && <small>{lead.nextAction}</small>}</div></article>;
}

export function LeadDeck({ leads, onOpen }: { leads: LeadDeckItem[]; onOpen?: (lead: LeadDeckItem) => void }) {
  return <Deck items={leads} onOpen={onOpen} label="Lead deck" renderItem={(lead) => <LeadDeckCard lead={lead} />} />;
}

export function CompanyCard({ company }: { company: CompanyDeckItem }) {
  return <article className="entityDeckCard"><div className="entityAvatar"><Building2 size={19} /></div><div className="entityDeckCopy"><h3>{company.name}</h3><p>{company.industry || "Company account"}</p><div><span className="uiChip tone-neutral">{company.knownLeads || 0} known leads</span>{company.risk && <StatusChip status={company.risk} />}</div>{company.nextAction && <small>{company.nextAction}</small>}</div></article>;
}

export function CompanyDeck({ companies, onOpen }: { companies: CompanyDeckItem[]; onOpen?: (company: CompanyDeckItem) => void }) {
  return <Deck items={companies} onOpen={onOpen} label="Company deck" renderItem={(company) => <CompanyCard company={company} />} />;
}
