// Die Wachen des Platzes (figure.ts) und die Feuerschalen: schweres Eisen auf drei Füßen, darin glühende Kohle.
import type { BufferGeometry } from "three";
import { defineAsset, type V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { GATEKEEPER, HEARTHS, POSTS } from "../platz-huelle/plan.ts";
import { Body, Heap, leaning } from "../platz-mulde/body.ts";
import { type Guard, guard, type Pose } from "./figure.ts";

function bowl(kit: Kit): BufferGeometry {
  const pan = kit.lathe([[0, 0.8], [0.13, 0.79], [0.33, 0.89], [0.47, 1.04], [0.475, 1.06], [0.52, 1.062], [0.525, 1.11], [0.455, 1.112], [0.44, 1.05], [0.3, 0.95], [0, 0.93]], { segments: 30, bevel: 0.004, bevelSegments: 1 });
  const stem = kit.lathe([[0, 0.12], [0.1, 0.13], [0.055, 0.2], [0.05, 0.42], [0.085, 0.45], [0.085, 0.5], [0.05, 0.53], [0.055, 0.7], [0.15, 0.8], [0, 0.81]], { segments: 20, bevel: 0.004, bevelSegments: 1 });
  const legs = [0, 1, 2].map((i) => { const a = (i / 3) * 2 * Math.PI + 0.5, at = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r]; return kit.merge(kit.tube([at(0.05, 0.3), at(0.17, 0.27), at(0.28, 0.1), at(0.37, 0.03)], 0.026, { radial: 8 }), kit.place(kit.bevelBox(0.11, 0.035, 0.11, { bevel: 0.01 }), { at: at(0.37, 0.018), rotate: [0, -(a * 180) / Math.PI, 0] })); });
  const straps = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * 2 * Math.PI, at = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r]; return kit.tube([at(0.15, 0.785), at(0.345, 0.882), at(0.488, 1.035), at(0.53, 1.085)], 0.012, { radial: 6 }); });
  return kit.merge(pan, stem, ...legs, ...straps);
}
/** Kohle als Haufen: außen schwarz, innen und in den Fugen rot */
function coals(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("kohle"), black = new Heap(), hot = new Heap();
  for (let i = 0; i < 46; i++) { const r = 0.35 * Math.sqrt(roll()), a = roll() * 7, s = 0.035 + 0.04 * roll(), half: V3 = [s, s * 0.75, s * 0.85]; (roll() < 0.3 + 0.3 * (1 - r / 0.4) ? hot : black).put(Body.box(...half).chipped(roll, half, 4, 0.5), leaning([Math.cos(a) * r, 1.03 + 0.07 * (1 - (r / 0.4) ** 2) + 0.02 * roll(), Math.sin(a) * r], roll() * 7, [roll() - 0.5, 1, roll() - 0.5]), {}, 1, () => -9); }
  return [kit.paintColor(black.done(), "#120d10"), kit.paintColor(hot.done(), "#a02c0a")];
}

export default defineAsset({
  id: "platz-wachen",
  budget: { triangles: 100000, size: [28, 12.8, 31.5], tolerance: 6 },
  build(kit) {
    kit.ambient(false);
    const pan = bowl(kit), coal = kit.merge(...coals(kit)), set = (g: BufferGeometry, at: V3) => kit.place(g.clone(), { at });
    const man = (at: V3, pose: Pose): Guard => { const g = guard(kit, pose); return { cloth: set(g.cloth, at), iron: set(g.iron, at), dark: set(g.dark, at) }; };
    const posts = POSTS.map(({ fire, guard: g }, i) => ({ ...man(g, { rests: i === 1 || i === 2, side: g[0] < fire[0] ? -1 : 1, seed: `wache-${i}` }), pan: set(pan, fire) })), gate = man(GATEKEEPER, { rests: true, side: 1, seed: "tor" }), near = [posts[0]!, posts[2]!], far = [posts[1]!, posts[3]!];
    const fires = [POSTS[0]!.fire, POSTS[2]!.fire, ...HEARTHS];
    return kit.group(
      kit.mesh(kit.merge(...[...near, gate].map((g) => g.cloth)), "stoff"), kit.mesh(kit.merge(...[...near, gate].map((g) => g.iron), ...near.map((g) => g.pan), ...HEARTHS.map((at) => set(pan, at))), "gusseisen"),
      kit.mesh(kit.paintColor(kit.merge(...[...near, gate].map((g) => g.dark)), "#07080c"), "bild"), kit.mesh(kit.merge(...fires.map((at) => set(coal, at))), "bild", { castShadow: false }),
      // Die zwei auf der Mauerkrone sieht man nur als Umriss vor dem Himmel.
      kit.mesh(kit.paintColor(kit.merge(...far.flatMap((g) => [g.cloth, g.iron, g.dark, g.pan])), "#0c0e16"), "bild", { castShadow: false }),
    );
  },
});
