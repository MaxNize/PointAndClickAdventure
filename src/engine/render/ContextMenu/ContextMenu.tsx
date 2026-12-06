// Kontextmenü eines Interaktionsziels (FA-E-06) oder Inventar-Gegenstands (FA-E-14, FA-E-15), Engine-Konzept: Eingabe
// und Kontextmenü. Stellt nur dar: Titel und Einträge kommen aus dem Kern, die Gegenstands-Auswahl mit Icon. Schließt
// bei Klick daneben, Escape und einem Rechtsklick daneben (dort öffnet sich ein anderes Menü). Der Klick daneben löst
// nichts weiter aus.
import { useEffect, useRef } from "react";
import { ItemIcon } from "../ItemIcon/index.ts";
import type { MenuChoice, OpenMenu } from "./useContextMenu.ts";
import "./contextMenu.css";

type Props = { menu: OpenMenu; onSelect(entry: MenuChoice): void; onClose(): void };

/** Eindeutig je Menü: Verb, Aktion oder bei der Auswahl die Gegenstands-ID */
const entryKey = (entry: MenuChoice) => (entry.kind === "verb" ? entry.verb : entry.kind === "pick" ? entry.item : entry.action);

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
    const onContextMenu = (event: globalThis.MouseEvent) => {
      if (outside(event)) onClose();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("click", onClick, true);
    window.addEventListener("contextmenu", onContextMenu, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("click", onClick, true);
      window.removeEventListener("contextmenu", onContextMenu, true);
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
          data-entry={entry.kind === "pick" ? "pick" : entryKey(entry)}
          data-item={entry.kind === "pick" ? entry.item : undefined}
          autoFocus={i === 0}
          onClick={() => onSelect(entry)}
        >
          {entry.kind === "pick" && <ItemIcon item={entry.item} svg={entry.iconSvg} />}
          {entry.label}
        </button>
      ))}
    </div>
  );
}
