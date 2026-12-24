// Sucht je Figur die Zeiten, zu denen der Fuß im Gang höchstens 1 cm rutscht, und nimmt davon die, die den gelieferten Gang am
// wenigsten ändern. Findet sich keine, bleibt der gelieferte Gang, und der Rest steht im Ergebnis.
import type { AnimationClip } from "three";
import { applyShifts, footTracks, shiftFoot, SIDES, TIMING, walkOf, type FootShift, type FootTrack, type GaitChange, type GaitTiming, type Side } from "./gait.ts";
import type { Source } from "./read.ts";

/** Erlaubt sind 1 cm (tools/check/figureRules.ts). Etwas weniger, denn dort wird mit anderen Zeitpunkten gemessen. */
const MAX_SLIP = 0.008, /** Sohle im Boden */ MAX_SINK = 0.0035, /** Verschiebung am Boden und nach oben */ MAX_SHIFT = 0.015, MAX_MISS = 0.0005;
/** Zu messende Zeitpunkte je Runde. So hoch zählt ein Punkt noch als aufliegend, wie in tools/check/figure.ts. Gesucht wird mit
 * etwas mehr: Ein Fuß, der knapp über der Grenze schwebt, soll hier schon auffallen. */
const SAMPLES = 192, CONTACT = 0.0025, NEAR = 0.003;
/** Raster um Vitas Zeiten */
const GRID: { [K in keyof GaitTiming]: readonly number[] } = { release: [0.54, 0.56, 0.58, 0.6], rise: [0.04, 0.055, 0.07], clear: [0.0045, 0.006, 0.008], until: [0.7, 0.8, 0.9], home: [0.8, 0.86, 0.92], calm: [20] };

export type Slide = { slip: number; sink: number };
const still = (count: number): FootShift => { const zero = new Array<number>(count).fill(0); return { dx: zero, dy: zero, dz: zero }; };

/** Lage aller Sohlenpunkte an einem Anteil der Runde, zwischen zwei Schlüsselbildern gemischt. */
function soleAt({ points, phase }: FootTrack, { dx, dy, dz }: FootShift, stride: number, at: number, out: Float64Array): void {
  const n = points.length, k = Math.floor(at * n) % n, next = (k + 1) % n, w = at * n - Math.floor(at * n), a = points[k], b = points[next];
  // Am Ende der Runde beginnt der Boden wieder bei null
  const wrap = phase[next] < phase[k] ? stride : 0;
  for (let i = 0; i < a.length; i += 3) {
    out[i] = (a[i] + dx[k]) * (1 - w) + (b[i] + dx[next]) * w;
    out[i + 1] = (a[i + 1] + dy[k]) * (1 - w) + (b[i + 1] + dy[next]) * w;
    out[i + 2] = (a[i + 2] + dz[k]) * (1 - w) + (b[i + 2] + dz[next] + wrap) * w;
  }
}

/** Wie weit ein aufliegender Punkt über den Boden rutscht. Gezählt ab dem Schwungbein, dort berührt nichts den Boden. */
export function slideOf(track: FootTrack, shift: FootShift, stride: number, contact = CONTACT): Slide {
  const count = track.points[0].length, p = new Float64Array(count), from = new Float64Array(count), down = new Uint8Array(count / 3), late = track.phase[0], out: Slide = { slip: 0, sink: 0 };
  for (let s = 0; s < SAMPLES * 1.5; s++) {
    const round = s / SAMPLES, at = (round - late + 1) % 1, ground = Math.floor(round + 1e-9) * stride;
    soleAt(track, shift, stride, at, p);
    for (let i = 0; i < count; i += 3) {
      out.sink = Math.max(out.sink, -p[i + 1]);
      if (p[i + 1] > contact) { down[i / 3] = 0; continue; }
      const z = p[i + 2] + ground;
      if (down[i / 3]) out.slip = Math.max(out.slip, Math.hypot(p[i] - from[i], z - from[i + 2])); else { down[i / 3] = 1; from[i] = p[i]; from[i + 2] = z; }
    }
  }
  return out;
}

const worst = (a: Slide, b: Slide): Slide => ({ slip: Math.max(a.slip, b.slip), sink: Math.max(a.sink, b.sink) });
/** Größter Ruck, den die Verschiebung hinzufügt, in Metern je Sekunde² */
const joltOf = ({ dx, dy, dz }: FootShift, seconds: number) => { const n = dx.length, dt = seconds / n; return Math.max(...[dx, dy, dz].flatMap((v) => v.map((x, k) => Math.abs(v[(k + n - 1) % n] - 2 * x + v[(k + 1) % n]) / dt ** 2))); };
const reachOf = ({ dx, dy, dz }: FootShift) => Math.max(...dx.map((x, k) => Math.max(Math.hypot(x, dz[k]), dy[k])));

type Try = { timing: GaitTiming; shifts: Record<Side, FootShift>; slide: Slide; effort: number };
function attempt(tracks: Record<Side, FootTrack>, timing: GaitTiming, { stride, seconds }: { stride: number; seconds: number }): Try {
  const shifts = { l: shiftFoot(tracks.l, timing), r: shiftFoot(tracks.r, timing) }, slides = SIDES.map((s) => slideOf(tracks[s], shifts[s], stride, NEAR)), far = Math.max(...SIDES.map((s) => reachOf(shifts[s])));
  return { timing, shifts, slide: worst(slides[0], slides[1]), effort: far > MAX_SHIFT ? Infinity : far / MAX_SHIFT + Math.max(...SIDES.map((s) => joltOf(shifts[s], seconds))) / 10 };
}

function* gridOf(fixed: Partial<GaitTiming>): Generator<GaitTiming> {
  let list: Partial<GaitTiming>[] = [{}];
  for (const key of Object.keys(TIMING) as (keyof GaitTiming)[]) list = list.flatMap((t) => (fixed[key] === undefined ? GRID[key] : [fixed[key]]).map((v) => ({ ...t, [key]: v })));
  yield* list as GaitTiming[];
}

export type Gait = { clip: AnimationClip; /** Wie der gelieferte Gang rutscht, und wie es jetzt ist */ before: Slide; after: Slide; /** Fehlt, wenn der gelieferte Gang geblieben ist */ timing?: GaitTiming; change?: GaitChange };

/** `fixed`: Zeiten, die jemand von Hand gesetzt hat (anpassung.json). Rutscht der gelieferte Gang nicht, bleibt er. */
export function searchGait(source: Source, fixed: Partial<GaitTiming> = {}): Gait {
  const { clip, stride, count } = walkOf(source), tracks = footTracks(source), rest = still(count), before = worst(slideOf(tracks.l, rest, stride), slideOf(tracks.r, rest, stride)), kept: Gait = { clip, before, after: before };
  if (before.slip <= MAX_SLIP && before.sink <= MAX_SINK && !Object.keys(fixed).length) return kept;
  const good = [...gridOf(fixed)].map((t) => attempt(tracks, t, { stride, seconds: clip.duration })).filter((t) => t.slide.slip <= MAX_SLIP && t.slide.sink <= Math.max(MAX_SINK, before.sink + 0.0002) && t.effort < Infinity).sort((a, b) => a.effort - b.effort);
  for (const { timing, shifts } of good) {
    const { miss, ...planted } = applyShifts(source, shifts);
    if (miss <= MAX_MISS) return { ...planted, before, after: worst(slideOf(tracks.l, shifts.l, stride), slideOf(tracks.r, shifts.r, stride)), timing };
  }
  return kept;
}
