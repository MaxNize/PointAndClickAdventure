// Hülle der Tore: Hof mit hohen Mauern, in der Torwand zwei Runde nebeneinander, rechts das Tor, links ein blindes. Die Ferne ist ein eigenes Asset.
import { defineAsset } from "../kit/index.ts";
import { gutter, ice } from "./ground.ts";
import { core, courses, niche, pier, reveal, rime, wreaths } from "./masonry.ts";
import { YARD } from "./plan.ts";

const { w: W, d: D, h: H } = YARD;

export default defineAsset({
  id: "tore-huelle",
  budget: { triangles: 170000, size: [16, 10.9, 12.3], tolerance: 0.6 },
  build(kit) {
    kit.ambient(false);
    const { stone, iron, wood } = gutter(kit), sides = [-0.5, W + 0.5].map((x) => { const g = kit.paint(kit.refine(kit.place(kit.bevelBox(1, H + 0.7, D + 1, { bevel: 0 }), { at: [x, H / 2 - 0.35, (D + 1) / 2] }), 0.6), { tone: -0.95, dirt: 0.7 }); g.userData.painted = true; return g; });
    const wall = (...parts: Parameters<typeof kit.merge>) => { const g = kit.merge(...parts); g.userData.painted = true; return kit.mesh(g, "putz"); };
    return kit.group(
      wall(...core(kit), ...sides, ...stone.map((g) => kit.paint(g, { tone: -1, dirt: 0.8 }))), wall(...courses(kit)), wall(...wreaths(kit), ...niche(kit), ...pier(kit)), kit.mesh(kit.merge(...reveal(kit)), "bild", { castShadow: false }), kit.mesh(rime(kit), "eisen-matt", { castShadow: false }),
      ice(kit), kit.mesh(kit.merge(...iron), "gusseisen"), kit.mesh(kit.merge(...wood), "holz-dunkel"), kit.marker("emit", "eisstaub", [W / 2, 2, 5]),
    );
  },
});
