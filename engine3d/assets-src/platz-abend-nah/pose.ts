// Haltung der drei Hände: Handgelenke und Richtungen stehen hier fest, die Finger schließen sich, bis sie anliegen. Zuerst die Hand in der Mitte,
// dann die untere und die obere darum. Deshalb durchdringt nichts, und die äußeren Hände bleiben auch ohne die mittlere geschlossen.
import { Vector3 } from "three";
import type { Finger } from "../kit/figur/hand.ts";
import { skinShape } from "./skin.ts";
import { type Build, clearance, type Curl, type Group, handAt, NAMES, solid } from "./hand.ts";

const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
/** So viel Luft bleibt zwischen zwei Händen, in m */
export const AIR = 0.0005;
/** Weiche Kehlen machen die Handfläche etwas dicker als ihre Kapseln. */
const SWELL = 0.0021;
/** Abstand zur weichen Haut fremder Hände */
const near = (groups: readonly Group[]) => { const shape = skinShape(groups); return (p: Vector3) => shape(p.x, p.y, p.z); };
type Curls = Record<Finger, Curl>;
const flat = (spread: Partial<Record<Finger, number>> = {}): Curls => Object.fromEntries(NAMES.map((f) => [f, { bend: [0, 0, 0], spread: spread[f] ?? 0 }])) as Curls;

export const MIDDLE: Build = { size: 1, stout: 1, side: 1, at: v(0.064, 0, 0.002), along: v(-1, 0.02, -0.04), back: v(0, 0.95, 0.3) };
const OUTER = { size: 1.165, stout: 1.1 } as const;
export const LOWER: Build = { ...OUTER, side: -1, at: v(-0.038, -0.03, 0.03), along: v(0.9, -0.1, -0.4), back: v(-0.1, -0.94, -0.12) };
export const UPPER: Build = { ...OUTER, side: 1, at: v(-0.03, 0.034, -0.026), along: v(0.86, 0.14, 0.48), back: v(-0.12, 0.92, 0.3) };

/** Schiebt die Hand gegen ihren Handrücken, bis ihre Handfläche anliegt */
function press(build: Build, curls: Curls, other: (p: Vector3) => number): Build {
  const n = build.back.clone().normalize(), at = (d: number): Build => ({ ...build, at: build.at.clone().addScaledVector(n, d) }), gap = (d: number) => clearance(handAt(at(d), curls)[0]!.limbs, other) - AIR - SWELL;
  let far = 0.05, close = -0.03;
  if (gap(far) < 0 || gap(close) > 0) throw new Error("nah: Die Hand findet die andere nicht");
  for (let i = 0; i < 22; i++) { const m = (far + close) / 2; if (gap(m) > 0) far = m; else close = m; }
  return at(far);
}

/** Schließt einen Finger: erst alle Gelenke zusammen, nach der ersten Berührung nur noch die vorderen */
function close(build: Build, curls: Curls, f: Finger, other: (p: Vector3) => number, to: readonly [number, number, number]): Curl {
  const from = -14;
  const spread = curls[f].spread ?? 0, bend: [number, number, number] = [from, from * 0.5, from * 0.3];
  const free = (b: [number, number, number]) => clearance(handAt(build, { ...curls, [f]: { bend: b, spread } }).find((g) => g.name === f)!.limbs, other) >= AIR;
  if (!free(bend)) throw new Error(`nah: ${f} steckt schon offen in der anderen Hand`);
  for (let first = 0; first < 3; first++) for (let i = 0; i < 140; i++) {
    const next = bend.map((b, k) => (k < first ? b : Math.min(to[k]!, b + ((to[k]! - from) / 140) * 1.4))) as [number, number, number];
    if (!free(next)) break;
    bend.splice(0, 3, ...next);
  }
  return { bend: [...bend], spread };
}

/** Sucht die Haltung des Daumens, die frei liegt und mit der Kuppe am nächsten an `goal` kommt. Er weicht auch der eigenen Hand aus. */
function thumb(build: Build, curls: Curls, other: (p: Vector3) => number, goal: Vector3): Curl {
  const own = solid(handAt(build, curls).filter((g) => g.name !== "thumb").map((g) => ({ ...g, limbs: g.name === "palm" ? g.limbs.slice(1, 13) : g.limbs }))), found = { miss: Infinity, curl: undefined as Curl | undefined };
  for (let spread = -40; spread <= 60; spread += 5) for (let root = -50; root <= 30; root += 5) for (let mid = 4; mid <= 40; mid += 9) {
    const curl: Curl = { bend: [root, mid, mid * 0.8], spread }, limbs = handAt(build, { ...curls, thumb: curl })[1]!.limbs, miss = limbs[7]!.b.distanceTo(goal);
    if (miss < found.miss && clearance(limbs, other) >= AIR && clearance(limbs.slice(3), own) >= AIR) Object.assign(found, { miss, curl });
  }
  if (!found.curl) throw new Error("nah: Der Daumen findet keinen Platz");
  return found.curl;
}

export type Hands = { middle: Group[]; lower: Group[]; upper: Group[]; /** Handgelenke nach dem Anlegen */ wrists: Record<"middle" | "lower" | "upper", Build> };
const LONG: readonly Finger[] = ["index", "middle", "ring", "pinky"];

export function hands(): Hands {
  const own: Curls = { ...flat(), thumb: { bend: [4, 12, 14], spread: 6 }, index: { bend: [4, 10, 6] }, middle: { bend: [6, 12, 7] }, ring: { bend: [8, 14, 8] }, pinky: { bend: [10, 16, 9], spread: 3 } };
  const open = handAt(MIDDLE, own), core = near(open);
  const below = flat({ index: 3, pinky: -3 }), low = press(LOWER, below, core);
  for (const f of LONG) below[f] = close(low, below, f, core, [62, 74, 40]);
  const both = near([...open, ...handAt(low, below).filter((g) => g.name !== "thumb")]);
  const above = flat({ index: 2, pinky: -4 }), top = press(UPPER, above, both);
  for (const f of LONG) above[f] = close(top, above, f, both, f === "pinky" ? [30, 36, 22] : [58, 70, 38]);
  // Die Daumen zuletzt, erst der untere, dann der obere
  below.thumb = thumb(low, below, near([...open, ...handAt(top, above).filter((g) => g.name !== "thumb")]), v(0.022, 0.004, 0.044));
  above.thumb = thumb(top, above, near([...open, ...handAt(low, below)]), v(0, -0.026, 0.036));
  return { middle: open, lower: handAt(low, below), upper: handAt(top, above), wrists: { middle: MIDDLE, lower: low, upper: top } };
}
