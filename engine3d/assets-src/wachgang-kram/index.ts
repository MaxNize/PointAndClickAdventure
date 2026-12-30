// Kram der Wache im Bogengang: Löscheimer im zweiten Bogen, leerer Speerhalter an Pfeiler 4, Fackelholz an Pfeiler 5, Bank ganz rechts.
// Nur Umgebung ohne Klickkörper. Raumfest, Ursprung = Ecke hinten links wie in base.json.
import { defineAsset } from "../kit/index.ts";
import type { Placement } from "../kit/solid.ts";
import { put, shelve, stack } from "../kit/stores.ts";
import { pail } from "../wischeimer/index.ts";
import { basket, bench, spears } from "./things.ts";

export const PLACES = {
  bench: { at: [16.7, 0, 1.7], rotate: [0, -2, 0] }, basket: { at: [15.2, 0, 1.38] }, pail: { at: [5.4, 0, 0.75], rotate: [0, 25, 0], scale: 1.12 }, spears: { at: [12.03, 0, 1.25], rotate: [0, 3, 0] },
} as const satisfies Record<string, Placement>;

export default defineAsset({
  id: "wachgang-kram",
  budget: { triangles: 16000, size: [12.27, 1.21, 1.32], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.04, detail: 0.1, wall: false });
    return kit.group(...shelve(kit, stack(put(kit, bench(kit), PLACES.bench), put(kit, basket(kit), PLACES.basket), put(kit, pail(kit), PLACES.pail), put(kit, spears(kit), PLACES.spears))));
  },
});
