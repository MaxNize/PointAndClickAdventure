// Efeu an den Toren: Polster aus zwei Lagen, unten fast schwarze große Blätter, darüber hängende im Licht, und Ranken, die über Kanten fallen.
import { type BufferGeometry, Vector3 } from "three";
import type { Kit } from "../kit/index.ts";
import { DEEP, Greens, type Layers, type Leaf, LEAF, LIT, mix, type Rgb, RIM, SHADE, type Tones } from "./leaf.ts";
import { light } from "./light.ts";
import { PATCHES, type Patch, PIER_FRONT, PIER_SIDE, type Tendril, TENDRILS } from "./plan.ts";

const clamp = (v: number): number => Math.min(1, Math.max(0, v));
/** Wie weit innen ein Punkt im Polster liegt: 1 auf dem Zug, 0 am Rand, darunter draußen */
export function inside({ path }: Patch, u: number, v: number): number {
  let best = -Infinity;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!], [du, dv] = [b[0] - a[0], b[1] - a[1]], t = clamp(((u - a[0]) * du + (v - a[1]) * dv) / (du * du + dv * dv)), wide = a[2] + (b[2] - a[2]) * t;
    best = Math.max(best, 1 - Math.hypot(a[0] + du * t - u, a[1] + dv * t - v) / wide);
  }
  return best;
}

/** Farben eines Blatts: `lit` 0 bis 1 ist das Licht am Ort, `own` der eigene Zufall */
export function tones(lit: number, own: number, rim: number): Tones {
  const face: Rgb = mix(mix(DEEP, SHADE, lit * 1.6), mix(LEAF, LIT, own * 0.5), lit * (0.45 + 0.6 * own));
  return [mix(face, DEEP, 0.45), face, mix(face, RIM, rim)];
}

/** Setzt ein Blatt: dunkel in die Grundlage, und trifft es das Licht, noch einmal hell knapp davor */
function set({ base, sun }: Layers, leaf: Omit<Leaf, "tones">, lit: number, random: () => number, share: number): void {
  const own = random(), rim = random();
  base.leaf({ ...leaf, tones: tones(lit * 0.5, own, 0.05 + 0.08 * rim) });
  if (random() < share) sun.leaf({ ...leaf, at: leaf.at.clone().addScaledVector(leaf.out.clone().normalize(), 0.012), size: leaf.size * 1.04, tones: tones(Math.min(1, lit * 1.15), own, 0.16 + 0.42 * rim ** 2.5) });
}

/** Das Rechteck, in dem ein Polster liegt. An der Torwand und den Seiten endet es unter der Mauerkrone, am Pfeiler darf es höher. */
function extent({ wall, path }: Patch): { u: [number, number]; v: [number, number] } {
  const [us, vs] = [0, 1].map((k) => path.map((p) => p[k]!)) as [number[], number[]], wide = Math.max(...path.map((p) => p[2])), pier = wall === PIER_FRONT || wall === PIER_SIDE;
  return { u: [Math.min(...us) - wide, Math.max(...us) + wide], v: [Math.min(...vs), Math.min(4.66 + (pier ? 0.8 : 0), Math.max(...vs) + wide)] };
}

/** Eine Lage Blätter: 0 liegt groß und fast schwarz an der Wand, 1 hängt davor im Licht */
function layer(kit: Kit, out: Layers, one: Patch, top: boolean, random: () => number): void {
  const { wall, thick, from = -1 } = one, normal = new Vector3(...wall.out), side = new Vector3().crossVectors(new Vector3(0, 1, 0), normal), { u: [u0, u1], v: [v0, v1] } = extent(one), step = top ? 0.082 : 0.115, [edge, start] = top ? [0.06, from + 0.05] : [0.16, from + 0.09];
  const leaf = (pu: number, pv: number, deep: number): void => {
    const own = random(), turn = (random() - 0.5) * 1.7, tilt = 0.3 + 0.5 * random();
    if (deep < edge || pv < 0.02 || pu < start) return;
    // Büschel im Licht, dazwischen dunkle Mulden: Ohne sie sähe das Polster aus wie eine Tapete.
    const clump = clamp(2.2 * kit.noise(pu * 2.6, pv * 2.6, 11, 4) - 0.55), lift = top ? 0.03 + (thick - 0.06) * clamp(deep * 1.3) * (0.55 + 0.45 * own) : 0.012;
    const at = new Vector3(...wall.at(pu, pv, lift)), lit = light(at.x, at.y, at.z) * (0.35 + 0.45 * clump + 0.3 * own);
    const along = new Vector3(0, -1, 0).addScaledVector(side, turn).addScaledVector(normal, top ? 0.22 : 0.02), up = normal.clone().addScaledVector(side, (random() - 0.5) * 0.7).add(new Vector3(0, tilt, 0));
    if (top) set(out, { at, along, out: up, size: 0.105 + 0.06 * own * clamp(0.5 + deep) }, lit, random, 0.12 + 0.62 * clump);
    else out.base.leaf({ at, along, out: normal, size: 0.2, tones: [DEEP, DEEP, mix(DEEP, SHADE, 0.4)] });
  };
  for (let v = v0; v < v1; v += step) for (let u = u0; u < u1; u += step) {
    const pu = u + (random() - 0.5) * step, pv = v + (random() - 0.5) * step;
    leaf(pu, pv, inside(one, pu, pv) + 1.5 * (kit.noise(pu * 1.9, pv * 1.9, 7, 3) - 0.5));
  }
}

