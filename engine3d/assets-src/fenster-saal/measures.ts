// Maße des großen Fensters im Prüfungssaal, raumfest in Metern (Ursprung = Ecke hinten links). Hülle und Fenster benutzen
// dieselben Zahlen. Umriss, Verhältnis und Kreuz folgen der Vorlage „Hintergrund Prüfungssaal“.
import type { V2 } from "../kit/solid.ts";

export const WINDOW = { x: 4.5, width: 2.3, sill: 1.28, height: 3.25, depth: 0.62, ring: 0.2 } as const;
export const R = WINDOW.width / 2;
/** Mitten der beiden Halbkreise und Höhe der Quersprosse, in der Vorlage genau die Hälfte */
export const LOW = R, HIGH = WINDOW.height - R, CROSS = WINDOW.height / 2;
/** Ebene des Flügels, davor bleibt tiefe Laibung */
export const PLANE = -0.4;

/** Umriss mit Halbkreisen oben und unten, gegen den Uhrzeigersinn. Ursprung: Mitte der Unterkante. */
export function capsule(grow = 0, steps = 28): V2[] {
  const arc = (cy: number, from: number): V2[] => Array.from({ length: steps + 1 }, (_, i): V2 => {
    const a = from + (Math.PI * i) / steps;
    return [Math.cos(a) * (R + grow), cy + Math.sin(a) * (R + grow)];
  });
  return [...arc(LOW, Math.PI), ...arc(HIGH, 0)];
}

/** Halbe Breite der Öffnung in der Höhe y, um `inset` verkleinert */
export function halfAt(y: number, inset = 0): number {
  const c = Math.min(HIGH, Math.max(LOW, y));
  return Math.sqrt(Math.max(0, (R - inset) ** 2 - (y - c) ** 2));
}

/** Ort auf dem Umriss: `t` 0 bis 1 gegen den Uhrzeigersinn ab dem Scheitel, dazu die Richtung nach außen */
export function around(t: number): { at: V2; out: V2 } {
  const half = Math.PI * R, side = HIGH - LOW, total = 2 * half + 2 * side, s = (((t % 1) + 1) % 1) * total;
  const on = (cy: number, a: number) => ({ at: [Math.cos(a) * R, cy + Math.sin(a) * R] as V2, out: [Math.cos(a), Math.sin(a)] as V2 });
  if (s < half / 2) return on(HIGH, Math.PI / 2 + s / R);
  if (s < half / 2 + side) return { at: [-R, HIGH - (s - half / 2)], out: [-1, 0] };
  if (s < 1.5 * half + side) return on(LOW, Math.PI + (s - half / 2 - side) / R);
  if (s < 1.5 * half + 2 * side) return { at: [R, LOW + s - 1.5 * half - side], out: [1, 0] };
  return on(HIGH, (s - 1.5 * half - 2 * side) / R);
}
