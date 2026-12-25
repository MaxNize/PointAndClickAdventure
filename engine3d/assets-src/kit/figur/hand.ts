// Vitas Hände, neu geformt: schlanke Finger mit Gliedern, Kuppen und Nägeln, Handballen, Knöchel und Sehnen. Gelenke und Größe sind
// die der Vorlage. Gerechnet wird im Raum der Hand: Finger nach −y, Handfläche nach −x, Daumen nach +z (rechte Seite `_r`).
// Für die nächste Figur: Gelenke (`JOINTS`, Raum der Hand, in mm) aus der Bindehaltung ihrer Hand ablesen, Dicke der Finger in `THICK`,
// Handfläche in `palm`. Alles Übrige, auch Gewichte, Falten und Nägel, folgt daraus.
import { Matrix4, Vector3 } from "three";
import { FINGERS, type Side } from "../import/poseStage.ts";
import type { Source, SourcePart } from "../import/read.ts";
import { limbDistance, melt, skinOf, type Limb } from "./field.ts";

export type Finger = (typeof FINGERS)[number];
const mm = (x: number, y: number, z: number) => new Vector3(x, y, z).multiplyScalar(0.001), smooth = (a: number, b: number, t: number) => { const c = Math.min(1, Math.max(0, (t - a) / (b - a))); return c * c * (3 - 2 * c); };
/** Gelenke im Raum der Hand (rechts), danach die Kuppe */
export const JOINTS: Record<Finger, readonly [Vector3, Vector3, Vector3, Vector3]> = {
  thumb: [mm(-5, -11, 10.5), mm(-13, -27, 21.5), mm(-17, -41.5, 28.5), mm(-20, -53.8, 33.4)],
  index: [mm(-0.5, -47, 14.2), mm(-1.4, -66.1, 17.9), mm(-2, -79.4, 20.5), mm(-2.9, -93, 22.8)],
  middle: [mm(0.8, -49.5, 4.6), mm(-0.2, -71, 5.5), mm(-0.8, -85.9, 6.2), mm(-1.7, -100.8, 6.8)],
  ring: [mm(0.3, -47.5, -5), mm(-0.6, -67.4, -7.1), mm(-1.2, -81.3, -8.6), mm(-2.1, -95.2, -10.1)],
  pinky: [mm(-1.2, -43, -13.8), mm(-1.9, -57.9, -17.9), mm(-2.4, -68.5, -20.9), mm(-3.1, -80, -24)],
};
/** Radien an den Gelenken und an der Kuppe, in mm */
export const THICK: Record<Finger, readonly [number, number, number, number]> = { thumb: [8, 5.5, 4.8, 3.2], index: [5.5, 4.4, 3.8, 2.6], middle: [5.7, 4.5, 3.9, 2.7], ring: [5.4, 4.3, 3.7, 2.6], pinky: [4.8, 3.7, 3.2, 2.2] };
/** Rücken des Fingers: dort sitzt der Nagel */
const backOf = (f: Finger): Vector3 => (f === "thumb" ? new Vector3(-0.62, 0.24, 0.75) : new Vector3(1, 0, 0));

