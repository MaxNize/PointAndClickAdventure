// Icon eines Gegenstands in einer Auswahl (FA-E-14, FA-E-15): das eingebettete icon.svg wie im Inventar (FA-G-10),
// aber mit eigenem ID-Präfix `auswahl-<gegenstand-id>--`, damit die IDs nicht mit dem Inventar kollidieren.
import { useLayoutEffect, useRef } from "react";
import { buildItemIcon } from "../Inventory/index.ts";
import "./itemIcon.css";

/** Ohne `svg` (kein icon.svg) bleibt der Platz leer. */
export function ItemIcon({ item, svg }: { item: string; svg: string | undefined }) {
  const host = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const icon = buildItemIcon(svg, item, `auswahl-${item}`);
    host.current?.replaceChildren(...(icon ? [icon] : []));
  }, [svg, item]);
  return <span ref={host} className="item-icon" />;
}
