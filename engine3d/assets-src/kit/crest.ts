// Das Wappen: eine Säule unter einem geschlossenen Ring. Die einzige Stelle, an der das Motiv steht. Wer es ändert, ändert nur `column` und
// `ring`, jedes Ding mit dem Wappen baut sich danach von selbst richtig.
// Einbinden: import { crest } from "../kit/crest.ts" (kein Teil von `kit`). Es liegt in XY, Schauseite +Z, Mitte im Ursprung, Rücken bei z = 0:
//   crest(kit, { high: 0.5, deep: 0.02 })               erhaben auf einem Schild
//   crest(kit, { high: 0.02, deep: 0.0004, fine: 0.5 }) klein auf einem Teller oder Siegel, ohne Fase und mit weniger Ecken
// Farbe und Material bestimmt, wer es einbaut.
import type { BufferGeometry } from "three";
import type { V2 } from "./solid.ts";
import type { Kit } from "./types.ts";

export type CrestOptions = { /** Höhe in Metern, vom Fuß der Säule bis zum Scheitel des Rings */ high: number; /** Wie weit es vorsteht */ deep: number; /** Feinheit der Rundungen, 1 ist für etwa einen halben Meter gedacht */ fine?: number };
/** Breite im Verhältnis zur Höhe */
export const CREST_WIDE = 0.5;

/** Rechte Hälfte der Säule bei Höhe 1: zwei Stufen, leicht geschwellter Schaft, Halsring, ausladendes Kapitell, Platte */
const HALF: readonly V2[] = [[0.23, 0], [0.23, 0.04], [0.18, 0.048], [0.18, 0.082], [0.125, 0.1], [0.104, 0.12], [0.106, 0.22], [0.09, 0.352], [0.112, 0.36], [0.112, 0.378], [0.096, 0.388], [0.122, 0.42], [0.185, 0.445], [0.185, 0.482]];
/** Zwei Hohlkehlen im Schaft */
const FLUTE = { x: 0.034, wide: 0.02, from: 0.15, to: 0.325 } as const;
const RING = { r: 0.25, wide: 0.058, y: 0.75 } as const;

const column = (): V2[] => [...HALF, ...[...HALF].reverse().map(([x, y]): V2 => [-x, y])];
const ring = (kit: Kit, n: number) => ({ outline: kit.circle(RING.r, n, [0, RING.y]), holes: [kit.circle(RING.r - RING.wide, n, [0, RING.y])] });

export function crest(kit: Kit, { high, deep, fine = 1 }: CrestOptions): BufferGeometry[] {
  const at = ([x, y]: V2): V2 => [x * high, (y - 0.5) * high], bevel = fine < 1 ? 0 : Math.min(deep * 0.35, high * 0.008), n = Math.round(56 * fine), { outline, holes } = ring(kit, n);
  const cut = (shape: Parameters<Kit["extrude"]>[0]) => kit.extrude(shape, { depth: deep, bevel, segments: 2, rim: 0 });
  const flutes = fine < 1 ? [] : [-1, 1].map((s) => kit.circle(1, 14).map(([a, b]): V2 => at([s * FLUTE.x + (a * FLUTE.wide) / 2, (FLUTE.from + FLUTE.to) / 2 + (Math.sign(b) * Math.abs(b) ** 0.35 * (FLUTE.to - FLUTE.from)) / 2])));
  return [cut({ outline: column().map(at), holes: flutes }), cut({ outline: outline.map(at), holes: holes.map((h) => h.map(at)) })];
}