function fingerLimbs(f: Finger): Limb[] {
  const j = JOINTS[f], r = THICK[f].map((v) => v / 1000), back = backOf(f), out: Limb[] = [];
  for (let i = 0; i < 3; i++) {
    const a = j[i]!, b = j[i + 1]!, half = a.clone().lerp(b, 0.5), slim = (r[i]! + r[i + 1]!) * 0.5 * 0.965;
    out.push({ a, b: half, ra: r[i]!, rb: slim, k: i ? 0.0012 : 0.006 }, { a: half, b, ra: slim, rb: r[i + 1]!, k: 0.0014 });
  }
  // Fleisch auf der Innenseite: Kuppe und mittleres Glied sind dort voller
  const tip = j[2].clone().lerp(j[3], 0.62).addScaledVector(back, -0.0009), pad = j[1].clone().lerp(j[2], 0.5).addScaledVector(back, -0.0008), low = j[0].clone().lerp(j[1], 0.55).addScaledVector(back, -0.0012);
  for (const [at, size] of [[tip, r[3]! * 1.02], [pad, r[2]! * 1.02], [low, r[1]! * 1.05]] as const) out.push({ a: at, b: at.clone().add(j[2].clone().sub(j[1]).multiplyScalar(0.12)), ra: size, rb: size * 0.97, k: 0.003 });
  return out;
}
const palm: readonly Limb[] = [
  { a: mm(0, 26, 0), b: mm(0, 2, 0), ra: 0.0106, rb: 0.0104, k: 0.004 },
  ...([["index", 6, 6.6], ["middle", 2, 6.9], ["ring", -2.2, 6.6], ["pinky", -5.8, 5.9]] as const).map(([f, z, r]): Limb => ({ a: mm(0.4, 0, z), b: JOINTS[f][0].clone().add(mm(-0.6, 4, 0)), ra: 0.0082, rb: r / 1000, k: 0.008, flat: 1.1 })),
  // Kleinfingerballen, Daumenballen, Schwimmhaut zum Zeigefinger
  { a: mm(-4, -10, -9), b: mm(-3.4, -33, -13), ra: 0.0074, rb: 0.0062, k: 0.006 },
  { a: mm(-5, -8, 7), b: mm(-10.5, -24, 17), ra: 0.0088, rb: 0.0072, k: 0.008 },
  { a: mm(-5, -20, 14), b: mm(-3, -34, 14), ra: 0.0046, rb: 0.0042, k: 0.009 },
];
/** Knöchel und Sehnen auf dem Handrücken, nur ein Hauch */
const ridges: readonly Limb[] = (["index", "middle", "ring", "pinky"] as const).flatMap((f): Limb[] => {
  const knuckle = JOINTS[f][0], high = THICK[f][0] / 1000;
  return [{ a: knuckle.clone().add(mm(2.6, 1, 0)), b: knuckle.clone().add(mm(2.2, -2.5, 0)), ra: high * 0.72, rb: high * 0.7, k: 0.0024 },
    { a: knuckle.clone().add(mm(4.1, 7, 0)), b: mm(5.6, -14, knuckle.z * 550), ra: 0.0015, rb: 0.001, k: 0.005 }];
});

const crease = (d: number, width: number) => Math.exp(-((d / width) ** 2));
/** Falten an den Gelenken und der Nagel als flache Höhe (negativ: hinein) */
function detail(f: Finger, p: Vector3): number {
  const j = JOINTS[f], back = backOf(f), r = THICK[f]; let h = 0;
  for (const i of [1, 2] as const) {
    const along = j[i]!.clone().sub(j[i - 1]!).normalize(), off = p.clone().sub(j[i]!), s = off.dot(along), side = off.addScaledVector(along, -s).normalize().dot(back), top = smooth(0.25, 0.8, side), under = smooth(0.2, 0.8, -side);
    h -= 0.00026 * top * (crease(s, 0.0008) + 0.6 * crease(s - 0.0019, 0.0007) + 0.6 * crease(s + 0.0019, 0.0007)) + 0.00045 * under * crease(s, 0.0009);
  }
  const dir = j[3].clone().sub(j[2]).normalize(), up = back.clone().addScaledVector(dir, -back.dot(dir)).normalize(), side = new Vector3().crossVectors(dir, up), root = j[2].clone().lerp(j[3], 0.46), off = p.clone().sub(root), s = off.dot(dir), w = off.dot(side), wide = r[3]! * 0.0009, long = r[3]! * 0.0027;
  if (off.dot(up) < 0) return h;
  // Nagel: flache Platte mit einer Rinne ringsum
  const inside = Math.max(Math.abs(w) - wide * (1 - 0.18 * smooth(0, long, s)), -s - 0.0002 + (w / wide) ** 2 * 0.0011, s - long);
  return h - 0.00034 * crease(inside, 0.00065) + 0.00012 * smooth(0.0002, -0.0006, inside);
}

/** Anteile der Gelenke an einem Punkt: Hand, dann die drei Glieder des Fingers, in dem er liegt */
export function shares(p: Vector3): { finger: Finger; hand: number; bones: [number, number, number] } {
  let finger: Finger = "middle", near = 9, rest = 9;
  for (const f of FINGERS) { const d = Math.min(...[0, 1, 2].map((i) => limbDistance({ a: JOINTS[f][i]!, b: JOINTS[f][i + 1]!, ra: THICK[f][i]! / 1000, rb: THICK[f][i + 1]! / 1000, k: 1 }, p))); if (d < near) { rest = near; near = d; finger = f; } else rest = Math.min(rest, d); }
  const j = JOINTS[finger], thumb = finger === "thumb", dir = (i: number) => j[i + 1]!.clone().sub(j[i]!).normalize(), past = (i: number) => p.clone().sub(j[i]!).dot(i ? dir(i - 1).add(dir(i)).normalize() : dir(0));
  const own = thumb ? smooth(0.0065, 0.0005, near) : smooth(-0.0005, 0.002, rest - near), a = (thumb ? smooth(-0.004, 0.013, past(0)) : smooth(-0.0055, 0.0055, past(0))) * (thumb ? own : 0.5 + 0.5 * own), b = smooth(-0.0042, 0.0042, past(1)), c = smooth(-0.0036, 0.0036, past(2));
  return { finger, hand: 1 - a, bones: [a * (1 - b), a * b * (1 - c), a * b * c] };
}

