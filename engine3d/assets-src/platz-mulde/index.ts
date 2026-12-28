// Die Mulde vor dem Stein: Der Platz bricht hinter der Brüstung ab, Schollen und Asche fallen in Stufen zum Fuß des Steins.
import { type BufferGeometry } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { smooth } from "../platz-huelle/plan.ts";
import { lightUp, solidOf } from "../platz-ring/daylight.ts";
import { type Frame, Masonry } from "../platz-ring/masonry.ts";

const STEP = 0.9;
export const low = (kit: Kit, x: number, z: number): number => -4.2 * smooth(-0.2, -8, z) + (kit.noise(x * 0.5, z * 0.5, 4) - 0.5) * 1.1 * smooth(-0.6, -4, z) + (kit.noise(x * 1.7, z * 1.7, 9) - 0.5) * 0.3 * smooth(-0.6, -2, z);

function ground(kit: Kit): BufferGeometry {
  const m = new Masonry(), at = (x: number, z: number): V3 => [x, low(kit, x, z), z], roll = kit.rng("asche");
  for (let z = 0.3; z > -27; z -= STEP) for (let x = -8; x < 48; x += STEP) m.quad([at(x, z), at(x + STEP, z), at(x + STEP, z - STEP), at(x, z - STEP)], [0, 1, 0], { tone: -0.35 - 0.4 * roll(), dirt: 0.5 * smooth(-3, -16, z) });
  return m.done();
}
function rubble(kit: Kit): BufferGeometry {
  const m = new Masonry(), roll = kit.rng("schollen");
  for (let i = 0; i < 230; i++) {
    const deep = roll(), z = -1.2 - 21 * deep, x = 20 + (roll() - 0.5) * 32, size = (0.16 + 0.95 * roll() ** 3) * (1 - 0.35 * deep), turn = roll() * 3, lean = (roll() - 0.5) * 0.9, y = low(kit, x, z) - 0.25 * size;
    const f: Frame = (u, v, w) => [x + Math.cos(turn) * u + Math.sin(turn) * w + lean * v, y + v + lean * u * 0.6, z - Math.sin(turn) * u + Math.cos(turn) * w];
    // Als Platte liegend: Die gefaste Seite zeigt nach oben.
    const flat: Frame = (u, v, w) => f(u, w, v), wide = size * (0.7 + 0.5 * roll());
    m.prism(flat, [[-size, -wide], [size * (0.6 + 0.4 * roll()), -wide], [size, wide * roll()], [-size * roll(), wide]], { from: -0.3, to: size * (0.2 + 0.45 * roll()), edge: 0.03, tone: -0.5 + 0.6 * roll() - 0.3 * deep, dirt: 0.4 * deep });
  }
  return m.done();
}

export default defineAsset({
  id: "platz-mulde",
  budget: { triangles: 45000, size: [56, 7, 28], tolerance: 3 },
  build(kit) {
    kit.ambient(false);
    const all = [ground(kit), rubble(kit)], solid = solidOf(...all), veil = { castShadow: false }, lit = all.map((g) => lightUp(g, solid, kit.noise, { albedo: [0.15, 0.155, 0.18], ember: 2.2 }));
    return kit.group(kit.part("mulde-tag", ...lit.map((g) => kit.mesh(g.tag, "bild", veil))), kit.part("mulde-nacht", ...lit.map((g) => kit.mesh(g.nacht, "bild", veil))));
  },
});
