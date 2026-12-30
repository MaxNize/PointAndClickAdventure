// Vier Standfackeln in den Öffnungen des Bogengangs. Raumfest, Ursprung = Ecke hinten links wie in base.json.
// Je Fackel ein Raumteil `fackel-N-brennt`: die Glut. Eisen, schwarzes Holz und Asche stehen immer da, die Flamme ist ein Effekt.
import { defineAsset } from "../kit/index.ts";
import { GAPS } from "../wachgang-huelle/plan.ts";
import { BASKET, TONGUES, torch } from "./torch.ts";

/** Reihe der Fackeln, mitten in der Tiefe der Pfeiler */
export const ROW = 0.65;

export default defineAsset({
  id: "wachgang-fackeln",
  budget: { triangles: 22000, size: [10.9, 1.9, 0.4], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.14, growth: 0, wall: false });
    return kit.group(...GAPS.map((x, i) => {
      const n = i + 1, { iron, dark, hot } = torch(kit, `fackel-${n}`), at = [x, 0, ROW] as const, put = (g: (typeof iron)[number]) => { const set = kit.place(g, { at, rotate: [0, 0, 0] }); set.userData.painted = true; return set; };
      return kit.group(
        kit.mesh(kit.merge(...iron.map(put)), "gusseisen"), ...dark.map((g) => kit.mesh(put(g), "bild")),
        kit.part(`fackel-${n}-brennt`, ...hot.map((g) => kit.mesh(put(g), "bild", { castShadow: false }))),
        kit.marker("emit", `flamme-${n}`, [x, BASKET.fire, ROW], [0, 1, 0]),
        ...Object.entries(TONGUES).map(([name, [dx, y, dz]]) => kit.marker("emit", `zunge-${n}-${name}`, [x + dx, y, ROW + dz], [0, 1, 0])),
        kit.hotspot(`hotspot-fackel-${n}`, kit.place(kit.bevelBox(0.3, 1.88, 0.3, { bevel: 0 }), { at: [x, 0.94, ROW] })),
      );
    }));
  },
});
