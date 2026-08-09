import type { HTMLAttributes, ReactNode } from "react";

type Importance = "critical" | "high" | "medium" | "low" | "hidden";
export type WidgetRole = "hero" | "wide" | "standard" | "compact" | "inline";

export function GlassPanel({ importance = "medium", role = "standard", className = "", ...props }: HTMLAttributes<HTMLElement> & { importance?: Importance; role?: WidgetRole }) {
  return <section className={`glassPanel importance-${importance} widget-${role} ${className}`.trim()} {...props} />;
}

export function FloatingWidget({ title, eyebrow, actions, children, className = "" }: {
  title?: string;
  eyebrow?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return <GlassPanel role="wide" className={`floatingWidget ${className}`.trim()}>
    {(title || eyebrow || actions) && <header className="widgetHeader">
      <div>{eyebrow && <span className="uiEyebrow">{eyebrow}</span>}{title && <h2>{title}</h2>}</div>
      {actions && <div className="widgetActions">{actions}</div>}
    </header>}
    {children}
  </GlassPanel>;
}

export function HeroActionCard({ eyebrow, title, summary, action, aside, className = "" }: {
  eyebrow?: string;
  title: string;
  summary?: string;
  action?: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return <GlassPanel importance="critical" role="hero" className={`heroActionCard ${className}`.trim()}>
    <div className="heroActionCopy">
      {eyebrow && <span className="uiEyebrow">{eyebrow}</span>}
      <h2>{title}</h2>
      {summary && <p>{summary}</p>}
      {action && <div className="heroActionControls">{action}</div>}
    </div>
    {aside && <div className="heroActionAside">{aside}</div>}
  </GlassPanel>;
}
