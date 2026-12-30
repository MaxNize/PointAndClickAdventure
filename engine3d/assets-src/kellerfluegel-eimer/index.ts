// Drei Eimer im Kellerflügel, jeder einzeln schaltbar und mit eigenem Klickkörper. Derselbe Eimer wie im Korridor (`wischeimer`), so groß wie in
// der Halle. Raumfest. Der Bügel liegt bei jedem anders, sonst sähe man drei Kopien.
import { defineAsset } from "../kit/index.ts";
import { put, shelve } from "../kit/stores.ts";
import { pail } from "../wischeimer/index.ts";

const GROW = 1.2;
const PLACES = [{ id: "seite", x: 0.45, z: 1.65, turn: 35 }, { id: "vorn", x: 8.45, z: 1.5, turn: -48 }, { id: "nah", x: 4.3, z: 5.45, turn: 12 }] as const;

export default defineAsset({
  id: "kellerfluegel-eimer",
  budget: { triangles: 27000, size: [8.4, 0.36, 4.35], tolerance: 0.1 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.1, ground: true, wall: false });
    return kit.group(...PLACES.map(({ id, x, z, turn }) => kit.part(`eimer-${id}`,
      ...shelve(kit, put(kit, pail(kit), { at: [x, 0, z], rotate: [0, turn, 0], scale: GROW })),
      kit.hotspot(`hotspot-eimer-${id}`, kit.place(kit.bevelBox(0.46, 0.4, 0.46, { bevel: 0 }), { at: [x, 0.2, z] })))));
  },
});
