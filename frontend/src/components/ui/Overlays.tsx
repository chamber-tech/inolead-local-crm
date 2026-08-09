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
  const panelRef = useRef<HTMLElement>(null);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const background = Array.from(document.body.children)
      .filter((node): node is HTMLElement => node instanceof HTMLElement && !panelRef.current?.contains(node) && !node.contains(panelRef.current))
      .map((node) => ({ node, inert: node.inert, ariaHidden: node.getAttribute("aria-hidden") }));
    background.forEach(({ node }) => { node.inert = true; node.setAttribute("aria-hidden", "true"); });
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") return onCloseRef.current();
      if (event.key !== "Tab" || !panelRef.current) return;
      const focusable = Array.from(panelRef.current.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter((item) => !item.hasAttribute("hidden"));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", handleKey);
    document.body.classList.add("overlayOpen");
    requestAnimationFrame(() => closeRef.current?.focus());
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.body.classList.remove("overlayOpen");
      background.forEach(({ node, inert, ariaHidden }) => {
        node.inert = inert;
        if (ariaHidden === null) node.removeAttribute("aria-hidden"); else node.setAttribute("aria-hidden", ariaHidden);
      });
      previous?.focus();
    };
  }, [open]);
  return { closeRef, panelRef };
}

export function GlassModal({ open, onClose, title, summary, actions, children, className = "" }: OverlayProps) {
  const titleId = useId();
  const { closeRef, panelRef } = useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="glassOverlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section ref={panelRef} className={`glassDialog ${className}`.trim()} role="dialog" aria-modal="true" aria-labelledby={titleId}>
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
  const { closeRef, panelRef } = useOverlay(open, onClose);
  if (!open) return null;
  return createPortal(
    <div className="glassOverlay drawerOverlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside ref={panelRef} className={`sideDrawer ${className}`.trim()} role="dialog" aria-modal="true" aria-labelledby={titleId}>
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
