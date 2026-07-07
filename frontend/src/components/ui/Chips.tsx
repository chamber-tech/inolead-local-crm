import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";

type ChipTone = "neutral" | "active" | "urgent" | "ai" | "success" | "warning";

function Chip({ children, tone = "neutral", className = "" }: { children: ReactNode; tone?: ChipTone; className?: string }) {
  return <span className={`uiChip tone-${tone} ${className}`.trim()}>{children}</span>;
}

export function StatusChip({ status }: { status?: string }) {
  const value = status || "Unknown";
  const normalized = value.toLowerCase();
  const tone: ChipTone = /critical|overdue|blocked|failed/.test(normalized) ? "urgent"
    : /active|ready|replied|confirmed|connected/.test(normalized) ? "active"
      : /success|won|synced|complete/.test(normalized) ? "success" : "neutral";
  return <Chip tone={tone}>{value}</Chip>;
}

export function PriorityChip({ level }: { level?: string }) {
  const value = level || "P4";
  return <Chip tone={/P0|P1|critical/i.test(value) ? "urgent" : "neutral"} className="priorityChip">{value}</Chip>;
}

export function RiskChip({ risk, severity = "warning" }: { risk: string; severity?: string }) {
  return <Chip tone={/critical|high/i.test(severity) ? "urgent" : "warning"}>{risk}</Chip>;
}

export function AIChip({ children = "AI insight" }: { children?: ReactNode }) {
  return <Chip tone="ai">{children}</Chip>;
}

export function CompanyMatchChip({ status }: { status?: string }) {
  return <Chip tone={status === "matched" ? "active" : status === "pending_confirmation" ? "warning" : "neutral"}>{status || "Unassigned"}</Chip>;
}

export function NextActionButton({ children, onClick, disabled, label }: {
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  label?: string;
}) {
  return <button className="nextActionButton" onClick={onClick} disabled={disabled} aria-label={label}>
    <span>{children}</span><ArrowUpRight size={16} aria-hidden="true" />
  </button>;
}
