import type { ReactNode } from "react";

export type DecisionPreview = {
  state: "ready" | "needs_review";
  summary: string;
  bullets: string[];
  reason?: string;
};

export function DecisionWidget({ title, preview, icon, className = "", reviewLabel = "Refresh" }: {
  title: string;
  preview: DecisionPreview;
  icon?: ReactNode;
  className?: string;
  reviewLabel?: string;
}) {
  return <article className={`decisionWidget ${className} ${preview.state === "needs_review" ? "widgetNeedsReview" : ""}`.trim()}>
    <header>{icon}<b>{title}</b>{preview.state === "needs_review" && <span>{reviewLabel}</span>}</header>
    <DecisionCopy preview={preview}/>
  </article>;
}

export function DecisionCopy({ preview, bulletClassName = "widgetBullets" }: { preview: DecisionPreview; bulletClassName?: string }) {
  if (preview.state === "needs_review") return <><p>{preview.summary}</p>{preview.reason && <small>{preview.reason}</small>}</>;
  if (preview.bullets.length) return <ul className={bulletClassName}>{preview.bullets.map((item) => <li key={item}>{item}</li>)}</ul>;
  return <p>{preview.summary}</p>;
}
