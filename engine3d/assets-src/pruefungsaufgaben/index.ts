// Die zwei Aufgaben der Semesterprüfung (K1-R05): links Kupfer und Zinn, rechts Schwefel. Jeder Stand ist ein `part:`, darin schrumpft und wächst ein
// `pivot:` (beigabe.json). Der Tisch gehört dem Prolog und ist gebacken. Ursprung: Tischplatte unter der linken Schale.
import type { Object3D } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { JOINED, RIGHT } from "./masse.ts";
import { bowls, copper, IN_DISH, solder, tin } from "./schalen.ts";
import { brim, CENTER, cloudy, DIRT, dirt, honey, lump, pure, raw, veins } from "./schwefel.ts";

const [X, Y, Z] = IN_DISH, APART = { kupfer: -0.052, zinn: 0.045 } as const;
export default defineAsset({
  id: "pruefungsaufgaben",
  budget: { triangles: 45000, size: [0.79, 0.175, 0.24], tolerance: 0.03 },
  build(kit) {
    kit.ambient({ distance: 0.06, growth: 0.05, wall: false, ground: true });
    const metal = (key: keyof typeof APART, moved: number): V3 => [X + APART[key] + moved, Y, Z], form = (name: string, ...list: Object3D[]) => kit.part(`r05-${name}`, kit.pivot(`r05-${name}`, CENTER, ...list));
    const box = (w: number, h: number, d: number, at: V3) => kit.place(kit.bevelBox(w, h, d, { bevel: 0 }), { at: [at[0], h / 2, at[2]] });
    const dirtAt: V3 = [CENTER[0] + DIRT[0], CENTER[1] + DIRT[1], CENTER[2] + DIRT[2]];
    return kit.group(
      kit.part("r05-tisch", ...bowls(kit)),
      kit.part("r05-kupfer", kit.pivot("r05-kupfer-fest", metal("kupfer", JOINED.kupfer), copper(kit)), kit.pivot("r05-zinn-fest", metal("zinn", JOINED.zinn), tin(kit)), kit.pivot("r05-lot", [X, Y, Z], solder(kit))),
      kit.part("r05-kupfer-getrennt", kit.pivot("r05-kupfer-los", metal("kupfer", 0), copper(kit)), kit.pivot("r05-zinn-los", metal("zinn", 0), tin(kit))),
      form("schwefel", raw(kit)), form("klumpen", lump(kit)), form("truebe", cloudy(kit)), form("rein", pure(kit)),
      kit.part("r05-weich", kit.pivot("r05-weich", CENTER, ...honey(kit))),
      kit.part("r05-schmutz", kit.pivot("r05-schmutz", dirtAt, dirt(kit))),
      kit.part("r05-gold", kit.pivot("r05-goldrand", CENTER, brim(kit)), kit.pivot("r05-goldadern", CENTER, veins(kit))),
      kit.marker("emit", "r05-hitze", [CENTER[0], 0.13, 0]),
      // Vor der Wahl zählt beides zusammen, danach jede Schale für sich. Was am Rand liegt, ist aus der Spielkamera klein: Sein Körper ragt nach vorn heraus.
      kit.hotspot("hotspot-kupfer", box(0.21, 0.135, 0.19, [0, 0, 0.005])), kit.hotspot("hotspot-schwefel", box(0.3, 0.185, 0.265, [RIGHT, 0, 0])),
      kit.hotspot("hotspot-schmutz", kit.place(kit.bevelBox(0.125, 0.115, 0.12, { bevel: 0 }), { at: [RIGHT + 0.075, 0.085, 0.09] })),
      kit.hotspot("hotspot-aufgabe", kit.merge(box(0.27, 0.135, 0.23, [0, 0, 0.005]), box(0.3, 0.185, 0.265, [RIGHT, 0, 0]), box(0.12, 0.075, 0.06, [0.247, 0, 0.052]))),
    );
  },
});
