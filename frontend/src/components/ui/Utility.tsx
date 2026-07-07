import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

export function ActionBar({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`actionBar ${className}`.trim()}>{children}</div>;
}

export function EmptyState({ title, description, action, icon }: {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return <div className="premiumEmptyState">
    <div className="emptyStateIcon">{icon || <Inbox size={20} />}</div>
    <strong>{title}</strong>
    {description && <p>{description}</p>}
    {action}
  </div>;
}

export function CompactStatsRail({ items }: { items: Array<{ label: string; value: ReactNode; tone?: string }> }) {
  return <dl className="compactStatsRail">
    {items.map((item) => <div key={item.label} data-tone={item.tone || "neutral"}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}
  </dl>;
}
