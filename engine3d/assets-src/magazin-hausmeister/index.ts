// Was der Hausmeister im Magazin liegen lässt: Schürze am Haken, Mausefalle ohne Käse, Handbesen mit Kehrblech. Alles steht dort, wo sich
// zwei Gänge treffen (`SPOTS`), nichts vor einem Gang. Raumfest, Ursprung = Ecke hinten links.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { put, shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { apron, HOOK } from "./apron.ts";
import { brush, dustpan, trap } from "./tools.ts";

/** Ort und Drehung um die Hochachse. Die Schürze hängt an der Seite des Regals, das andere liegt auf dem Boden. */
export const SPOTS = {
  schuerze: { at: [3.818, HOOK, 3.722], turn: 50 }, falle: { at: [3.82, 0, 4.3], turn: 18 }, besen: { at: [8.1, 0, 4.24], turn: 16 },
} as const satisfies Record<string, { at: V3; turn: number }>;

const placed = (kit: Kit, { at, turn }: { at: V3; turn: number }, ...things: Object3D[]): Object3D => { const g = kit.group(...things); g.position.set(...at); g.rotation.y = (turn * Math.PI) / 180; return g; };

export default defineAsset({
  id: "magazin-hausmeister",
  budget: { triangles: 14000, size: [4.7, 1.85, 0.95], tolerance: 0.3 },
  build(kit) {
    kit.ambient({ distance: 0.06, detail: 0, ground: true, wall: false });
    const { hook, cloth } = apron(kit);
    return kit.group(
      placed(kit, SPOTS.schuerze, ...shelve(kit, hook), kit.pivot("schuerze", [0, 0, 0], ...shelve(kit, cloth))),
      placed(kit, SPOTS.falle, ...shelve(kit, trap(kit))),
      placed(kit, SPOTS.besen, ...shelve(kit, dustpan(kit)), ...shelve(kit, put(kit, brush(kit), { at: [0.03, 0.052, 0.02], rotate: [0, 24, 6] }))),
    );
  },
});
