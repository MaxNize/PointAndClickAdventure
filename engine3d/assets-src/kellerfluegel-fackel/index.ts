// Fackel am Halbpfeiler im Kellerflügel (Kapitel 3): Schild, Arm und Korb aus `fackeln`, ganz aus Eisen, mit kalten Kohlen. In manchen Wochen
// brennt sie nicht, deshalb ist die Flamme ein eigenes Teil (`part:k3-fackel-flamme`) aus vier Zungen. Funken aus `emitters.json` darf eine Schicht
// nicht mitbringen (docs/vertrag/schicht.md, „Beigaben“).
// Ursprung wie im grauen Kasten: unten in der Mitte, 8 cm vor dem Pfeiler.
import type { BufferGeometry } from "three";
import { torch } from "../fackeln/index.ts";
import { iron } from "../kellerfluegel-einbau-links/chains.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Fuß des Griffs in `fackeln`, Abstand des Korbs von der Wand, Rückseite des Schilds vor dem Ursprung */
const FOOT = 1.868, BOWL = 0.15, BACK = -0.075;
/** Zungen der Flamme: Fuß gegen den Ort der Flamme, Höhe, Neigung in Grad. Jede wiegt sich um ihren Fuß (`beigabe.json`). */
const TONGUES: Readonly<Record<string, { at: V3; high: number; lean: number }>> = { mitte: { at: [0, -0.03, 0], high: 0.25, lean: 0 }, links: { at: [-0.05, -0.035, 0.015], high: 0.17, lean: 9 }, rechts: { at: [0.052, -0.03, 0.01], high: 0.19, lean: -8 }, vorn: { at: [0.012, -0.045, 0.05], high: 0.13, lean: -3 } };
/** Eine Zunge, unten bauchig, oben leicht verdreht und spitz. Fuß im Ursprung. */
const tongue = (kit: Kit, high: number, seed: number): BufferGeometry => kit.deform(kit.lathe([[0, 0], [0.1, 0.05], [0.165, 0.2], [0.15, 0.38], [0.09, 0.62], [0.035, 0.85], [0, 1]].map(([r, y]): V2 => [r! * high, y! * high]), { segments: 14, bevel: 0, crease: 80 }), (p) => { const up = p.y / high; p.z *= 0.75; p.x += 0.07 * high * up * Math.sin(up * 5 + seed); });

export default defineAsset({
  id: "kellerfluegel-fackel",
  budget: { triangles: 3000, size: [0.264, 0.67, 0.286], tolerance: 0.02 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.12, ground: false, wall: false });
    const made = torch(kit, "keller"), at: V3 = [0, -FOOT, BACK];
    // Korb und Kohlen verrußt, der Griff vom Anfassen blank
    const sooty = [...made.iron, ...made.brass].map((g) => kit.place(kit.paint(iron(kit, g, { tone: 0, wear: 0.6 }), { tone: -0.8, dirt: 0.5, where: ([, y]) => Math.max(0, Math.min(1, (y - 2.2) * 8)) }), { at }));
    return kit.group(
      kit.part("k3-fackel-keller", kit.mesh(kit.merge(sooty), "gusseisen"), kit.mesh(kit.merge(made.coals.map((g) => kit.paint(kit.place(g, { at }), { tone: -0.8, dirt: 0.2 }))), "tafel")),
      kit.part("k3-fackel-flamme", ...Object.entries(TONGUES).map(([id, { at: [x, y, z], high, lean }], i) => kit.pivot(`k3-zunge-${id}`, [x, 2.318 - FOOT + y, BACK + BOWL + z], kit.mesh(kit.place(tongue(kit, high, i * 2), { rotate: [0, 0, lean] }), "leuchten-flamme", { castShadow: false })))),
      kit.marker("emit", "kellerfluegel-fackel", [0, 2.318 - FOOT, BACK + BOWL], [0, 1, 0]), kit.marker("light", "kellerfluegel-fackel", [0, 2.5 - FOOT, BACK + BOWL + 0.05], [0, 0, 1]),
    );
  },
});
