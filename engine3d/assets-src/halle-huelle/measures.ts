// Maße der Halle in Metern, raumlokal wie base.json: x nach rechts, z zur Kamera, Rückwand bei z = 0. Hülle, Fenster und Tests rechnen mit
// denselben Zahlen.
import type { V2, V3 } from "../kit/solid.ts";
import type { Vault } from "../kit/vault.ts";

export const ROOM = { w: 14, d: 9 } as const;
/** Boden, Tonne und Stirnwände laufen über den Grundriss hinaus, erst dahinter steht die Vorderwand. Weiter vorn reicht die Schattenkarte der Sonne nicht. */
export const FRONT = 11;
/** So weit stecken Wände im Boden und laufen über die Ecken hinaus, damit kein Licht durch Fugen fällt */
export const SUNK = 0.08, LAP = 0.3;
/** Tonne quer durch die Halle. `kit/vault.ts` baut sie in die Tiefe, deshalb wird sie um 90° gedreht (`CROSSWISE`). */
export const TUN: Vault = { w: FRONT, d: ROOM.w, spring: 3.8, rise: 2.6 };
export const CROSSWISE: { at: V3; rotate: V3 } = { at: [0, 0, FRONT], rotate: [0, 90, 0] };
/** Gurtbögen und Wandpfeiler darunter: Mitten in x, Breite, Vorsprung */
export const PILLAR = { x: [2.2, 4.6, 9.4, 11.8], w: 0.5, out: 0.15 } as const;
/** Oberkante des dunklen Steinsockels */
export const DADO = 1.1;
/** Nische der Rückwand: Mitte, halbe Breite, Kämpfer und Tiefe. Beide Hälften bleiben neben dem Sockel frei. */
export const NICHE = { x: 7, half: 1.2, spring: 2.4, depth: 0.9 } as const;
/** Bogenfenster der linken Stirnwand: Mitte in z, halbe Breite, Bank, Kämpfer über der Bank, Laibung nach draußen, Ebene der Scheiben */
export const WINDOW = { z: 4.5, half: 1.2, sill: 3.4, spring: 1, depth: 0.5, pane: -0.3 } as const;
/** Öffnungen der Stirnwände, Mitten in z: links die Kellertür, rechts die Treppe */
export const CELLAR = { z: 2.6, half: 0.5, top: 2.2, depth: 0.5 } as const;
export const STAIR = { z: 6.25, half: 0.85, spring: 1.95 } as const;

/** Öffnung mit Rundbogen, gegen den Uhrzeigersinn. Ursprung: Mitte der Unterkante. */
export function arch(half: number, spring: number, grow = 0, bottom = 0, steps = 24): V2[] {
  return [[-half - grow, bottom], [half + grow, bottom], ...Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (Math.PI * i) / steps; return [Math.cos(a) * (half + grow), spring + Math.sin(a) * (half + grow)]; })];
}
export const moved = (line: readonly V2[], dx: number, dy: number): V2[] => line.map(([x, y]) => [x + dx, y + dy]);