type Shaped = { p: Vector3; n: Vector3; /** Lage und Normale samt Falten und Nagel */ at: Vector3; bent: Vector3; share: ReturnType<typeof shares> };
function shapeOne(): { points: Shaped[]; index: number[] } {
  const field = melt([...palm, ...FINGERS.flatMap(fingerLimbs), ...ridges]), { points, normals, index } = skinOf(field, mm(-30, -106, -34), mm(18, 25, 42), 0.00085), step = 0.0003;
  return { index, points: points.map((p, i) => {
    const n = normals[i]!, share = shares(p);
    if (share.hand >= 0.6) return { p, n, at: p, bent: n, share };
    const high = (d: Vector3, s: number) => detail(share.finger, p.clone().addScaledVector(d, s * step)), slope = (d: Vector3) => (high(d, 1) - high(d, -1)) / (2 * step), t = new Vector3(0, 0, 1).cross(n).normalize(), b = new Vector3().crossVectors(n, t);
    return { p, n, share, at: p.clone().addScaledVector(n, detail(share.finger, p)), bent: n.clone().addScaledVector(t, -slope(t)).addScaledVector(b, -slope(b)).normalize() };
  }) };
}
/** Die vier stärksten Gelenke eines Punkts, zusammen 1. Hinter dem Handgelenk geht die Hand in den Unterarm über. */
function weightsOf({ p, share: { finger, hand, bones } }: Shaped, side: Side, id: (n: string) => number): [number, number][] {
  const fore = smooth(0.002, 0.022, p.y), all = [[id(`hand_${side}`), hand * (1 - fore)], [id(`forearm_${side}`), hand * fore], ...bones.map((w, i) => [id(`${finger}_${side}_${i}`), w])] as [number, number][];
  const best = all.sort((x, y) => y[1] - x[1]).slice(0, 4), sum = best.reduce((s, [, w]) => s + w, 0);
  return best.map(([j, w]) => (w > 0 ? [j, w / sum] : [0, 0]));
}

/** Beide Hände als ein Teil in der Bindehaltung. Farbe wie die alte Haut, an den Kuppen eine Spur wärmer. */
export function shapeHands(source: Source, old: SourcePart): SourcePart {
  const { points, index } = shapeOne(), count = old.color.length / 3, tone = [0, 1, 2].map((k) => old.color.reduce((s, v, i) => (i % 3 === k ? s + v : s), 0) / count) as [number, number, number];
  const names = source.bones.map((b) => b.name), id = (n: string) => names.indexOf(n), out = { position: [] as number[], normal: [] as number[], uv: [] as number[], color: [] as number[], joint: [] as number[], weight: [] as number[], index: [] as number[] };
  for (const side of ["r", "l"] as Side[]) {
    const base = out.position.length / 3, flip = side === "r" ? 1 : -1, toBind = new Matrix4().copy(source.inverses[id(`hand_${side}`)]!).invert(), mirror = new Vector3(flip, 1, 1);
    for (const shaped of points) {
      const { p, at, bent, share } = shaped, warm = 1 - 0.07 * smooth(0.5, 1, share.bones[2]);
      out.uv.push(p.z, p.y); out.color.push(tone[0], tone[1] * warm, tone[2] * warm);
      for (const [j, w] of weightsOf(shaped, side, id)) { out.joint.push(j); out.weight.push(w); }
      out.position.push(...at.clone().multiply(mirror).applyMatrix4(toBind).toArray()); out.normal.push(...bent.clone().multiply(mirror).transformDirection(toBind).toArray());
    }
    for (let t = 0; t < index.length; t += 3) { const [a, b, c] = [index[t]!, index[t + 1]!, index[t + 2]!]; out.index.push(base + a, ...(flip > 0 ? [base + b, base + c] : [base + c, base + b])); }
  }
  const f = (list: number[]) => Float32Array.from(list);
  return { name: "haut", position: f(out.position), normal: f(out.normal), uv: f(out.uv), color: f(out.color), weight: f(out.weight), joint: Uint16Array.from(out.joint), index: Uint32Array.from(out.index) };
}
