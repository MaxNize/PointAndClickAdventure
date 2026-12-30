// Der leere Krater hinter der Felsbank am Abendplatz: Form in plan.ts, Netz in ground.ts, Trümmer in debris.ts. Er ist gemalt, sein Licht rechnet
// der Bau (light.ts). Er steht auch in der Erinnerung, deshalb gehört nichts davon zu `heute`.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { solidOf } from "../platz-ring/daylight.ts";
import { smooth } from "../platz-huelle/plan.ts";
import { rubble, slabs } from "./debris.ts";
import { ground } from "./ground.ts";
import { type Air, type Daylight, lightUp, type Stuff } from "./light.ts";
import { formOf } from "./plan.ts";

/** Schiefer und Asche, neutral grau: Kupfer kommt vom Licht. Danach der Stoff für den Lichtzustand a. */
export const STUFFS: readonly Stuff[] = [{ albedo: [0.14, 0.145, 0.16] }, { albedo: [0.25, 0.34, 0.22], gloss: [0.52, 0.9, 0.5] }];
/** In der Grube steht der Dunst: Je tiefer, desto stiller. */
const AIR: Air = { from: 20, thick: 0.0042, pool: (y) => 0.3 * smooth(-2.6, -6.2, y) };

/** Das Netz je Stoff einmal, fertig beleuchtet. Zufall kommt aus `kit`: Nur mit dem Kit dieses Modells ist es überall dasselbe Netz. */
export function crater(kit: Kit, stuffs: readonly Stuff[], day?: Daylight): BufferGeometry[] {
  const form = formOf(kit.noise), all = [ground(kit, form), slabs(kit, form), rubble(kit, form)].map((heap) => heap.done()), solid = solidOf(...all), lit = all.map((g) => lightUp(g, solid, kit.noise, stuffs, AIR, day));
  return stuffs.map((_, k) => kit.merge(...lit.map((made): BufferGeometry => made[k]!)));
}

export default defineAsset({
  id: "platz-abend-krater",
  budget: { triangles: 180000, size: [86, 6.4, 41], tolerance: 4 },
  build(kit) {
    kit.ambient(false);
    const [plain, second] = crater(kit, STUFFS).map((g) => kit.mesh(g, "bild-fels", { castShadow: false }));
    return kit.group(kit.part("krater", plain!), kit.part("krater-a", second!));
  },
});
