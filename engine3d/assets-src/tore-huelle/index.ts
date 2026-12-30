// Hülle der Tore: Hof unter freiem Himmel, in der Torwand zwei Runde nebeneinander, rechts das Tor, links ein blindes. Die Ferne ist ein eigenes Asset.
import { defineAsset } from "../kit/index.ts";
import { bed, frozen, gutter, paving } from "./ground.ts";
import { coping, core, courses, niche, pier, reveal, REVEALS, rime, wreaths } from "./masonry.ts";
import { CROWN, YARD } from "./plan.ts";

const { w: W, d: D } = YARD, H = CROWN.low;

export default defineAsset({
  id: "tore-huelle",
  budget: { triangles: 210000, size: [16.2, 6.5, 12.6], tolerance: 0.6 },
  build(kit) {
    kit.ambient(false);
    const { stone, iron, wood } = gutter(kit), sides = [-0.5, W + 0.5].map((x) => { const g = kit.paint(kit.refine(kit.place(kit.bevelBox(1, H + 0.7, D + 1, { bevel: 0 }), { at: [x, H / 2 - 0.35, (D + 1) / 2] }), 0.6), { tone: -0.95, dirt: 0.7 }); g.userData.painted = true; return g; });
    const wall = (...parts: Parameters<typeof kit.merge>) => { const g = kit.merge(...parts); g.userData.painted = true; return kit.mesh(g, "putz"); };
    const laid = (season: keyof typeof REVEALS) => kit.mesh(kit.merge(...reveal(kit, REVEALS[season])), "bild", { castShadow: false });
    return kit.group(
      wall(...core(kit), ...sides, ...stone.map((g) => kit.paint(g, { tone: -1, dirt: 0.8 })), ...bed(kit)), wall(...courses(kit), ...coping(kit)), wall(...paving(kit)), wall(...wreaths(kit), ...niche(kit), ...pier(kit)), 
      kit.part("laibung", kit.palette("albedo", laid("winter")), kit.palette("citrinitas", laid("sommer")), kit.palette("nigredo")), kit.part("laibung-reif", kit.mesh(rime(kit), "eisen-matt", { castShadow: false })),
      kit.mesh(frozen(kit), "stahl-blank", { castShadow: false }), kit.mesh(kit.merge(...iron), "gusseisen"), kit.mesh(kit.merge(...wood), "holz-dunkel"), kit.marker("emit", "schnee", [W / 2, 2, 5]),
    );
  },
});
