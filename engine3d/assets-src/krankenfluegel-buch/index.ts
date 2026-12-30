// Das aufgeschlagene Buch auf Bett 3, in zwei Lagen: Am Tag liegt es auf dem glatten Überwurf, nachts auf der Decke der Schlafenden.
// Ursprung: Bettmitte am Boden.
import { openBook } from "../kit/deskThings.ts";
import { defineAsset } from "../kit/index.ts";
import { put, shelve } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { TOP } from "../krankenfluegel-bett-1/bedding.ts";

const ROWS = ["es war einmal", "und niemand", "kam zurueck", "bis zum abend", "da sprach sie"];
/** Neben ihr auf der freien Seite. `lift`: So hoch liegt das Tuch dort über der Matratze. */
const lay = (kit: Kit, name: string, lift: number) => kit.part(name, ...shelve(kit, put(kit, openBook(kit, "bett-drei", { w: 0.3, h: 0.21, rows: ROWS }), { at: [0.21, TOP + lift, 0.27], rotate: [2, -24, -1] })));

export default defineAsset({
  id: "krankenfluegel-buch",
  budget: { triangles: 6000, size: [0.4, 0.09, 0.34], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.05, growth: 0.04, ground: false, wall: false });
    return kit.group(lay(kit, "buch-tag", 0.024), lay(kit, "buch-nacht", 0.078));
  },
});
