// Wer wo an der Tafel sitzt. Gedeck, Stühle und Tests rechnen mit denselben Plätzen. Meter ab Tischmitte, wie die grauen Kästen in base.json.
// Kopf- und Fußende spiegeln sich an x = 0, Familie und Vita an z = 0. Alles liegt auf Kante, kein Teil ist gewürfelt.
import type { V2 } from "../kit/solid.ts";

/** Halbe Länge und halbe Tiefe der Tafel, Höhe des Leinens */
export const TABLE = { x: 2.8, z: 0.65, y: 0.76 } as const;
/** `turn` dreht einen Platz, dessen Gast bei +Z sitzt. `glass`: Seite der Gläser vom Gast aus, 1 ist rechts. `back`: Höhe und Breite der Lehne. */
export type Seat = { who: "gutta" | "aeternitas" | "familie" | "vita"; plate: V2; chair: V2; turn: number; glass: 1 | -1; back: V2 };
const family = (x: number): Seat => ({ who: "familie", plate: [x, -0.42], chair: [x, -0.8], turn: 180, glass: -1, back: [1.12, 0.36] });
export const SEATS: readonly Seat[] = [
  { who: "gutta", plate: [-2.45, 0], chair: [-3.1, 0], turn: -90, glass: 1, back: [1.2, 0.38] },
  { who: "aeternitas", plate: [2.45, 0], chair: [3.1, 0], turn: 90, glass: -1, back: [1.35, 0.44] },
  ...[-2.2, -0.75, 0.7, 2.15].map(family),
  { who: "vita", plate: [2.2, 0.42], chair: [2.2, 0.85], turn: 0, glass: 1, back: [1.12, 0.36] },
];
/** Hauben und Leuchter auf der Mittelachse, x nach beiden Seiten */
export const CLOCHE = 0.95, CANDLES = { x: 1.8, step: 0.12, flame: 0.27 } as const;
