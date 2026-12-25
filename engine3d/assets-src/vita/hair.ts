// Für die nächste Figur: `hullOf` misst das alte Haar und gilt für jede Frisur, die um den Kopf fällt. Neu zu setzen sind `AXIS`, `LOW`,
// `HIGH` (Kopfachse und Höhen), `FACE` (freies Gesicht) und die Breiten der Strähnen in `growBob` und `growBangs`.
// Neues Haar für Vita: derselbe Bob mit Pony, aus vielen einzelnen Strähnen in vier Lagen statt aus breiten Klötzen. Umriss und
// Länge kommen aus dem Haar der Vorlage: Es wird je Richtung und Höhe vermessen, die Strähnen folgen dieser Hülle.
import { Vector3 } from "three";
import { borrowPainted } from "../kit/figur/weights.ts";
import { DENSITY, type Density } from "./detail.ts";
import { rng } from "../kit/figur/random.ts";
import type { SourceName, SourcePart } from "./source.ts";
import { smooth, type FreshPart } from "../kit/figur/shape.ts";
import { strand, THREAD, type Hair, type Ring } from "../kit/figur/strands.ts";


const AXIS = { x: 0, z: -0.015 }, TURN = 72, RISE = 40, LOW = 1.25, HIGH = 1.565;
export type Hull = { radius(phi: number, y: number): number; tip(phi: number): number };

/** Leere Felder übernehmen den Wert darüber, dann den darunter */
function fillGaps(far: Float32Array): void {
  for (let k = far.length - TURN - 1; k >= 0; k--) if (far[k] === 0) far[k] = far[k + TURN]!;
  for (let k = TURN; k < far.length; k++) if (far[k] === 0) far[k] = far[k - TURN]!;
}

/** Hülle des alten Haars in Zylinderkoordinaten: äußerster Abstand je Richtung und Höhe, tiefster Punkt je Richtung. */
export function hullOf({ position, index }: SourcePart): Hull {
  const far = new Float32Array(TURN * RISE), low = new Float32Array(TURN).fill(9);
  for (let t = 0; t < index.length; t += 3) for (let a = 0; a <= 6; a++) for (let b = 0; a + b <= 6; b++) {
    const w = [a / 6, b / 6, 1 - (a + b) / 6], [x, y, z] = [0, 1, 2].map((k) => w.reduce((s, v, i) => s + v * position[index[t + i]! * 3 + k]!, 0)) as [number, number, number];
    const phi = Math.atan2(x - AXIS.x, z - AXIS.z), i = (Math.floor(((phi / (2 * Math.PI)) + 1) * TURN) % TURN), j = Math.min(RISE - 1, Math.max(0, Math.floor(((y - LOW) / (HIGH - LOW)) * RISE)));
    far[j * TURN + i] = Math.max(far[j * TURN + i]!, Math.hypot(x - AXIS.x, z - AXIS.z)); low[i] = Math.min(low[i]!, y);
  }
  fillGaps(far);
  // Glätten: Einzelne Zacken der Vorlage sollen die Strähnen nicht verbiegen
  let soft = far;
  for (let pass = 0; pass < 2; pass++) soft = soft.map((_, k) => { const i = k % TURN, j = Math.floor(k / TURN); let s = 0, n = 0; for (let di = -2; di <= 2; di++) for (let dj = -2; dj <= 2; dj++) { const jj = j + dj; if (jj < 0 || jj >= RISE) continue; s += soft[jj * TURN + ((i + di + TURN) % TURN)]!; n++; } return s / n; });
  const turn = (phi: number) => (((phi / (2 * Math.PI)) % 1) + 1) % 1 * TURN - 0.5;
  return {
    radius(phi, y) {
      const u = turn(phi), v = Math.min(RISE - 1.001, Math.max(0, ((y - LOW) / (HIGH - LOW)) * RISE - 0.5)), i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, at = (a: number, b: number) => soft[Math.min(RISE - 1, b) * TURN + ((a + TURN) % TURN)]!;
      return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv;
    },
    tip: (phi) => { const u = turn(phi), i = Math.floor(u); return Math.min(low[(i + TURN) % TURN]!, low[(i + 1) % TURN]!); },
  };
}