function patch(kit: Kit, out: Layers, one: Patch): void {
  const random = kit.rng(`efeu-${one.name}`);
  for (const top of [false, true]) layer(kit, out, one, top, random);
}

/** Verlauf einer Ranke, von der Kante nach unten, leicht pendelnd */
function hang(kit: Kit, { from, long, out }: Tendril, k: number): Vector3[] {
  const steps = Math.max(4, Math.round(long / 0.06));
  return Array.from({ length: steps + 1 }, (_, i) => { const s = (long * i) / steps, sway = 0.1 * (kit.noise(s * 1.6, k * 3.1, 2, 5) - 0.5) * Math.min(1, s * 3); return new Vector3(from[0] + sway * out[2] * 2, from[1] - s, from[2] - 0.05 * Math.min(1, s * 2) + sway * 0.3); });
}

function tendril(kit: Kit, out: Layers, one: Tendril, k: number): void {
  const random = kit.rng(`ranke-${k}`), path = hang(kit, one, k), normal = new Vector3(...one.out), behind = one.from[2] < 0;
  path.forEach((p, i) => {
    const t = i / (path.length - 1), size = (0.135 - 0.06 * t) * (0.6 + 0.65 * random());
    // Ungleich dicht und ungleich groß: Paarweise gereiht sähe die Ranke aus wie eine Feder.
    for (const s of t < 0.2 ? [-1, 0.2, 1] : random() < 0.42 ? [-1, 1] : [random() < 0.5 ? 1 : -1]) {
      const own = random(), lit = light(p.x, p.y, p.z) * (0.5 + 0.5 * own), along = new Vector3(s * (0.3 + 1.1 * random()), -0.55 - 0.7 * random(), 0.15), up = normal.clone().add(new Vector3((random() - 0.5) * 0.9, 0.15 + 0.4 * random(), 0));
      // Im Tor steht der Himmel dahinter: Die Blätter sind dunkel, nur ihr Rand glüht.
      const at = p.clone().add(new Vector3(s * 0.015, 0.03 * (random() - 0.5), 0.015));
      if (behind) out.base.leaf({ at, along, out: up, size, both: true, tones: [DEEP, mix(DEEP, SHADE, 0.7), mix(SHADE, RIM, 0.12 + 0.4 * own)] });
      else set(out, { at, along, out: up, size }, lit, random, 0.5);
    }
  });
}

export function ivy(kit: Kit, out: Layers): void {
  for (const one of PATCHES) patch(kit, out, one);
  TENDRILS.forEach((one, k) => tendril(kit, out, one, k));
}
/** Stiele der Ranken */
export function stems(kit: Kit): BufferGeometry {
  return kit.merge(TENDRILS.map((one, k) => kit.tube(hang(kit, one, k).map((p) => [p.x, p.y, p.z] as [number, number, number]), 0.006, { radial: 4, taper: (t) => 1 - 0.6 * t })));
}
/** Dunkle Zwillinge der Ranken im Tor: `bild` wirft keinen Schatten, nur sie zeichnen welchen in den Lichtfleck. */
export function shades(kit: Kit): BufferGeometry {
  const out = new Greens(1), random = kit.rng("ranken-schatten");
  TENDRILS.forEach((one, k) => { if (one.from[2] < 0) hang(kit, one, k).forEach((p, i) => out.leaf({ at: p.clone().add(new Vector3(0, 0, -0.03)), along: new Vector3(i % 2 ? 1 : -1, -1, 0), out: new Vector3(0, 0.3, 1), size: 0.1 + 0.04 * random(), both: true, tones: [[255, 40, 40], [255, 40, 40], [255, 40, 40]] })); });
  return out.done();
}
