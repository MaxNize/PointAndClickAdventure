// Flugblatt an der Wand der Halle: vier Zeilen von Hand, kein Name darunter. Jeden Morgen reißt es jemand ab, deshalb hängen unter den Nägeln noch
// Fetzen der alten. Text wörtlich aus dem Buch flugblatt. Ursprung: unten in der Mitte, die Wand berührt es bei z = 0.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen } from "../kit/paper.ts";
import type { V3 } from "../kit/solid.ts";

export const VERSE = ["Ich schrieb ein Lied für ein Kind,", "das keinen Atem fand.", "Ich sing es gegen den Wind", "und halte noch seine Hand."] as const;
const WIDE = 0.3, HIGH = 0.42, NAILS: readonly V3[] = [[-0.128, 0.402, 0.004], [0.127, 0.399, 0.004], [0.004, 0.409, 0.004]];
/** Reste früherer Blätter: Ort, Drehung, Größe */
const SCRAPS = [[-0.13, 0.36, 9, 0.07, 0.062], [0.128, 0.352, -13, 0.082, 0.07], [0.012, 0.376, 4, 0.06, 0.054], [0.118, 0.374, 21, 0.05, 0.05]] as const;

export default defineAsset({
  id: "halle-flugblatt",
  budget: { triangles: 26000, size: [0.35, 0.43, 0.02], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.03, dirt: 0, ground: false, wall: true });
    const main = paper(kit, { wide: WIDE, high: HIGH, seed: "flugblatt", tone: 0.8, worn: 0.5, step: 0.006, torn: { bottom: 0.006 }, folds: { x: [[0, 0.003]], y: [[0.14, -0.002], [0.28, 0.003]] }, curl: (x, y) => 0.005 + 0.6 * Math.max(0, 0.12 - y) ** 2 * (1 + x * 3) });
    const scraps = SCRAPS.map(([x, y, turn, wide, high], i): BufferGeometry => kit.place(paper(kit, { wide, high, seed: `rest-${i}`, tone: 0.3 - i * 0.12, worn: 0.8, step: 0.005, torn: { left: 0.012, right: 0.012, bottom: 0.02 } }).page, { at: [x, y, 0.0006 + i * 0.0008], rotate: [0, 0, turn] }));
    const verse = pen(kit, VERSE, [-0.127, 0.318], { size: 0.0118, seed: "vers", wide: 0.0011, hand: 0.07, narrow: 0.78, line: 0.062 });
    const pages = kit.merge(main.page, ...scraps), nails = NAILS.map((at, i) => kit.place(kit.lathe([[0, 0], [0.0022, 0], [0.0022, 0.007], [0.0058, 0.0075], [0.0052, 0.0095], [0, 0.0105]], { segments: 12, bevel: 0, crease: 50 }), { at, rotate: [90 + i * 3 - 3, i * 4 - 4, 0] }));
    pages.userData.painted = true;
    return kit.group(
      finer(kit, "blaetter", 1.8, kit.mesh(pages, "papier")), kit.pivot("schrift", [0, 0, 0], kit.mesh(main.lay([verse]), "tafel", { castShadow: false })), kit.mesh(kit.merge(...nails), "gusseisen"),
      kit.hotspot("hotspot-flugblatt", kit.place(kit.bevelBox(0.32, 0.44, 0.03, { bevel: 0 }), { at: [0, 0.215, 0.015] })),
    );
  },
});
