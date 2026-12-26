// Ein Baum als Bausatz: ein Gerüst aus Ästen (`grow`), darauf je Jahreszeit eine Hülle, die nur die Enden und Oberseiten der Äste
// kennt. Kein Teil von `kit`, sondern direkt einzubinden. Vorlage: `lehrgang-fenster/tree.ts`.
import { BufferAttribute, BufferGeometry, Vector3 } from "three";
import type { V3 } from "./solid.ts";
import type { Kit } from "./types.ts";

export type Limb = { points: V3[]; from: number; to: number; depth: number };
export type Tip = { at: V3; dir: V3 };
export type Skeleton = { limbs: Limb[]; tips: Tip[] };
export type Growth = {
  foot: V3; dir: V3; length: number; radius: number; seed: string;
  /** Wie oft sich ein Ast verzweigt */
  depth: number;
  /** Hält Äste aus Mauern und Fenstern: Ort hinein, erlaubter Ort heraus */
  keep: (p: Vector3) => Vector3;
};
type Shoot = { at: Vector3; dir: Vector3; length: number; radius: number; depth: number };

const STEPS = 6;
/** Verfolgt einen Ast: knorrig, zur Spitze hin nach oben, an jedem zweiten Knick treibt ein Zweig aus */
export function grow(kit: Kit, g: Growth): Skeleton {
  const random = kit.rng(g.seed), limbs: Limb[] = [], tips: Tip[] = [], jitter = (k: number) => new Vector3((random() - 0.5) * k * 0.8, (random() - 0.4) * k, (random() - 0.5) * k * 1.3);
  const shoot = ({ at, dir, length, radius, depth }: Shoot): void => {
    const p = g.keep(at.clone()), d = dir.clone().normalize(), points: V3[] = [[p.x, p.y, p.z]], end = radius * (depth === g.depth ? 0.42 : 0.22);
    for (let i = 1; i <= STEPS; i++) {
      d.add(jitter(depth === g.depth ? 0.18 : 0.42)).add(new Vector3(0, 0.05, 0)).normalize();
      p.addScaledVector(d, length / STEPS); g.keep(p); points.push([p.x, p.y, p.z]);
      const first = depth === g.depth ? 3 : 2;
      if (!depth || i < first) continue;
      const side = new Vector3().crossVectors(d, new Vector3(0.9, 0.2, 0.1)).normalize().multiplyScalar(i % 2 ? 1 : -1);
      shoot({ at: p.clone(), dir: d.clone().multiplyScalar(0.55).add(side).add(jitter(0.5)), length: length * (0.5 + random() * 0.24), radius: Math.max(0.004, (radius + ((end - radius) * i) / STEPS) * 0.6), depth: depth - 1 });
    }
    limbs.push({ points, from: radius, to: end, depth });
    if (depth < 2) tips.push(...points.slice(depth ? 4 : 2).map((q): Tip => ({ at: q, dir: [d.x, d.y, d.z] })));
  };
  shoot({ at: new Vector3(...g.foot), dir: new Vector3(...g.dir), length: g.length, radius: g.radius, depth: g.depth });
  return { limbs, tips };
}
/** Ort auf dem Stamm in dieser Höhe: Dort setzt man einen starken Ast an, sonst hinge er neben dem Baum. */
export function trunkAt({ limbs }: Skeleton, y: number): V3 {
  const { points } = limbs.at(-1)!, i = Math.max(1, points.findIndex((p) => p[1] > y)), [a, b] = [points[i - 1], points[i]], t = (y - a[1]) / (b[1] - a[1]);
  return [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t];
}
export const bark = (kit: Kit, { limbs }: Skeleton): BufferGeometry =>
  kit.merge(limbs.map(({ points, from, to, depth }) => kit.tube(points, from, { ...(depth > 1 ? { bend: 0.1, bendSegments: 2 } : {}), radial: depth > 2 ? 12 : depth > 1 ? 7 : depth ? 5 : 4, taper: (t) => 1 + (to / from - 1) * t })));

