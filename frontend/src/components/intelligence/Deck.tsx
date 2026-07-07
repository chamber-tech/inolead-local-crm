import { useEffect, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

export function Deck<T extends { id: string | number }>({ items, renderItem, onOpen, label = "Card deck" }: {
  items: T[];
  renderItem: (item: T, active: boolean) => ReactNode;
  onOpen?: (item: T) => void;
  label?: string;
}) {
  const [active, setActive] = useState(0);
  useEffect(() => { if (active >= items.length) setActive(Math.max(0, items.length - 1)); }, [active, items.length]);
  const move = (direction: number) => setActive((current) => Math.min(items.length - 1, Math.max(0, current + direction)));
  if (!items.length) return null;
  const visibleStart = Math.min(Math.max(active - 1, 0), Math.max(items.length - 3, 0));
  const visibleEnd = visibleStart + 3;
  return <section className="uiDeck" aria-label={label} onKeyDown={(event) => {
    if (event.key === "ArrowLeft") move(-1);
    if (event.key === "ArrowRight") move(1);
  }}>
    <div className="deckViewport">
      {items.map((item, index) => <button className={`deckItem ${index < visibleStart || index >= visibleEnd ? "far" : ""} ${index === active ? "active" : index < active ? "before" : "after"}`} key={item.id} onClick={() => index === active ? onOpen?.(item) : setActive(index)} aria-current={index === active ? "true" : undefined} aria-hidden={index < visibleStart || index >= visibleEnd ? "true" : undefined} tabIndex={index < visibleStart || index >= visibleEnd ? -1 : 0}>
        {renderItem(item, index === active)}
      </button>)}
    </div>
    <div className="deckControls"><button className="iconButton" onClick={() => move(-1)} disabled={active === 0} aria-label="Previous card"><ChevronLeft size={17} /></button><span>{active + 1} / {items.length}</span><button className="iconButton" onClick={() => move(1)} disabled={active === items.length - 1} aria-label="Next card"><ChevronRight size={17} /></button></div>
  </section>;
}
