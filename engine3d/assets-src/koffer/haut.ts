// Die Haut von Vitas Koffer: altes Leder, prall über Holz gezogen, mit Dellen, angestoßenen Kanten und Abrieb.
// Alle Orte in Metern um die Mitte des Koffers, x quer, y hoch, z nach vorn.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const W = 0.72, H = 0.42, D = 0.23, FACE = D / 2;
/** Mitte der beiden Riemen */
export const STRAPS = [-0.2, 0.2] as const;
/** Narben im Leder sind überall gleich groß. Auf einem Koffer, den man nah sieht, wirkten sie wie Krepppapier. */
export const GRAIN = 2.2;

const clamp = (v: number) => Math.min(1, Math.max(0, v));
const near = (d: number, r: number) => { const t = clamp(1 - Math.abs(d) / r); return t * t * (3 - 2 * t); };

/** Dellen in den großen Seiten: Ort, halbe Breite und Höhe, Tiefe, Drehung in Grad. Vorn und hinten. */
type Dent = readonly [x: number, y: number, rx: number, ry: number, depth: number, turn: number];
const DENTS: Record<1 | -1, readonly Dent[]> = {
  1: [[0.285, -0.055, 0.036, 0.062, 0.015, -18], [-0.285, 0.075, 0.032, 0.055, 0.011, 24], [0.075, -0.115, 0.062, 0.03, 0.013, 14], [-0.1, 0.115, 0.05, 0.022, 0.006, -20], [0.09, 0.04, 0.03, 0.045, 0.005, 35]],
  [-1]: [[-0.1, 0.05, 0.075, 0.05, 0.014, 15], [0.29, 0.09, 0.034, 0.055, 0.011, 0], [-0.29, -0.09, 0.034, 0.045, 0.012, -20]],
};
/** Stöße auf die Kanten: Ort, Reichweite, Tiefe */
const KNOCKS: readonly (readonly [at: V3, reach: number, depth: number])[] = [
  [[0.075, H / 2, FACE], 0.045, 0.005], [[-0.115, H / 2, FACE], 0.03, 0.003], [[-0.05, -H / 2, FACE], 0.05, 0.005], [[W / 2, -0.03, FACE], 0.045, 0.006], [[-W / 2, 0.05, FACE], 0.04, 0.005],
  [[-0.06, H / 2, -FACE], 0.05, 0.005], [[W / 2, 0.02, -FACE], 0.05, 0.006], [[-W / 2, -0.03, -FACE], 0.045, 0.005],
];

/** 0 mitten in einer Fläche, 1 mitten in der Delle */
function dented(x: number, y: number, side: 1 | -1): { deep: number; share: number } {
  let deep = 0, share = 0;
  for (const [cx, cy, rx, ry, depth, turn] of DENTS[side]) {
    const c = Math.cos((turn * Math.PI) / 180), s = Math.sin((turn * Math.PI) / 180), dx = x - cx, dy = y - cy, k = Math.exp(-(((dx * c + dy * s) / rx) ** 2) - ((dy * c - dx * s) / ry) ** 2);
    deep += depth * k; share = Math.max(share, k);
  }
  return { deep, share };
}

/** Wie weit die große Seite an dieser Stelle vor der ebenen Fläche steht. Was darauf sitzt, fragt hier nach. */
export function swell(kit: Kit, x: number, y: number, side: 1 | -1 = 1): number {
  const inside = clamp(1 - (x / (W / 2)) ** 4) * clamp(1 - (y / (H / 2)) ** 4), wave = 0.008 * (kit.noise(x * 6, y * 6, side + 3) - 0.5) + 0.004 * (kit.noise(x * 15, y * 15, side + 20) - 0.5);
  const out = inside * (0.009 + wave - dented(x, y, side).deep), strap = Math.max(...STRAPS.map((at) => near(x - at, 0.045)));
  // Die Riemen drücken sich ein, sonst stäche das Leder hindurch.
  return out + (Math.min(out, 0.0075) - out) * Math.min(1, strap * 1.6);
}

