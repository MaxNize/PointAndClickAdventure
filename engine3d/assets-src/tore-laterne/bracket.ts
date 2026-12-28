// Geschmiedeter Wandarm für Laterne und Glocke: Schild an der Mauer, Arm nach vorn, darunter eine Ranke als Strebe. Dazu die Eiszapfen, die
// an allem hängen, was hier draußen aus Eisen ist.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import type { Kit, V3 } from "../kit/index.ts";

/** Unterkante des Arms bei `y`, Mitte bei x 0, er reicht bis `reach` vor die Mauer. */
export function bracket(kit: Kit, y: number, reach: number, drop = 0.3): BufferGeometry {
  const top = y + 0.017, plate = kit.place(kit.extrude(kit.curve([[0, 0.1], [0.05, 0.055], [0.036, 0], [0.036, -drop], [0.05, -drop - 0.05], [0, -drop - 0.12], [-0.05, -drop - 0.05], [-0.036, -drop], [-0.036, 0], [-0.05, 0.055], [0, 0.1]], 4), { depth: 0.02, bevel: 0.005, segments: 1, rim: 0 }), { at: [0, top, 0.02] });
  const arm = kit.place(kit.bevelBox(0.034, 0.034, reach, { bevel: 0.006, segments: 1, rim: 0 }), { at: [0, top, reach / 2 + 0.03] });
  // Die Ranke rollt sich an beiden Enden ein, einmal nach oben unter den Arm, einmal an der Wand.
  const curl = (cz: number, cy: number, r: number, from: number, turns: number): V3[] => Array.from({ length: 15 }, (_, i) => { const t = i / 14, a = from + turns * 2 * Math.PI * t, q = r * (1 - 0.72 * t); return [0, cy + q * Math.sin(a), cz + q * Math.cos(a)]; });
  const wall = curl(0.105, top - drop + 0.035, 0.05, -0.4, 1.15).reverse(), front = curl(reach * 0.7, top - 0.085, 0.056, 2.6, -1.1);
  const vine = kit.tube([...wall, [0, top - drop * 0.52, 0.03 + reach * 0.36], ...front], 0.0105, { radial: 7, taper: (t: number) => 0.62 + 0.75 * Math.sin(Math.PI * t) });
  const knob = kit.place(kit.lathe([[0, 0], [0.021, 0.004], [0.026, 0.02], [0.018, 0.036], [0, 0.046]], { segments: 12, bevel: 0 }), { at: [0, top, reach + 0.026], rotate: [90, 0, 0] });
  return cast(kit.merge(plate, arm, vine, knob, kit.rivets([[0, top + 0.05, 0.04], [0, top - drop - 0.05, 0.04]], { radius: 0.011, segments: 8 })), { wear: 0.6, dirt: 0.4 });
}

/** Eiszapfen: Ort des Ansatzes, Länge, Dicke. Jeder hat eigene Ringe und hängt ein wenig schief. */
export type Icicle = readonly [at: V3, length: number, radius: number];
export function icicles(kit: Kit, list: readonly Icicle[], seed: string): BufferGeometry {
  const roll = kit.rng(seed);
  const all = list.map(([at, long, r]) => {
    const n = 6, rings = Array.from({ length: n }, (_, i): [number, number] => { const t = i / n; return [r * (1 - t) ** 0.8 * (0.82 + 0.34 * roll()), -long * t]; });
    const g = kit.lathe([[0, -long], ...rings.reverse(), [r * 1.15, 0.006], [0, 0.006]], { segments: 7, bevel: 0, crease: 80 });
    return kit.place(g, { at, rotate: [4 * (roll() - 0.5), 0, 5 * (roll() - 0.5)] });
  });
  const g = kit.paint(kit.merge(...all), { tone: 0.6 });
  g.userData.painted = true;
  return g;
}
