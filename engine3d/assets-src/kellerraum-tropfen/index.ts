// Schlammspur auf dem Boden, 1,6 m lang, von links hinten zum Becken. Jeder Tropfen ist in Laufrichtung gezogen: hinten ein dünner Schwanz,
// vorn Spritzer. Zum Becken hin stehen sie dichter. Ursprung: auf dem Boden bei 2,6 / 1,5 m, das Becken liegt bei +X.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { noise } from "../kit/paint.ts";
import { finish, type Soup, type V2 } from "../kit/solid.ts";
import { MUD, muddy } from "../kellerraum-becken/mud.ts";

const FROM: V2 = [-1.05, -0.1], TO: V2 = [0.45, 0.32], AROUND = 14;
/** Umriss eines Tropfens in Laufrichtung (+u): Schwanz hinten, vorn zwei bis vier Finger */
const outline = (a: number, seed: number, drawn: number) => {
  const ahead = Math.max(0, Math.cos(a)), behind = Math.max(0, -Math.cos(a));
  return 1 + drawn * behind ** 5 * 1.6 + ahead * 0.55 * Math.max(0, noise(a * 2.6 + 9, seed, 0, 5) - 0.45) * 3 + (noise(Math.cos(a) * 2, Math.sin(a) * 2, seed, 6) - 0.5) * 0.5;
};
function splat([x, z]: V2, turn: number, r: number, seed: number, drawn = 1): BufferGeometry {
  const soup: Soup = { points: [x, Math.min(0.005, r * 0.11), z], index: [] }, rings: V2[] = [[0.6, 0.85], [0.9, 0.5], [1, -0.06]];
  for (const [far, high] of rings) for (let i = 0; i < AROUND; i++) {
    const a = (i / AROUND) * 2 * Math.PI, d = r * far * outline(a, seed, drawn), u = Math.cos(a) * d, v = Math.sin(a) * d;
    soup.points.push(x + Math.cos(turn) * u - Math.sin(turn) * v, Math.min(0.005, r * 0.11) * high + 0.0006, z + Math.sin(turn) * u + Math.cos(turn) * v);
  }
  for (let i = 0; i < AROUND; i++) {
    const next = (i + 1) % AROUND, at = (ring: number, k: number) => 1 + ring * AROUND + k;
    soup.index.push(0, at(0, next), at(0, i));
    for (const k of [0, 1]) soup.index.push(at(k, i), at(k, next), at(k + 1, i), at(k, next), at(k + 1, next), at(k + 1, i));
  }
  return finish(soup, { crease: 85 });
}

export default defineAsset({
  id: "kellerraum-tropfen",
  budget: { triangles: 5000, size: [1.7, 0.01, 0.6], tolerance: 0.12 },
  build(kit) {
    kit.ambient(false);
    const dice = kit.rng("spur"), turn = Math.atan2(TO[1] - FROM[1], TO[0] - FROM[0]), drops: BufferGeometry[] = [];
    for (let i = 0; i < 19; i++) {
      // Nicht gleichmäßig: zwei nebeneinander, dann eine Lücke
      const t = (i / 18) ** 0.8, side = (i % 2 ? 1 : -1) * (0.035 + dice() * 0.05), x = FROM[0] + (TO[0] - FROM[0]) * t + dice() * 0.03, z = FROM[1] + (TO[1] - FROM[1]) * t + side, r = (0.013 + 0.026 * dice() ** 1.6) * (0.8 + 0.5 * t);
      drops.push(splat([x, z], turn + (dice() - 0.5) * 0.3, r, i, 0.5 + dice()));
      for (let k = 0; k < (r > 0.022 ? 3 : 1); k++) { const far = r * (2 + dice() * 1.6), way = turn + (dice() - 0.5) * 1.1; drops.push(splat([x + Math.cos(way) * far, z + Math.sin(way) * far], way, r * (0.14 + 0.16 * dice()), i + 40 + k, 0.4)); }
    }
    // Zwei breite Wischer, wo etwas aufgesetzt hat
    for (const [t, side, r] of [[0.33, 0.01, 0.034], [0.86, -0.015, 0.046]]) drops.push(splat([FROM[0] + (TO[0] - FROM[0]) * t, FROM[1] + (TO[1] - FROM[1]) * t + side], turn, r, 80 + Math.round(t * 10), 2.4));
    return kit.group(kit.mesh(muddy(kit.merge(drops), -0.6), MUD, { castShadow: false }), kit.hotspot("hotspot-tropfen", kit.place(kit.bevelBox(1.6, 0.05, 0.42, { bevel: 0 }), { at: [(FROM[0] + TO[0]) / 2, 0.025, (FROM[1] + TO[1]) / 2], rotate: [0, (-turn * 180) / Math.PI, 0] })));
  },
});
