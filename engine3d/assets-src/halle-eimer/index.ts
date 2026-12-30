// Wischeimer in der Halle, zwei Zustände: voll bis zum Rand (`part:halle-eimer-steht`) oder umgestoßen, das Wasser auf dem Boden
// (`part:halle-eimer-liegt`). Der Eimer ist derselbe wie im Korridor. Ein Klickkörper für beide. Ursprung: Mitte der Standfläche des stehenden Eimers.
import { defineAsset } from "../kit/index.ts";
import { pool, splashes, tongue } from "../kit/pool.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { pail } from "../wischeimer/index.ts";

/** Größer als im Korridor. Halbmesser unten und am Rand, Höhe und Drehachse des Bügels gelten vor dem Vergrößern. */
const GROW = 1.2, FOOT = 0.108, LIP = 0.148, HIGH = 0.281, HINGE = 0.268;
/** So liegt er auf Fuß und Rand zugleich */
const LEAN = (Math.atan2(LIP - FOOT, HIGH) * 180) / Math.PI;
/** Schaum: Ort und Halbmesser */
const SUDS = [[-0.05, 0.062, 0.02], [-0.072, 0.038, 0.015], [-0.028, 0.079, 0.013], [-0.083, 0.06, 0.012], [0.07, -0.055, 0.014], [0.088, -0.035, 0.01]] as const;

const foam = (kit: Kit, list: readonly (readonly [number, number, number])[], y: number) => list.map(([x, z, r]) => kit.paint(kit.place(kit.lathe([[0, -0.002], [r, -0.002], [r * 0.86, r * 0.2], [r * 0.45, r * 0.34], [0, r * 0.38]], { segments: 12, bevel: 0, crease: 80 }), { at: [x, y, z] }), { tone: 1 }));

/** Bis zum Rand gefüllt, in der Mitte steht das Wasser ein wenig höher */
function full(kit: Kit): Goods {
  const water = kit.lathe([[0, 0.2685], [0.139, 0.2685], [0.132, 0.2715], [0.09, 0.2735], [0, 0.274]], { segments: 40, bevel: 0, crease: 80 });
  return { ...pail(kit), "glas-rauch": [water], papier: foam(kit, SUDS, 0.2725) };
}

/** Umgekippt: Die Öffnung zeigt nach +X, der Bügel ist davor auf den Boden gefallen */
function fallen(kit: Kit): Goods {
  const { "eisen-matt": iron = [], gusseisen = [], holz = [] } = pail(kit), drop = { at: [0, HINGE, 0] as V3, rotate: [-26, 0, 0] as V3 };
  const bow = put(kit, put(kit, { gusseisen, holz }, { at: [0, -HINGE, 0] }), drop), turned = put(kit, stack({ "eisen-matt": iron }, bow), { rotate: [0, 90, 0] });
  return put(kit, turned, { rotate: [0, 0, LEAN - 90], at: [0, FOOT * Math.cos((LEAN * Math.PI) / 180) + 0.001, 0] });
}

/** Das Wasser: aus der Öffnung in den Raum gelaufen, mit zwei Zungen zu den tiefsten Fugen */
const spread = (a: number) => 0.33 + 0.2 * tongue(a, 0.25, 0.55) + 0.15 * tongue(a, 3.05, 0.5) + 0.03 * Math.sin(3 * a + 0.8) + 0.022 * Math.sin(7 * a + 2.1) + 0.01 * Math.sin(13 * a);
function spill(kit: Kit): Goods {
  const drops = splashes(kit, [[0.98, 0.32, 0.03], [1.03, 0.42, 0.014], [0.86, 0.72, 0.022], [0.79, 0.8, 0.011], [0.1, 0.78, 0.018], [0.02, 0.71, 0.009], [0.62, 0.03, 0.015], [0.72, 0.0, 0.008]]);
  return { "glas-rauch": [pool(kit, spread, [0.44, 0.4], { high: 0.0045 }), ...drops], papier: foam(kit, [[0.3, 0.3, 0.017], [0.325, 0.32, 0.011], [0.29, 0.325, 0.012], [0.66, 0.5, 0.014], [0.685, 0.49, 0.009]], 0.004) };
}

export default defineAsset({
  id: "halle-eimer",
  budget: { triangles: 18000, size: [1.25, 0.345, 1.0], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.2, growth: 0.05, detail: 0.1 });
    const box = (w: number, h: number, d: number, at: V3, turn = 0) => kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at, rotate: [0, turn, 0] });
    return kit.group(
      kit.part("halle-eimer-steht", ...shelve(kit, put(kit, full(kit), { scale: GROW, rotate: [0, -18, 0] }))),
      kit.part("halle-eimer-liegt", ...shelve(kit, stack(put(kit, fallen(kit), { scale: GROW, rotate: [0, -30, 0], at: [-0.04, 0, 0.05] }), spill(kit)))),
      kit.hotspot("hotspot-eimer", kit.merge(box(0.36, 0.42, 0.36, [0, 0.21, 0]), box(0.55, 0.36, 0.36, [0.1, 0.18, 0.1], -30))),
    );
  },
});
