// Ein Zweig Thymian: dünner holziger Stiel, Blättchen paarweise über Kreuz, oben kleiner werdend, dazu trockene Blüten.
// Auch am Brief der kranken Mutter und am starken Heiltrank.
import { CatmullRomCurve3, Vector3, type BufferGeometry, type Mesh } from "three";
import { strand } from "../kit/cloth.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type Sprig = { stems: BufferGeometry[]; green: BufferGeometry[]; grey: BufferGeometry[]; bloom: BufferGeometry[] };
export type SprigOptions = { seed: string; /** Blattpaare */ pairs: number; /** Länge des größten Blatts */ leaf: number; stem: number; /** Ab hier trägt der Stiel Blätter, 0 bis 1 */ bare?: number; bloom?: number };
export const nothing = (): Sprig => ({ stems: [], green: [], grey: [], bloom: [] });

export function sprig(kit: Kit, path: readonly V3[], { seed, pairs, leaf, stem, bare = 0.1, bloom = 0 }: SprigOptions, into: Sprig = nothing()): Sprig {
  const random = kit.rng(seed), curve = new CatmullRomCurve3(path.map((p) => new Vector3(...p))), turn = random() * 3;
  into.stems.push(kit.tube(curve.getPoints(14).map((p): V3 => [p.x, p.y, p.z]), stem, { radial: 5, bend: 0, taper: (t) => 1 - 0.65 * t }));
  for (let i = 0; i < pairs; i++) {
    const t = Math.min(1, bare + ((1 - bare) * (i + 0.6 * random())) / (pairs - 0.4)), at = curve.getPointAt(t), along = curve.getTangentAt(t);
    const side = new Vector3(0.31, 0.2, 0.93).cross(along).normalize().applyAxisAngle(along, turn + i * 1.57 + (random() - 0.5) * 0.7);
    for (const s of [1, -1]) {
      const long = leaf * (1 - 0.5 * Math.max(0, t - 0.35)) * (0.75 + random() * 0.45), out = side.clone().multiplyScalar(s).addScaledVector(along, 0.35 + random() * 0.55).normalize();
      const mid = at.clone().addScaledVector(out, long * 0.5).addScaledVector(along, long * 0.1), tip = at.clone().addScaledVector(out, long).addScaledVector(along, long * (random() * 0.5 - 0.3));
      const face = along.clone().addScaledVector(out, -0.4).normalize();
      (random() < 0.28 ? into.grey : into.green).push(strand([at, mid, tip].map((p): V3 => [p.x, p.y, p.z]), { width: long * 0.42, thick: long * 0.13, face: [face.x, face.y, face.z], belly: 0.5, segments: 4, sides: 4 }));
    }
  }
  for (let i = 0; i < bloom; i++) {
    const at = curve.getPointAt(0.86 + 0.14 * random()), r = leaf * (0.2 + 0.1 * random()), off = (): number => (random() - 0.5) * leaf * 0.9;
    into.bloom.push(kit.place(kit.lathe([[0, -r], [r * 0.8, -r * 0.5], [r, r * 0.3], [0, r]], { segments: 6, bevel: 0, crease: 80 }), { at: [at.x + off(), at.y + off(), at.z + off()], rotate: [random() * 90, 0, random() * 90] }));
  }
  return into;
}

/** Gedämpfte Leuchtfarben sind hier nur Farbe: Olivgrün, staubiges Grün und verblichene Blüten kennt kein anderes Material. */
const TINTS = { green: ["leuchten-kristall", 0.05], grey: ["leuchten-gruen", 0.05], bloom: ["leuchten-violett", 0.07] } as const;
export function sprigMeshes(kit: Kit, all: Sprig): Mesh[] {
  const dyed = (["green", "grey", "bloom"] as const).filter((k) => all[k].length).map((k) => { const [material, glow] = TINTS[k], m = kit.mesh(kit.merge(...all[k]), material); m.userData.glow = glow; return m; });
  return [kit.mesh(kit.paint(kit.merge(...all.stems), { tone: 0.1, dirt: 0.4 }), "papier"), ...dyed];
}