function shape(kit: Kit, g: BufferGeometry): BufferGeometry {
  return kit.deform(g, (p) => {
    const side = p.z > 0 ? 1 : -1, face = near(Math.abs(p.z) - FACE, 0.03), { x, y, z } = p;
    p.z += side * face * swell(kit, x, y, side);
    // Deckel, Boden und Enden sinken nur ein, Nahtleiste und Griffhalter behalten so ihren Halt.
    const open = near(z / FACE, 1), rest = 1 - near(Math.abs(x) - 0.075, 0.03);
    p.y -= Math.sign(y) * near(Math.abs(y) - H / 2, 0.02) * rest * 0.0017 * kit.noise(x * 9, z * 12, side + 9);
    p.x -= Math.sign(x) * near(Math.abs(x) - W / 2, 0.02) * open * 0.005 * kit.noise(y * 9, z * 9, 31);
    for (const [[a, b, c], reach, depth] of KNOCKS) {
      const k = depth * near(Math.hypot(x - a, y - b, z - c), reach) / Math.SQRT2;
      if (k && Math.abs(a) === W / 2) p.x -= Math.sign(a) * k; else if (k) p.y -= Math.sign(b) * k;
      p.z -= Math.sign(c) * k;
    }
  }, { crease: 70 });
}

/** Abstand zur nächsten Außenkante des Koffers */
function toEdge([x, y, z]: V3): number {
  return [W / 2 - Math.abs(x), H / 2 - Math.abs(y), FACE - Math.abs(z)].map(Math.abs).sort((a, b) => a - b)[1]!;
}

function age(kit: Kit, g: BufferGeometry): BufferGeometry {
  const { noise } = kit, sideOf = (z: number) => (z > 0 ? 1 : -1);
  // Nur der Schmutz: Die Abnutzung aus der Krümmung liefe an der runden Kante als gerade Streifen entlang.
  kit.paintWear(kit.paint(g, { tone: 0.12 }), { amount: 0, dirt: 0.5, radius: 0.03 });
  // Flecken von Jahren: Nässe, Handfett, Sonne
  kit.paint(g, { tone: 0.42, where: ([x, y, z]) => clamp((noise(x * 7, y * 7, z * 5 + 4) - 0.5) * 2.2) });
  kit.paint(g, { tone: -0.35, where: ([x, y, z]) => clamp((noise(x * 6, y * 8, z * 5 + 40) - 0.55) * 2.4) });
  // Abrieb: Kanten durchgehend, auf den Flächen Schrammen und was beim Tragen am Rock streift
  kit.paint(g, { wear: 0.5, where: ([x, y]) => clamp(noise(x * 26, y * 5, 7) - 0.62) * 2.4 });
  kit.paint(g, { wear: 0.85, tone: 0.25, where: (p) => near(toEdge(p), 0.019) * clamp(2.6 * noise(p[0] * 11, p[1] * 11, p[2] * 11 + 6) - 0.25) });
  // In den Dellen sammelt sich Schmutz, ihr Rand ist blank gerieben
  kit.paint(g, { dirt: 0.5, tone: -0.3, where: ([x, y, z]) => near(Math.abs(z) - FACE, 0.03) * clamp(dented(x, y, sideOf(z)).share * 1.4 - 0.6) });
  return kit.paint(g, { tone: -0.5, dirt: 0.5, where: ([x, y]) => clamp(1 - (y + H / 2) / 0.11) * (0.4 + 0.8 * noise(x * 9, y * 12, 2)) });
}

/** Zwei Schalen, dazwischen die Fuge. Die vordere ist der Deckel. */
export function shells(kit: Kit): BufferGeometry[] {
  return [1, -1].map((s) => {
    const deep = s > 0 ? D * 0.34 : D * 0.66 - 0.004, z = s * (FACE - deep / 2);
    return age(kit, shape(kit, kit.place(kit.refine(kit.bevelBox(W, H, deep, { bevel: 0.022, segments: 4 }), 0.026), { at: [0, 0, z] })));
  });
}
