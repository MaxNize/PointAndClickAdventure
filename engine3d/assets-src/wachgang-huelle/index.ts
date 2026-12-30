// Hülle des Wachgangs: ein Bogengang aus schwerem Stein, hinten offen auf den Fels (`wachgang-fels`). Maße stehen in plan.ts.
// Raumfest, Ursprung = Ecke hinten links. Nicht hier: Fackeln, Posten, Lücke, Ausgang und Kram, das sind eigene Assets.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { Masonry } from "../platz-ring/masonry.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { arcade } from "./arcade.ts";
import { ends, floor, lowWall, worn } from "./floor.ts";
import { FLOOR, GAPS, hole, NICHE, PIER, PIERS, WALL } from "./plan.ts";

const near = (v: number, at: number, reach: number) => Math.max(0, 1 - Math.abs(v - at) / reach), rise = (v: number) => Math.max(0, Math.min(1, v));
/** Alter Stein: unten feucht, oben rußig, an den zwei Posten von Rücken blank gerieben */
function weather(kit: Kit, g: BufferGeometry): BufferGeometry {
  const { noise } = kit;
  kit.paint(g, { tone: -0.9, dirt: 0.2, where: ([x, y, z]) => rise(1.1 - y / (0.35 + 0.6 * noise(x * 1.4, z, 3))) * 0.8 });
  kit.paint(g, { tone: -0.8, dirt: 0.15, where: ([x, y]) => rise((noise(x * 2.6, y * 0.5, 7) - 0.5) * 3.2) * rise((y - 1.2) / 2) });
  kit.paint(g, { tone: 0.1, wear: 0.12, where: ([x, y, z]) => rise((noise(x * 1.7, y * 1.7, z + 21) - 0.6) * 6) * 0.5 });
  // Ruß über den Fackeln
  kit.paint(g, { tone: -1, dirt: 0.25, where: ([x, y, z]) => (z > 0.05 ? Math.max(...GAPS.map((at) => near(x, at, 0.55))) * rise((y - 3) / 0.8) * rise((5 - y) / 1.2) * 0.85 : 0) });
  return kit.paint(g, { tone: 0.5, wear: 0.25, where: ([x, y, z]) => (z > PIER.front - 0.04 ? Math.max(near(x, PIERS[1], 0.3), near(x, PIERS[3], 0.3)) * near(y, 1.15, 0.62) * 1.3 : 0) });
}
const ground = (kit: Kit, g: BufferGeometry): BufferGeometry => {
  kit.paint(g, { tone: -0.9, dirt: 0.2, where: ([x, , z]) => rise((kit.noise(x * 0.9, z * 0.9, 13) - 0.45) * 2.4) * 0.7 });
  return kit.paint(g, { tone: 0.15, wear: 0.2, where: ([x, , z]) => worn(x, z) * (0.6 + 0.6 * kit.noise(x * 2.2, z * 2.2, 17)) });
};
const solid = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return g; };
/** Dichte Haut in der Mauer und unter dem Boden: Durch die Fugen fiele sonst Licht. */
function skin(kit: Kit): BufferGeometry[] {
  const { left, right, top } = WALL, outline: V2[] = [[left - 0.3, -0.6], [right + 0.3, -0.6], [right + 0.3, top - 0.02], [left - 0.3, top - 0.02]], wide = right - left + 0.6, deep = FLOOR.front + 0.2, mid = (left + right) / 2;
  return [
    ...[0.2, 0.5].map((z) => kit.place(sheet(kit, outline, GAPS.map((x) => hole(x, -0.25, 0.04)), 9), { at: [0, 0, z] })),
    kit.place(plate(kit, wide, deep), { at: [mid, -0.1, deep / 2], rotate: [-90, 0, 0] }),
    kit.place(plate(kit, deep, top + 0.4), { at: [left - 0.02, top / 2 - 0.2, deep / 2], rotate: [0, 90, 0] }), kit.place(plate(kit, deep, top + 0.4), { at: [right + 0.02, top / 2 - 0.2, deep / 2], rotate: [0, -90, 0] }),
  ].map((g) => { kit.paint(g, { tone: -1, dirt: 1 }).userData.painted = true; return g; });
}

export default defineAsset({
  id: "wachgang-huelle",
  budget: { triangles: 110000, size: [21.6, 6.4, 9.4], tolerance: 0.8 },
  build(kit) {
    kit.ambient({ distance: 0.5, growth: 0.04, detail: 0.2, ground: false, wall: false });
    const wall = new Masonry(), under = new Masonry();
    arcade(wall, kit.rng("bogen")); ends(wall, kit.rng("enden")); lowWall(wall, kit.rng("mauer")); floor(under, kit.rng("platten"));
    const spot = (x: number) => kit.place(kit.bevelBox(2 * NICHE.half + 0.1, NICHE.high + 0.1, NICHE.deep + 0.05, { bevel: 0, segments: 1 }), { at: [x, NICHE.high / 2, PIER.front - NICHE.deep / 2 + 0.03] });
    return kit.group(
      kit.mesh(solid(weather(kit, wall.done())), "putz"), kit.mesh(solid(ground(kit, under.done())), "putz", { castShadow: false }), kit.mesh(kit.merge(skin(kit)), "holz-dunkel"),
      kit.hotspot("hotspot-bogen-1", spot(PIERS[0])), kit.hotspot("hotspot-bogen-3", spot(PIERS[2])),
    );
  },
});
