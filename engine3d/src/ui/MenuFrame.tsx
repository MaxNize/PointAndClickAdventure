// Hülle um das Kontextmenü der Engine: hält es ganz in der Fläche des Spiels, ohne die Klickstelle im Menü selbst zu ändern, und führt den
// Fokus danach auf das Ziel zurück, von dem die Tastatur kam.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { playArea } from "../app/playArea.ts";

/** Verschiebung einer Strecke, damit sie mit Rand in `[0, limit]` liegt */
export const shiftInto = (start: number, size: number, limit: number, margin = 14) => Math.max(margin - start, Math.min(0, limit - margin - start - size));

export function MenuFrame({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const [before] = useState(() => document.activeElement);
  useEffect(() => () => { if (before instanceof HTMLElement && before.matches("[data-own-keys]")) requestAnimationFrame(() => { if (before.isConnected && document.activeElement === document.body) before.focus(); }); }, [before]);
  useLayoutEffect(() => {
    const box = frame.current!, menu = box.querySelector<HTMLElement>(".context-menu");
    if (!menu) return;
    // Die Engine setzt `left` und `top` auf den Punkt des Klicks im Fenster.
    const { x, y, width, height } = playArea.now, at = playArea.toLocal({ x: parseFloat(menu.style.left), y: parseFloat(menu.style.top) });
    box.style.setProperty("--menu-x", `${shiftInto(at.x, menu.offsetWidth, width) - x}px`);
    box.style.setProperty("--menu-y", `${shiftInto(at.y, menu.offsetHeight, height) - y}px`);
  });
  return <div ref={frame} style={{ display: "contents" }}>{children}</div>;
}
