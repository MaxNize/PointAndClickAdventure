// Beistelltisch neben Vitas Bett (Kapitel 3): der Brief aus Kapitel 2, aufgefaltet, und das Blatt, das sie nach Hause schickt, daneben Tinte und
// Feder. Beide Texte stehen wörtlich in den Büchern s5f-brief-tuer und s5f-blatt. Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { feather } from "../bett-rechts/things.ts";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { spindle, walnut } from "../kit/joinery.ts";
import { paper, pen, type PaperSpec } from "../kit/paper.ts";
import type { Placement, V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const LETTER = ["Wenn du die Wahrheit", "erfahren willst,", "komm allein.", "In der ersten Nacht", "der Ferien, wenn die", "Glocke elf schlägt.", "Kellerflügel,", "letzte Tür."] as const;
export const SHEET = ["Liebe Mutter,", "ich komme einen Tag", "später. Ich bin nicht", "böse. Doch, ein bisschen.", "Heb mir Suppe auf.", "Vita"] as const;
const WIDE = 0.6, DEEP = 0.28, HIGH = 0.5, LEAF = 0.02;
const LEG: V2[] = [[0, 0], [0.009, 0], [0.0125, 0.012], [0.0105, 0.05], [0.0165, 0.2], [0.0175, 0.3], [0.0125, 0.345], [0.0185, 0.36], [0.0185, 0.37], [0.0135, 0.38], [0.019, 0.395], [0.019, 0.47], [0, 0.47]];
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

function table(kit: Kit): BufferGeometry[] {
  const x = WIDE / 2 - 0.045, z = DEEP / 2 - 0.04, bar = (w: number, h: number, d: number, at: Placement["at"]) => kit.place(kit.bevelBox(w, h, d, { bevel: 0.0025, segments: 1, rim: 0 }), { at });
  const top = kit.place(kit.refine(kit.bevelBox(WIDE, LEAF, DEEP, { bevel: 0.006, segments: 3, rim: 0 }), 0.05), { at: [0, HIGH - LEAF / 2, 0] });
  const legs = [-1, 1].flatMap((sx) => [-1, 1].map((sz) => kit.place(spindle(kit, LEG, 14), { at: [sx * x, 0.005, sz * z] })));
  return [top, ...legs, ...[-1, 1].flatMap((s) => [bar(2 * x - 0.03, 0.05, 0.014, [0, 0.448, s * z]), bar(0.014, 0.05, 2 * z - 0.03, [s * x, 0.448, 0])]), bar(2 * x - 0.02, 0.016, 0.016, [0, 0.115, 0]), ...[-1, 1].map((s) => bar(0.016, 0.016, 2 * z - 0.02, [s * x, 0.115, 0]))].map((g) => walnut(kit, g, 0.05));
}

/** Ein Blatt auf dem Tisch: Fuß zum Betrachter, `at` ist seine Mitte */
function sheet(kit: Kit, spec: PaperSpec, text: BufferGeometry[], [x, z]: V2, turn: number): { page: BufferGeometry; ink: BufferGeometry } {
  const { page, lay } = paper(kit, spec), put = (g: BufferGeometry) => own(kit.place(kit.place(kit.place(g, { at: [0, -spec.high / 2, 0] }), { rotate: [-90, 0, 0] }), { at: [x, HIGH + 0.003, z], rotate: [0, turn, 0] }));
  return { page: put(page), ink: put(lay(text)) };
}

export default defineAsset({
  id: "zimmer-tischbrief",
  budget: { triangles: 26000, size: [0.65, 0.67, 0.28], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.04, detail: 0.05, ground: true, wall: false });
    // Der Brief war in einem Umschlag: zweimal gefaltet, er will wieder zu. Das Blatt ist noch glatt, nur der Rand hebt sich.
    const letter = sheet(kit, { wide: 0.15, high: 0.195, seed: "tischbrief", tone: 0.45, worn: 0.35, step: 0.009, folds: { y: [[0.066, 0.004], [0.131, -0.002]] }, curl: (_, y) => 0.012 * Math.max(0, y / 0.195 - 0.66) ** 1.5 * 5 }, [pen(kit, LETTER, [-0.062, 0.17], { size: 0.0064, seed: "ohne-namen", wide: 0.0007, hand: 0.03, slant: 0.02, narrow: 0.98, line: 0.0205 })], [-0.155, 0.018], 7);
    const home = sheet(kit, { wide: 0.15, high: 0.19, seed: "an-mutter", tone: 0.95, worn: 0.1, step: 0.01, curl: (x) => 0.35 * Math.max(0, x - 0.02) ** 2 * 3 }, [pen(kit, SHEET, [-0.063, 0.158], { size: 0.0062, seed: "vita", wide: 0.0006, hand: 0.07, slant: 0.16, narrow: 0.86, line: 0.0225 })], [0.085, 0.022], -5);
    const well = kit.place(kit.lathe([[0, 0], [0.022, 0], [0.0245, 0.004], [0.0245, 0.022], [0.0145, 0.032], [0.0135, 0.04], [0.0165, 0.043], [0.0115, 0.043], [0.0105, 0.03], [0, 0.029]], { segments: 22, bevel: 0, crease: 50 }), { at: [0.225, HIGH, -0.062] });
    // Die Tinte steht fast bis zum Rand, die Feder steckt noch im Fass
    const filled = kit.place(kit.lathe([[0, 0], [0.0117, 0], [0, 0.0004]], { segments: 22, bevel: 0 }), { at: [0.225, HIGH + 0.0405, -0.062] });
    const quill = kit.place(feather(kit, { at: [0, 0, 0], turn: 0 }), { at: [0.217, HIGH + 0.012, -0.056], rotate: [64, -34, 0] });
    return kit.group(
      kit.part("zimmer-tischbrief",
        kit.mesh(kit.merge(...table(kit)), "holz-dunkel"),
        // Eigene Knoten: Was flach aufeinander liegt, würde sich sonst schwarz verdecken
        finer(kit, "tischblaetter", 2.2, kit.mesh(own(kit.merge(letter.page, home.page)), "papier")),
        kit.pivot("tischschrift", [0, 0, 0], kit.mesh(own(kit.merge(letter.ink, home.ink)), "tafel", { castShadow: false })),
        kit.pivot("schreibzeug", [0, 0, 0], kit.mesh(kit.paintWear(kit.paint(well, { tone: -0.2 }), { amount: 0.4, dirt: 0.4 }), "gusseisen"), kit.mesh(own(kit.paint(filled, { tone: -1 })), "tafel", { castShadow: false }), kit.mesh(own(quill), "papier"))),
      kit.hotspot("hotspot-tischbrief", kit.place(kit.bevelBox(0.24, 0.17, 0.24, { bevel: 0 }), { at: [-0.155, 0.565, 0.02] })),
      kit.hotspot("hotspot-blatt", kit.place(kit.bevelBox(0.24, 0.17, 0.24, { bevel: 0 }), { at: [0.105, 0.565, 0.02] })),
    );
  },
});
