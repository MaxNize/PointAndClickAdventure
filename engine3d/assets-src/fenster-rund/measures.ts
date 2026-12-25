// Maße des runden Fensters im Zimmer, raumfest in Metern (Ursprung = Ecke hinten links). Hülle und Fenster benutzen dieselben
// Zahlen, damit Loch und Laibung aufeinander passen. Verhältnis und Kreuz folgen der Vorlage „Hintergrund Zimmer“.
import type { V2 } from "../kit/solid.ts";

export const WINDOW = { x: 3.96, width: 1.24, sill: 1, height: 1.66, depth: 0.42, ring: 0.17 } as const;
/** Höhe der Quersprosse über der Bank: in der Vorlage 55 % von oben */
export const CROSS = 0.45 * WINDOW.height;

/** Umriss mit Halbkreisen oben und unten, gegen den Uhrzeigersinn ab unten Mitte. Ursprung: Mitte der Unterkante. */
export function capsule(grow = 0, steps = 20): V2[] {
  const r = WINDOW.width / 2, low = r, high = WINDOW.height - r;
  const arc = (cy: number, from: number): V2[] =>
    Array.from({ length: steps + 1 }, (_, i): V2 => {
      const a = from + (Math.PI * i) / steps;
      return [Math.cos(a) * (r + grow), cy + Math.sin(a) * (r + grow)];
    });
  return [...arc(low, Math.PI), ...arc(high, 0)];
}
