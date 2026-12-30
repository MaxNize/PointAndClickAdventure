// Sieben Stühle an der Tafel, ausgerichtet wie mit der Schnur. Der Platz am Fußende steht leer, sobald der Gast aufsteht, der vorn rechts
// immer. Ursprung: Tischmitte am Boden.
import { SEATS } from "../anwesen-gedeck/plan.ts";
import { defineAsset } from "../kit/index.ts";
import { chair, type ChairParts } from "./chair.ts";

export default defineAsset({
  id: "anwesen-stuehle",
  budget: { triangles: 38500, size: [6.67, 1.35, 2.16], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ growth: 0.05, distance: 0.16, wall: false });
    const all: ChairParts = { wood: [], velvet: [], thread: [] };
    for (const { who, chair: [x, z], turn, back: [high, wide] } of SEATS) {
      const one = chair(kit, { high, wide, front: { familie: 0.138, vita: 0.188, gutta: 0.22, aeternitas: 0.22 }[who] });
      for (const key of ["wood", "velvet", "thread"] as const) all[key].push(...one[key].map((g) => kit.place(g, { at: [x, 0, z], rotate: [0, turn, 0] })));
    }
    const [x, z] = SEATS[0]!.chair;
    return kit.group(...all.wood.map((g) => kit.mesh(g, "holz-dunkel")), ...all.velvet.map((g) => kit.mesh(g, "samt")), ...all.thread.map((g) => kit.mesh(g, "eisen-matt", { castShadow: false })),
      kit.hotspot("hotspot-stuhl", kit.place(kit.bevelBox(0.48, 1.18, 0.46, { bevel: 0 }), { at: [x, 0.6, z] })));
  },
});