type Lock = { phi: number; drift: number; from: number; to: number; width: number; thick: number; layer: number; lift: number; curl: number; wave: number; id: number; steps: number };
/** Querschnitte einer Strähne nach Zahl der Kanten: außen gewölbt, innen flach */
const RINGS: Record<number, Ring> = {
  8: [[-1, 0], [-0.7, 0.55], [-0.35, 0.88], [0, 1], [0.35, 0.88], [0.7, 0.55], [1, 0], [0, -0.35]],
  6: [[-1, 0], [-0.55, 0.72], [0, 1], [0.55, 0.72], [1, 0], [0, -0.35]],
  5: [[-1, 0], [-0.4, 0.86], [0.4, 0.86], [1, 0], [0, -0.35]],
  3: THREAD,
};
/** Ab dieser Breite in Metern ist eine Strähne breit, darunter mittel, unter der zweiten fein */
const WIDE = 0.0165, SLIM = 0.0062;
const ringOf = ({ width }: Lock, sides: Density["hair"]["sides"]): Ring => RINGS[sides[width > WIDE ? 0 : width > SLIM ? 1 : 2]]!;

function grow(hull: Hull, l: Lock, out: Hair, { rings, sides }: Density["hair"]): void {
  const steps = Math.max(5, Math.round(l.steps * rings)), eps = 0.01;
  const point = (t: number) => {
    const y = l.from + (l.to - l.from) * t ** 0.92, phi = l.phi + l.drift * t ** 1.6 + l.wave * Math.sin(t * 5.2 + l.id * 40) * t;
    const r = hull.radius(phi, y) + l.layer * smooth(0, 0.3, t) - 0.004 * (1 - smooth(0, 0.25, t)) + l.lift * Math.sin(Math.PI * Math.min(1, t * 1.15)) - l.curl * smooth(0.62, 1, t) ** 1.5;
    return new Vector3(AXIS.x + Math.sin(phi) * r, y, AXIS.z + Math.cos(phi) * r);
  };
  strand(out, { ring: ringOf(l, sides), steps, length: l.from - l.to, id: l.id }, (k) => {
    const t = k / steps, p = point(t), along = point(Math.min(1, t + eps)).sub(point(Math.max(0, t - eps))).normalize(), away = new Vector3(p.x - AXIS.x, 0.02, p.z - AXIS.z).normalize(), up = away.addScaledVector(along, -away.dot(along)).normalize(), side = new Vector3().crossVectors(up, along);
    const half = l.width * 0.5 * (0.62 + 0.38 * smooth(0, 0.3, t)) * Math.max(0.02, 1 - smooth(0.6, 1.02, t) ** 1.7), h = l.thick * (0.5 + 0.5 * smooth(0, 0.3, t)) * Math.max(0.05, 1 - smooth(0.6, 1.02, t));
    const corner = (a: number, b: number) => [p.clone().addScaledVector(side, a * half).addScaledVector(up, b * h), b < 0 ? up.clone().negate() : up.clone().multiplyScalar(0.7 + 0.3 * b).addScaledVector(side, a * 0.62).normalize()] as const;
    return { t, along, half, corner };
  });
}

/** Gesicht frei: Bis zu diesem Winkel hängt Pony, dahinter beginnt der Bob. */
const FACE = 0.98;
/** Eine Hauptsträhne samt allem, was auf ihr liegt: Teilsträhnen laufen mit ihr zur selben Spitze. */
type Tuft = { at: number; tip: number; half: number; to: number; width: number; layer: number; curl: number };

