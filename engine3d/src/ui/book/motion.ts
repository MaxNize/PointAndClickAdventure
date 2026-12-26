// Zeitplan des Rezeptbuchs, rein gerechnet. Er kennt nur vergangene Sekunden: Die Uhr des Spiels steht, solange das Buch offen ist.
import { smooth } from "./bend.ts";

/** Lage des Buchs: `near` 0 am Ausgangspunkt, 1 vor der Kamera. `leaves`: lose Blätter, 0 rechts, 1 links. */
export type Stand = { near: number; straps: number; open: number; leaves: readonly number[]; /** 0: steht aufrecht und etwas weiter weg, damit Deckel und Blätter beim Aufschlagen im Bild bleiben, 1: liegt zum Lesen da */ lies: number; /** Deckkraft des ganzen Bilds */ shown: number };
export const LOOSE = 4;

/** Dauer in Sekunden. Die Tinte schreibt weiter, wenn man schon lesen und klicken kann. */
export const FIRST = 2.2, AGAIN = 0.5, CLOSE = 0.5, TURN = 0.62, CALM = 0.12, INK = { delay: 1.75, /** Sekunden, in denen `written` um `pace` steigt */ long: 1.9, pace: 1.2, soon: 0.35 } as const;

/** Anteil zwischen zwei Zeitpunkten, weich an beiden Enden */
const span = (t: number, from: number, to: number) => { const x = Math.min(1, Math.max(0, (t - from) / (to - from))); return x * x * x * (x * (6 * x - 15) + 10); };
const loose = (t: number, from: number, gap: number, long: number) => Array.from({ length: LOOSE }, (_, i) => span(t, from + i * gap, from + i * gap + long));

export const CLOSED: Stand = { near: 0, straps: 0, open: 0, leaves: Array.from({ length: LOOSE }, () => 0), lies: 0, shown: 0 };
export const OPEN: Stand = { near: 1, straps: 1, open: 1, leaves: Array.from({ length: LOOSE }, () => 1), lies: 1, shown: 1 };

/** Zum ersten Mal: Es steigt aus den Händen auf, zeigt sein Zeichen, die Schließen springen auf, dann der Deckel und die Blätter. */
export const opening = (t: number, first: boolean): Stand => first
  ? { near: span(t, 0, 0.98), straps: span(t, 0.62, 1.08), open: span(t, 0.78, 1.86), leaves: loose(t, 1, 0.08, 0.74), lies: span(t, 1.48, FIRST), shown: smooth(t / 0.16) }
  : { near: span(t, 0, 0.34), straps: span(t, 0, 0.16), open: span(t, 0.04, 0.44), leaves: loose(t, 0.08, 0.02, 0.27), lies: span(t, 0.27, AGAIN), shown: smooth(t / 0.07) };

/** Zuklappen aus jeder Lage, auch wenn es noch nicht ganz offen war */
export function closing(t: number, from: Stand): Stand {
  const back = (v: number, a: number, b: number) => v * (1 - span(t, a, b));
  return { near: back(from.near, 0.14, CLOSE), straps: back(from.straps, 0.14, 0.32), open: back(from.open, 0.02, 0.32), leaves: from.leaves.map((v, i) => back(v, 0.04 + i * 0.02, 0.3)), lies: back(from.lies, 0, 0.15), shown: from.shown * (1 - smooth((t - CLOSE + 0.09) / 0.09)) };
}
/** Ein Blatt beim Umblättern, `on`: nach links. Die Hand zieht an der Ecke, danach fällt es und die Kante bleibt zurück. */
export const turning = (t: number, on: boolean): number => (on ? span(t, 0, TURN) : 1 - span(t, 0, TURN));
/** Wölbung unterwegs: erst eilt die Außenkante voraus, dann bleibt sie zurück. */
export const curlAt = (at: number, on = true): number => (on ? 1 : -1) * Math.sin(Math.PI * at) * (0.55 - (on ? at : 1 - at) * 1.25);
