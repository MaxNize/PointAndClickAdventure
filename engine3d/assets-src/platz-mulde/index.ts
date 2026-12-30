// Die Mulde vor dem Stein: Hinter der Brüstung ist der Platz eingeschlagen. Form in ground.ts, Trümmer in debris.ts. Das Licht rechnet der
// Bau, je eine Fassung für Tag, Nacht und den gelben Tag in Kapitel 2. Der Schein der Risse ist in allen gleich.
import type { BufferGeometry } from "three";
import { createKit, defineAsset } from "../kit/index.ts";
import { MID, smooth } from "../platz-huelle/plan.ts";
import { lightUp, type Skin, solidOf } from "../platz-ring/daylight.ts";
import { days } from "../platz-ring/versions.ts";
import { footOf } from "../platz-stein/stone.ts";
import { paving, relics, rubble, shards } from "./debris.ts";
import { ground, lieOf } from "./ground.ts";

/** Nachts liegt nur hinter dem Mondfleck noch Licht auf den Platten, zu den Seiten versinken sie. So bleibt der Blick in der Mitte. */
const hush = (x: number) => 0.16 + 0.84 * smooth(9.5, 1.5, Math.abs(x - MID - 0.6)) ** 1.3;
/** Kühles Silber. Hell ist es am Rand hinter der Brüstung, zum Stein hin wird es dunkel und ruhig. */
const SKIN: Skin = {
  albedo: [0.2, 0.215, 0.25], grain: 0.3, ember: 2.4, reach: 1.25, embers: [[MID - 7.4, -0.6, -22.4], [MID - 8.2, 1.4, -22.2], [MID - 10, -1.6, -21.6]],
  key: { way: [-0.62, 0.66, 0.28], tag: [0.03, 0.035, 0.05], schwefel: [0.05, 0.041, 0.026], nacht: [0.095, 0.145, 0.29], power: (x, z) => (0.12 + 0.88 * smooth(-17, -3, z)) * (0.45 + 0.55 * smooth(17, 6, Math.abs(x - MID))) },
  hush,
};
export default defineAsset({
  id: "platz-mulde",
  budget: { triangles: 290000, size: [58, 7, 31], tolerance: 4 },
  build(kit) {
    kit.ambient(false);
    const lie = lieOf(kit.noise, footOf(createKit("platz-stein").kit)), all = [ground(kit, lie), ...[paving, rubble, shards, relics].map((make) => make(kit, lie).done())], solid = solidOf(...all);
    const lit = all.map((g) => { const rough = g.userData.rough as number[], two = lightUp(g, solid, kit.noise, SKIN); for (const one of Object.values(two)) rough.forEach((v, i) => one.attributes.color!.setW(i, v)); return two; });
    const mesh = (g: BufferGeometry) => kit.mesh(g, "bild-fels", { castShadow: false });
    return kit.group(days(kit, "mulde-tag", (hour) => [mesh(kit.merge(...lit.map((g) => g[hour])))]), kit.part("mulde-nacht", mesh(kit.merge(...lit.map((g) => g.nacht)))));
  },
});