/** Womit eine Frisur gewachsen wird. `next` ist fester Zufall: Wer die Reihenfolge der Aufrufe ändert, ändert die Frisur. */
type Comb = { hull: Hull; next: () => number; between: (a: number, b: number) => number; add: (l: Omit<Lock, "id">) => void };
/** Unterkante des Bobs in dieser Richtung, aus der Vorlage */
const endOf = (hull: Hull, phi: number) => Math.max(1.266, Math.min(1.292, hull.tip(phi)));
/** Teilt einen Bogen in ungleich breite Hauptsträhnen */
const share = (from: number, to: number, sizes: readonly number[], make: (at: number, half: number, i: number) => Tuft): Tuft[] => {
  const total = sizes.reduce((s, v) => s + v, 0); let at = from;
  return sizes.map((size, i) => { const half = (size / total) * (to - from) / 2, tuft = make(at + half, half, i); at += half * 2; return tuft; });
};
/** Der Bob: Hauptsträhnen, innen ein Futter gegen Lücken, darauf mittlere und feine Teilsträhnen */
function growBob({ hull, between, add }: Comb): void {
  const bob = share(FACE + 0.02, 2 * Math.PI - FACE - 0.02, [2.4, 3.6, 1.8, 3.9, 2.6, 1.7, 3.8, 3.1, 2.0, 4.2, 2.3, 3.7, 1.8, 3.4, 2.7, 3.9, 1.7, 2.9, 3.6, 2.2], (at, half, i) => ({
    at, half, tip: at + between(-0.055, 0.055), to: endOf(hull, at) + between(-0.009, 0.017), width: half * 2 * 0.158 * between(1.6, 1.9), layer: i % 2 ? between(-0.004, -0.002) : between(-0.007, -0.005), curl: between(0.012, 0.026),
  }));
  // Futter: liegt innen und schließt die Lücken, etwas kürzer
  for (let i = 0; i < 30; i++) { const phi = FACE + 0.08 + ((i + 0.5) / 30) * (2 * Math.PI - 2 * FACE - 0.16); add({ phi, drift: 0, from: 1.52, to: endOf(hull, phi) + between(0.014, 0.026), width: 0.05, thick: 0.006, layer: -0.014, lift: 0, curl: 0.016, wave: 0, steps: 9 }); }
  for (const t of bob) {
    add({ phi: t.at, drift: t.tip - t.at, from: 1.52, to: t.to, width: t.width, thick: 0.0062 + t.width * 0.09, layer: t.layer, lift: between(0, 0.0015), curl: t.curl, wave: between(0, 0.01), steps: 16 });
    // Darauf mittlere Teilsträhnen und schmale, ungleich verteilt: drei Größen, eine Richtung
    const put = (count: number, width: readonly [number, number], thick: number, rise: number, shy: number) => {
      for (let i = 0; i < count; i++) {
        const phi = t.at + (((i + between(0.1, 0.9)) / count) * 2 - 1) * t.half * 0.95;
        add({ phi, drift: t.tip - phi + (phi - t.at) * between(0.2, 0.5), from: between(1.49, 1.52), to: t.to + between(-0.007, shy), width: between(...width), thick, layer: t.layer + rise + between(-0.001, 0.001), lift: between(0, 0.003), curl: t.curl * between(0.65, 1.1), wave: between(0, 0.02), steps: 14 });
      }
    };
    put(t.half > 0.12 ? 4 : 2, [0.008, 0.016], 0.0038, 0.0014, 0.012); put(t.half > 0.12 ? 4 : 3, [0.0028, 0.0055], 0.0024, 0.003, 0.022);
  }
}
/** Lose Haare am Umriss */
function growStrays({ hull, next, between, add }: Comb): void {
  // Einzelne Haare, nur wenige: Sie brechen den Umriss, ohne ihn auszufransen
  for (let i = 0; i < 11; i++) { const phi = FACE + 0.1 + next() * (2 * Math.PI - 2 * FACE - 0.2); add({ phi, drift: between(-0.12, 0.12), from: between(1.44, 1.51), to: endOf(hull, phi) + between(-0.01, 0.05), width: between(0.0012, 0.0022), thick: 0.0009, layer: between(0.002, 0.006), lift: between(0.002, 0.007), curl: between(-0.004, 0.014), wave: between(0.01, 0.05), steps: 12 }); }
}
/** Pony. Für eine Frisur ohne Pony diesen Aufruf weglassen und `FACE` verkleinern */
function growBangs({ between, add }: Comb): void {
  // Pony: wenige Bahnen bis über die Brauen, zu den Seiten länger, alle fallen leicht zu einer Seite
  const drop = (phi: number) => 1.436 - 0.05 * (Math.abs(phi) / FACE) ** 3.2;
  const bangs = share(-FACE, FACE, [2.2, 1.6, 2.6, 1.9, 2.9, 1.7, 2.5, 1.8, 2.3], (at, half, i) => ({ at, half, tip: at + 0.075 + between(-0.05, 0.05), to: drop(at) + (i % 3 === 1 ? 0.013 : i % 3 === 2 ? -0.004 : 0.003) + between(-0.008, 0.006), width: half * 2 * 0.118 * between(1.4, 1.65), layer: i % 2 ? 0.0005 : -0.0025, curl: between(0.001, 0.005) }));
  for (let i = 0; i < 18; i++) { const phi = -FACE + ((i + 0.5) / 18) * 2 * FACE; add({ phi, drift: 0.02, from: 1.515, to: drop(phi) + 0.011, width: 0.024, thick: 0.0045, layer: -0.006, lift: 0, curl: 0.002, wave: 0, steps: 8 }); }
  for (const t of bangs) {
    add({ phi: t.at, drift: t.tip - t.at, from: 1.516, to: t.to, width: t.width, thick: 0.0045 + t.width * 0.07, layer: t.layer, lift: between(0.001, 0.003), curl: t.curl, wave: 0.006, steps: 11 });
    const phi = t.at + between(-0.5, 0.5) * t.half;
    add({ phi, drift: t.tip - phi + (phi - t.at) * 0.3, from: 1.51, to: t.to + between(-0.002, 0.012), width: between(0.006, 0.01), thick: 0.0032, layer: t.layer + 0.0028, lift: 0.003, curl: t.curl, wave: 0.01, steps: 10 });
    for (let i = 0; i < 3; i++) { const fine = t.at + between(-0.9, 0.9) * t.half; add({ phi: fine, drift: t.tip - fine + (fine - t.at) * between(0.2, 0.6), from: 1.51, to: t.to + between(-0.004, 0.02), width: between(0.0022, 0.0045), thick: 0.002, layer: t.layer + 0.0042, lift: 0.003, curl: t.curl, wave: 0.014, steps: 10 }); }
  }
  for (let i = 0; i < 6; i++) { const phi = between(-0.8, 0.8); add({ phi, drift: between(-0.05, 0.16), from: 1.5, to: drop(phi) + between(-0.013, 0.004), width: 0.0018, thick: 0.001, layer: 0.004, lift: 0.004, curl: 0, wave: 0.02, steps: 9 }); }
}
function locksOf(hull: Hull): Lock[] {
  const next = rng(23), locks: Lock[] = [], comb: Comb = { hull, next, between: (a, b) => a + (b - a) * next(), add: (l) => { locks.push({ ...l, id: next() }); } };
  growBob(comb); growStrays(comb); growBangs(comb);
  return locks;
}

export function growHair(old: SourcePart, density: Density["hair"] = DENSITY.normal.hair): FreshPart {
  const hull = hullOf(old), out: Hair = { position: [], normal: [], uv: [], along: [], second: [], index: [] };
  for (const l of locksOf(hull)) grow(hull, l, out, density);
  const position = Float32Array.from(out.position);
  return { name: "haar" as SourceName, position, normal: Float32Array.from(out.normal), uv: Float32Array.from(out.uv), index: Uint32Array.from(out.index), along: Float32Array.from(out.along), second: Float32Array.from(out.second), ...borrowPainted(old, position) };
}
