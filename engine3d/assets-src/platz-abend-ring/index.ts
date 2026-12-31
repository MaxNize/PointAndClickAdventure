// Der abgetragene Ring am Abendplatz: Maße und Umriss in plan.ts, Mauer in wall.ts, Bruchsteine, Schutt und Stapel in rubble.ts. Er ist gemalt wie der
// Krater davor, mit demselben gerechneten Licht (`platz-abend-krater/light.ts`). Früher stand er ganz, deshalb gehört er zu `heute`.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";
import { type Air, type Daylight, lightUp, type Stuff } from "../platz-abend-krater/light.ts";
import { Heap } from "../platz-mulde/body.ts";
import { solidOf } from "../platz-ring/daylight.ts";
import { Masonry } from "../platz-ring/masonry.ts";
import { FLANKS, LEFT, RIGHT } from "./plan.ts";
import { caps, type Cone, cones, crumbs, type Stack, stacks, teeth } from "./rubble.ts";
import { wall } from "./wall.ts";

/** Heller Kalkstein, vom Rauch grau. Danach der Stoff für den Lichtzustand a, matter als am Krater: Der Ring bleibt dunkler als der Himmel. */
export const STUFFS: readonly Stuff[] = [{ albedo: [0.17, 0.172, 0.185] }, { albedo: [0.16, 0.21, 0.06], gloss: [0.42, 0.68, 0.18] }];
const AIR: Air = { from: 20, thick: 0.0042, pool: () => 0 };
const CONES: readonly Cone[] = [
  { bay: RIGHT[0]!, at: -1, wide: 3, high: 1.7, many: 190 }, { bay: RIGHT[1]!, at: 0.6, wide: 2.6, high: 0.9, many: 80 },
  { bay: RIGHT[2]!, at: 0.4, wide: 3, high: 1.3, many: 110 }, { bay: RIGHT[3]!, at: 1.4, wide: 3.2, high: 2.1, many: 190 },
  { bay: LEFT[0]!, at: 1.4, wide: 2.6, high: 1.5, many: 110 }, { bay: LEFT[1]!, at: 0, wide: 3, high: 1.3, many: 120 },
];
const STACKS: readonly Stack[] = [{ bay: RIGHT[3]!, at: 4, out: 1.2, rows: [4, 4, 4, 3, 2] }, { bay: RIGHT[2]!, at: 2.6, out: 1.4, rows: [3, 3, 3, 1] }];
/** Der gemalte Stoff braucht je Ecke eine Rauheit, Mauerwerk bringt keine mit. */
const rough = (g: BufferGeometry): BufferGeometry => { g.userData.rough = Array.from({ length: g.attributes.position!.count }, () => 0.3); return g; };

/** Das Netz je Stoff einmal, fertig beleuchtet, wie `crater` in `platz-abend-krater` */
export function ruin(kit: Kit, stuffs: readonly Stuff[], day?: Daylight): BufferGeometry[] {
  const stones = new Masonry(), heap = new Heap();
  wall(kit, stones, LEFT, "links"); wall(kit, stones, RIGHT, "rechts");
  const standing = rough(stones.done()), bare = solidOf(standing);
  crumbs(kit, heap, [...LEFT, ...RIGHT], bare); caps(kit, heap, [...LEFT, ...RIGHT], bare); teeth(kit, heap, FLANKS, bare); cones(kit, heap, CONES); stacks(kit, heap, STACKS);
  const all = [standing, heap.done()], solid = solidOf(...all), lit = all.map((g) => lightUp(g, solid, kit.noise, stuffs, AIR, day));
  return stuffs.map((_, k) => kit.merge(...lit.map((made): BufferGeometry => made[k]!)));
}

export default defineAsset({
  id: "platz-abend-ring",
  budget: { triangles: 160000, size: [62, 11.5, 11], tolerance: 4 },
  build(kit) {
    kit.ambient(false);
    const [plain, second] = ruin(kit, STUFFS).map((g) => kit.mesh(g, "bild-fels", { castShadow: false }));
    return kit.group(kit.part("heute-ring", plain!), kit.part("ring-a", second!));
  },
});
