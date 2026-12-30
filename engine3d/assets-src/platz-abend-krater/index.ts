// Der leere Krater hinter der Felsbank am Abendplatz: Form in plan.ts, Netz in ground.ts, Trümmer in debris.ts. Er ist gemalt, sein Licht rechnet
// der Bau (light.ts). Er steht auch in der Erinnerung, deshalb gehört nichts davon zu `heute`.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { solidOf } from "../platz-ring/daylight.ts";
import { smooth } from "../platz-huelle/plan.ts";
import { rubble, slabs } from "./debris.ts";
import { ground } from "./ground.ts";
import { type Air, lightUp, type Stuff } from "./light.ts";
import { formOf } from "./plan.ts";

/** Schiefer und Asche, neutral grau: Kupfer kommt vom Licht. Danach der Stoff für den Lichtzustand a. */
const STUFFS: readonly Stuff[] = [{ albedo: [0.14, 0.145, 0.16] }, { albedo: [0.2, 0.36, 0.26], gloss: [0.42, 0.98, 0.62] }];
/** In der Grube steht der Dunst: Je tiefer, desto stiller. */
const AIR: Air = { from: 20, thick: 0.0042, pool: (y) => 0.3 * smooth(-2.6, -6.2, y) };

export default defineAsset({
  id: "platz-abend-krater",
  budget: { triangles: 180000, size: [86, 6.4, 41], tolerance: 4 },
  build(kit) {
    kit.ambient(false);
    const form = formOf(kit.noise), all = [ground(kit, form), slabs(kit, form), rubble(kit, form)].map((heap) => heap.done()), solid = solidOf(...all), lit = all.map((g) => lightUp(g, solid, kit.noise, STUFFS, AIR));
    const mesh = (k: number) => kit.mesh(kit.merge(...lit.map((made): BufferGeometry => made[k]!)), "bild-fels", { castShadow: false });
    return kit.group(kit.part("krater", mesh(0)), kit.part("krater-a", mesh(1)));
  },
});