/** Farbe eines Blatts: `lit` 0 bis 1 sagt, wie viel Sonne hindurchscheint */
export type Tint = (random: () => number, at: V3) => readonly [number, number, number];
/** Sammelt Blätter, Blüten und Schnee als offene Flächen. Farben sind sRGB-Bytes (`bild`) oder Verdeckung, Abnutzung, Schmutz. */
export class Foliage {
  /** `inward`: Alles ist nur von −X aus zu sehen, etwa durch ein Fenster. Dann fehlen die Rückseiten, die man auch schräg nie sieht. */
  private readonly inward: boolean;
  constructor(inward = false) { this.inward = inward; }
  private points: number[] = []; private normals: number[] = []; private colors: number[] = []; private index: number[] = [];
  face(corners: readonly Vector3[], color: readonly [number, number, number], alpha: number, both = true): void {
    const n = new Vector3().crossVectors(corners[1].clone().sub(corners[0]), corners[2].clone().sub(corners[0])).normalize();
    for (const s of both ? [1, -1] : [1]) {
      if (this.inward && n.x * s > 0.72) continue;
      const k = this.points.length / 3;
      for (const c of corners) { this.points.push(c.x, c.y, c.z); this.normals.push(n.x * s, n.y * s, n.z * s); this.colors.push(...color.map((v) => Math.round(Math.min(255, Math.max(0, v)))), alpha); }
      for (let i = 1; i < corners.length - 1; i++) this.index.push(k, ...(s > 0 ? [k + i, k + i + 1] : [k + i + 1, k + i]));
    }
  }
  /** Blatt, am Stiel schmal, Fläche ungefähr quer zum Fenster, damit es auch von fern als Blatt zu lesen ist */
  leaf(at: V3, size: number, random: () => number, color: readonly [number, number, number], alpha: number): void {
    const along = new Vector3((random() - 0.5) * 0.7, random() * 1.5 - 1.1, random() * 2 - 1).normalize(), across = new Vector3().crossVectors(along, new Vector3(1, random() - 0.5, random() - 0.5)).normalize(), p = new Vector3(...at);
    const on = (l: number, w: number) => p.clone().addScaledVector(along, l * size).addScaledVector(across, w * size);
    this.face([on(0, 0), on(0.22, -0.24), on(0.55, -0.27), on(1, 0.03), on(0.6, 0.27), on(0.2, 0.22)], color, alpha);
  }
  done(): BufferGeometry {
    const g = new BufferGeometry(), n = this.points.length / 3;
    g.setAttribute("position", new BufferAttribute(Float32Array.from(this.points), 3));
    g.setAttribute("normal", new BufferAttribute(Float32Array.from(this.normals), 3));
    g.setAttribute("uv", new BufferAttribute(Float32Array.from({ length: n * 2 }, (_, i) => this.points[Math.floor(i / 2) * 3 + 1 + (i % 2)]), 2));
    g.setAttribute("color", new BufferAttribute(Uint8Array.from(this.colors), 4, true));
    g.setIndex(this.index);
    g.userData.painted = true;
    return g;
  }
}
/** Belaubte Äste: um jedes Ende ein Büschel. `share` ist der Anteil der Enden, die überhaupt etwas tragen. */
export function leaves(kit: Kit, { tips }: Skeleton, { seed, share, per, size, spread, tint, alpha = 0, inward = false }: { seed: string; share: number; per: number; size: number; spread: number; tint: Tint; alpha?: number; inward?: boolean }): BufferGeometry {
  const random = kit.rng(seed), out = new Foliage(inward), off = () => (random() - 0.5) * 2 * spread;
  for (const { at: [x, y, z] } of tips) {
    if (random() > share) continue;
    for (let i = 0; i < per; i++) { const at: V3 = [x + off(), y + off() * 0.8, z + off()]; out.leaf(at, size * (0.7 + random() * 0.6), random, tint(random, at), alpha); }
  }
  return out.done();
}
/** Schnee auf der Oberseite liegender Äste, dicker in den Mulden */
export function snowCaps(kit: Kit, { limbs }: Skeleton, light: readonly [number, number, number], shade: readonly [number, number, number]): BufferGeometry {
  const out = new Foliage();
  for (const { points, from, to, depth } of limbs) for (let i = 1; i < points.length; i++) {
    const a = new Vector3(...points[i - 1]), b = new Vector3(...points[i]), lie = Math.hypot(b.x - a.x, b.z - a.z) / a.distanceTo(b);
    if (lie < 0.35) continue;
    const r = Math.max(0.007, from + ((to - from) * i) / points.length), thick = (0.012 + 0.03 * kit.noise(a.z * 5, a.y * 5, i)) * (depth ? 1.2 : 0.8), across = new Vector3(b.z - a.z, 0, a.x - b.x).normalize().multiplyScalar(r * 1.25), up = (p: Vector3, h: number) => p.clone().setY(p.y + r * 0.35 + h);
    for (const s of [1, -1]) { const w = across.clone().multiplyScalar(s), low = [up(a, -r * 0.3).add(w), up(b, -r * 0.3).add(w)], high = [up(b, thick + r * 0.4), up(a, thick + r * 0.4)]; out.face([...low, ...high], s * w.x > 0 ? shade : light, 0); }
  }
  return out.done();
}
