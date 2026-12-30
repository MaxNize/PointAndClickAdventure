// Gegenstand „Brief“ (Ende von Kapitel 2): fünf Seiten, leicht aufgefächert. Vorn beginnt die Mutter, hinten steht die letzte Seite in der Schrift
// des Vaters, eine Seite war nass. Der Text stammt wörtlich aus dem Buch brief-der-eltern. Ursprung unten in der Mitte.
import type { BufferGeometry } from "three";
import { finer } from "../kit/finer.ts";
import { defineAsset } from "../kit/index.ts";
import { paper, pen, type PaperSpec } from "../kit/paper.ts";
import type { V3 } from "../kit/solid.ts";

export const MOTHER = ["Liebe Vita, hast du alles?", "Wenn du das liest, bist", "du achtzehn, und niemand", "darf dir mehr sagen, was", "du zu tun hast.", "Ich auch nicht."] as const;
export const FATHER = ["Deine Mutter hat das hier", "siebenmal neu geschrieben.", "Ich schreibe nur:", "Dein Zimmer bleibt,", "wie es ist."] as const;
const WIDE = 0.142, HIGH = 0.19, FOLD = { y: [[0.064, 0.003], [0.127, -0.003]] } as const;
/** Von vorn nach hinten: Drehung um Z, Ort und was die Seite unterscheidet. Die nasse schaut rechts heraus. */
const PAGES: readonly { turn: number; at: V3; own: Partial<PaperSpec> }[] = [
  { turn: 3.2, at: [0.004, 0, 0.0085], own: { step: 0.0052 } },
  { turn: 0.6, at: [0, 0.002, 0.006], own: { step: 0.011, tone: 0.7 } },
  { turn: -7.5, at: [0.006, 0.004, 0.0015], own: { step: 0.0042, tone: 0.55, wet: 0.0028, stains: [[0.05, 0.15, 0.03], [0.062, 0.09, 0.024], [0.02, 0.176, 0.02]] } },
  { turn: -2, at: [-0.002, 0.001, -0.003], own: { step: 0.011, tone: 0.75 } },
  { turn: 1.5, at: [-0.004, 0, -0.0055], own: { step: 0.0055, tone: 0.95 } },
];

export default defineAsset({
  id: "brief-der-eltern",
  budget: { triangles: 36000, size: [0.18, 0.2, 0.024], tolerance: 0.014 },
  build(kit) {
    kit.ambient({ distance: 0.02, dirt: 0, ground: false, wall: false });
    const ink: BufferGeometry[] = [], sheets = PAGES.map(({ turn, at, own }, i) => {
      const { page, lay } = paper(kit, { wide: WIDE, high: HIGH, seed: `seite-${i + 1}`, tone: 0.95, folds: FOLD, worn: 0.35, ...own }), put = (g: BufferGeometry) => { const out = kit.place(g, { at, rotate: [0, 0, turn] }); out.userData.painted = true; return out; };
      if (i === 0) ink.push(put(lay([pen(kit, MOTHER, [-0.061, 0.162], { size: 0.0058, seed: "mutter", wide: 0.00056, narrow: 0.88, line: 0.0205 })])));
      if (i === PAGES.length - 1) ink.push(put(lay([pen(kit, FATHER, [-0.06, 0.155], { size: 0.0055, seed: "vater", wide: 0.0007, hand: 0.03, slant: -0.03, narrow: 0.92, line: 0.021 })], true)));
      return put(page);
    });
    return kit.group(finer(kit, "blaetter", 2.4, kit.mesh(kit.merge(...sheets), "papier")), kit.pivot("schrift", [0, 0, 0], kit.mesh(kit.merge(...ink), "tafel", { castShadow: false })));
  },
});
