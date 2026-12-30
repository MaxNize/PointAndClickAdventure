// Zettel auf Reginas Bett (Kapitel 3): aus einem Heft gerissen, einmal geknickt und wie ein Dach auf die Steppdecke gestellt. Der Text steht
// wörtlich im Buch s5f-zettel. Ursprung: Mitte der Standfläche, die beschriebene Seite zeigt nach +Z.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen } from "../kit/paper.ts";
import type { Placement } from "../kit/solid.ts";

export const NOTE = ["Zieh den Handschuh an,", "wenn dir kalt wird.", "Ja, auch im Sommer.", "Schreib mir. Mehr als", "zwei Zeilen!", "R."] as const;
const WIDE = 0.165, HIGH = 0.135, TILT = 21, SPREAD = Math.sin((TILT * Math.PI) / 180) * HIGH;

export default defineAsset({
  id: "zimmer-bett-zettel",
  budget: { triangles: 14000, size: [0.17, 0.13, 0.12], tolerance: 0.025 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const own = (g: BufferGeometry) => { g.userData.painted = true; return g; }, front: Placement = { at: [0, 0, SPREAD], rotate: [-TILT, 0, 0] }, back: Placement = { at: [0, 0, -SPREAD], rotate: [TILT, 0, 0] };
    const page = { wide: WIDE, high: HIGH, tone: 0.7, worn: 0.45, step: 0.0085, torn: { left: 0.004 } }, sheet = paper(kit, { ...page, seed: "zettel", curl: (x) => 0.9 * x * x }), rear = paper(kit, { ...page, seed: "zettel-hinten", step: 0.02 });
    const words = sheet.lay([pen(kit, NOTE, [-0.068, 0.113], { size: 0.0063, seed: "regina", wide: 0.00068, hand: 0.05, slant: 0.1, narrow: 0.92, line: 0.0192 })]);
    return kit.group(
      kit.part("zimmer-bett-zettel", finer(kit, "bettzettel", 2.2, kit.mesh(own(kit.merge(kit.place(sheet.page, front), kit.place(rear.page, back))), "papier")), kit.pivot("bettzettel-schrift", [0, 0, 0], kit.mesh(own(kit.place(words, front)), "tafel", { castShadow: false }))),
      kit.hotspot("hotspot-zettel", kit.place(kit.bevelBox(0.24, 0.19, 0.17, { bevel: 0 }), { at: [0, 0.07, 0] })),
    );
  },
});
