import { createPortal } from "react-dom";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

type OverlayProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  summary?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

function useOverlay(open: boolean, onClose: () => void) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const handleKey = (event: KeyboardEvent) => { if (event.key === "Escape") onCloseRef.current(); };
    document.addEventListener("keydown", handleKey);
    document.body.classList.add("overlayOpen");
    requestAnimationFrame(() => closeRef.current?.focus());
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.classList.remove("overlayOpen");
      previous?.focus();
    };
  }, [open]);
  return closeRef;
}

export function GlassModal({ open, onClose, title, summary, actions, children, className = "" }: OverlayProps) {
  const titleId = useId();
  const closeRef = useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="glassOverlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`glassDialog ${className}`.trim()} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="overlayActionBar">
          <div><h2 id={titleId}>{title}</h2>{summary && <div className="overlaySummary">{summary}</div>}</div>
          <div className="overlayActions">{actions}<button ref={closeRef} className="iconButton" onClick={onClose} aria-label="Close dialog"><X size={18} /></button></div>
        </header>
        <div className="overlayBody">{children}</div>
      </section>
    </div>,
    document.body
  );
}

export function SideDrawer({ open, onClose, title, summary, actions, children, className = "" }: OverlayProps) {
  const titleId = useId();
  const closeRef = useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="glassOverlay drawerOverlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className={`sideDrawer ${className}`.trim()} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <header className="overlayActionBar">
          <div><h2 id={titleId}>{title}</h2>{summary && <div className="overlaySummary">{summary}</div>}</div>
          <div className="overlayActions">{actions}<button ref={closeRef} className="iconButton" onClick={onClose} aria-label="Close drawer"><X size={18} /></button></div>
        </header>
        <div className="overlayBody">{children}</div>
      </aside>
    </div>,
    document.body
  );
}
