// Karte der Akademie auf Reginas Kissen und davor ihr Notenzettel (Kapitel 2). Die Karte ist oben gefalzt und steht wie ein Dach, unten sitzt ein
// Siegel. Ihr Text steht wörtlich in der Zwischensequenz s4w20-karte. Ursprung: 45 mm über der Mitte der Karte, dort liegt der Klickkörper an.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen, ribbons } from "../kit/paper.ts";
import type { Placement, V2 } from "../kit/solid.ts";

/** Name und darunter die Zeilen der Karte */
export const CARD = ["Regina Aurum", "Heilig geworden.", "Die Akademie gratuliert", "der Familie."] as const;
const WIDE = 0.19, HIGH = 0.125, FLOOR = -0.046, TILT = 16, SPREAD = Math.sin((TILT * Math.PI) / 180) * HIGH, X = -0.03;
const frame = (inset: number): V2[] => { const [x, y, z] = [WIDE / 2 - inset, inset, HIGH - inset]; return [[-x, y], [x, y], [x, z], [-x, z], [-x, y]]; };

export default defineAsset({
  id: "zimmer-karte",
  budget: { triangles: 30000, size: [0.24, 0.13, 0.18], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const own = (g: BufferGeometry) => { g.userData.painted = true; return g; }, flat = { castShadow: false };
    const front: Placement = { at: [X, FLOOR, SPREAD], rotate: [-TILT, 0, 0] }, back: Placement = { at: [X, FLOOR, -SPREAD], rotate: [TILT, 0, 0] }, slip: Placement = { at: [0.053, FLOOR + 0.002, 0.142], rotate: [-64, 0, -9] };
    const card = paper(kit, { wide: WIDE, high: HIGH, seed: "karte", tone: 1, worn: 0.12, step: 0.007, curl: (x) => 0.7 * x * x }), rear = paper(kit, { wide: WIDE, high: HIGH, seed: "karte-hinten", tone: 0.8, worn: 0.12, step: 0.014 });
    const line = (i: number, y: number, size: number) => pen(kit, [CARD[i]!], [0, y], { size, seed: `karte-${i}`, wide: size * 0.09, align: "center", hand: 0.025, slant: 0.14, narrow: 0.95 });
    const words = card.lay([line(0, 0.093, 0.0098), line(1, 0.0735, 0.0076), line(2, 0.0545, 0.0062), line(3, 0.0405, 0.0062)]), gilt = card.lay([ribbons([frame(0.0055)], 0.0009), ribbons([frame(0.0085)], 0.0004)]);
    const wax = kit.place(kit.deform(kit.lathe([[0, 0], [0.0105, 0], [0.0114, 0.0012], [0.0102, 0.003], [0.0084, 0.0033], [0.0076, 0.0025], [0.005, 0.0025], [0.0044, 0.0031], [0, 0.0031]], { segments: 40, bevel: 0, crease: 60 }), (p) => { const a = Math.atan2(p.z, p.x), k = 1 + 0.07 * Math.sin(a * 2 + 1) + 0.04 * Math.sin(a * 5); p.x *= k; p.z *= k; }), { at: [0, 0.0215, 0.0006], rotate: [90, 0, 0] });
    const note = paper(kit, { wide: 0.082, high: 0.112, seed: "notenzettel", tone: 0.7, worn: 0.6, step: 0.0045, torn: { top: 0.003 }, folds: { x: [[0.002, 0.0022]], y: [[0.055, -0.002]] } });
    const grade = note.lay([pen(kit, ["Regina Aurum"], [0, 0.086], { size: 0.0052, seed: "note-name", align: "center", narrow: 0.88 }), pen(kit, ["1"], [-0.002, 0.03], { size: 0.021, seed: "note", wide: 0.0014, align: "center" }), ribbons([[[-0.026, 0.0795], [0.027, 0.0802]], [[-0.013, 0.0225], [0.012, 0.0238]]], 0.00035)]);
    return kit.group(
      kit.part("karte",
        finer(kit, "karton", 2.4, kit.mesh(own(kit.merge(kit.place(card.page, front), kit.place(rear.page, back))), "papier")), kit.mesh(kit.place(wax, front), "wachs"),
        kit.pivot("karte-schrift", [0, 0, 0], kit.mesh(own(kit.place(words, front)), "tafel", flat), kit.mesh(own(kit.place(gilt, front)), "gold", flat))),
      kit.part("notenzettel", finer(kit, "zettel", 2.4, kit.mesh(own(kit.place(note.page, slip)), "papier")), kit.pivot("zettel-schrift", [0, 0, 0], kit.mesh(own(kit.place(grade, slip)), "tafel", flat))),
      kit.hotspot("hotspot-karte", kit.place(kit.bevelBox(0.34, 0.26, 0.12, { bevel: 0 }), { at: [0, 0.08, 0] })),
    );
  },
});
