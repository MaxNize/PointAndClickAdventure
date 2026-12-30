// Dünne Schicht auf einer Fläche: Staub auf Holz und Stein. Wo `amount` durch null geht, liegt ihr Rand. Er schneidet quer durch die Maschen,
// deshalb ist er glatt, und taucht etwas unter die Fläche.
import type { BufferGeometry } from "three";
import { finish } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type Field = (x: number, z: number) => number;
export type Film = { size: readonly [number, number]; step: number; /** Höhe der Fläche darunter */ ground: Field; /** Dicke der Schicht, sobald `amount` über 0,4 liegt */ high: number; /** −1 nichts, 0 Rand, 1 volle Schicht */ amount: Field };
export const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

const UNDER = 0.0008;
export function film({ size: [w, d], step, ground, high, amount }: Film): BufferGeometry {
  const nx = Math.round(w / step), nz = Math.round(d / step), points: number[] = [], index: number[] = [], much: number[] = [], cuts = new Map<string, number>();
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const x = (i / nx - 0.5) * w, z = (j / nz - 0.5) * d, a = Math.max(-1, Math.min(1, amount(x, z)));
    points.push(x, ground(x, z) - UNDER + (high + UNDER) * Math.min(1, 2.5 * Math.max(0, a)), z); much.push(a);
  }
  const cut = (p: number, q: number): number => {
    const key = p < q ? `${p}-${q}` : `${q}-${p}`, t = much[p]! / (much[p]! - much[q]!), known = cuts.get(key);
    if (known !== undefined) return known;
    const x = points[p * 3]! + (points[q * 3]! - points[p * 3]!) * t, z = points[p * 3 + 2]! + (points[q * 3 + 2]! - points[p * 3 + 2]!) * t;
    cuts.set(key, points.push(x, ground(x, z) - UNDER, z) / 3 - 1);
    return cuts.get(key)!;
  };
  const add = (corners: readonly number[]) => {
    const kept = corners.flatMap((p, k) => { const q = corners[(k + 1) % 3]!, inside = much[p]! > 0; return [...(inside ? [p] : []), ...(inside !== much[q]! > 0 ? [cut(p, q)] : [])]; });
    for (let k = 2; k < kept.length; k++) index.push(kept[0]!, kept[k - 1]!, kept[k]!);
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; add([a, b, a + 1]); add([a + 1, b, b + 1]); }
  return finish({ points, index }, { crease: 80 });
}

/** Staub: heller Kalk auf Stein, in Flocken ungleich dick */
export function dust(kit: Kit, spec: Film, seed: number): BufferGeometry {
  const g = film(spec);
  kit.paint(g, { dirt: 0.95, tone: 0.2 }); kit.paint(g, { dirt: 0.55, where: ([x, , z]) => 0.7 * smooth(0.45, 0.75, kit.noise(x * 26, z * 26, seed)) });
  g.userData.painted = true;
  return g;
}
/** Zerfranster äußerer Rand einer Staubfläche mit runden Ecken: innen 1, zum Rand hin in Inseln aufgelöst */
export const ragged = (kit: Kit, [w, d]: readonly [number, number], fade: number, seed: number): Field => (x, z) => {
  const near = (Math.min(w, d) / 2) * (1 - Math.cbrt(Math.abs((2 * x) / w) ** 3 + Math.abs((2 * z) / d) ** 3));
  return 2.7 * smooth(0, fade, near) - 0.25 - 1.5 * kit.noise(x * 120, z * 120, seed) - 0.8 * kit.noise(x * 24, z * 24, seed + 1);
};
