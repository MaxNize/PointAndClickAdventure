// Kontextmenü eines Interaktionsziels (FA-E-06, Engine-Konzept: Eingabe und Kontextmenü). Stellt nur dar: Titel und
// Einträge kommen aus dem Kern. Schließt bei Auswahl, Klick daneben und Escape. Der Klick daneben löst nichts weiter aus.
import { useEffect, useRef } from "react";
import type { MenuEntry } from "../../core/interaction/menu.ts";
import type { OpenMenu } from "./useContextMenu.ts";
import "./contextMenu.css";

type Props = { menu: OpenMenu; onSelect(entry: MenuEntry): void; onClose(): void };

const entryKey = (entry: MenuEntry) => (entry.kind === "verb" ? entry.verb : entry.action);

export function ContextMenu({ menu, onSelect, onClose }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outside = (event: Event) => !(event.target instanceof Node && ref.current?.contains(event.target));
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    // Erfassungsphase am Fenster: Der Klick daneben schließt nur und erreicht den Raum nicht (kein `walkTo`).
    const onClick = (event: globalThis.MouseEvent) => {
      if (!outside(event)) return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick, true);
    };
  }, [onClose]);

  return (
    <div
      ref={ref}
      className="context-menu"
      role="menu"
      aria-label={menu.title}
      data-testid="context-menu"
      data-target={menu.target}
      style={{ left: menu.x, top: menu.y }}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="context-menu-title">{menu.title}</div>
      {menu.entries.map((entry, i) => (
        <button
          key={entryKey(entry)}
          type="button"
          role="menuitem"
          data-entry={entryKey(entry)}
          autoFocus={i === 0}
          onClick={() => onSelect(entry)}
        >
          {entry.label}
        </button>
      ))}
    </div>
  );
}
