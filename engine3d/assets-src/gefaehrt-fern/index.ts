// Das Gefährt, wie man es an den Toren sieht: nie näher als acht Meter und im Eis ein zweites Mal gespiegelt. Derselbe Bau wie `gefaehrt`,
// nur mit gröberen Rundungen. Umriss, Gelenke, Namen und Lack bleiben gleich, deshalb läuft es mit denselben Zahlen (`walkers`).
import { defineAsset, type Kit } from "../kit/index.ts";
import { bein } from "../gefaehrt/bein.ts";
import { dach } from "../gefaehrt/dach.ts";
import near from "../gefaehrt/index.ts";
import { innen } from "../gefaehrt/innen.ts";
import { kabine } from "../gefaehrt/kabine.ts";
import { kopf } from "../gefaehrt/kopf.ts";
import { LEGS, PIVOT, type LegName } from "../gefaehrt/masse.ts";
import { rumpf } from "../gefaehrt/rumpf.ts";

/** Seiten rundum: ein Drittel genügt, weniger als `least` sähe man am Umriss. */
const fewer = (n: number | undefined, normal: number, least: number) => Math.max(least, Math.round((n ?? normal) * 0.36));

/** Das Kit mit gröberen Rundungen und Kanten */
export function coarse(kit: Kit): Kit {
  const own: Partial<Kit> = {
    lathe: (profile, options = {}) => kit.lathe(profile, { ...options, segments: fewer(options.segments, 32, 7), bevelSegments: 1 }),
    tube: (path, radius, options = {}) => kit.tube(path, radius, { ...options, bendSegments: 2, radial: fewer(options.radial, 12, 4) }),
    bevelBox: (w, h, d, options = {}) => kit.bevelBox(w, h, d, { ...options, segments: 1 }),
    extrude: (shape, options) => kit.extrude(shape, { ...options, segments: 1 }),
    rivets: (at, options) => kit.rivets(at, { ...options, segments: 5 }),
    refine: (g, step) => kit.refine(g, step * 2.5),
  };
  return { ...kit, ...own };
}

export default defineAsset({
  ...near, id: "gefaehrt-fern", budget: { ...near.budget, triangles: 170_000 },
  build(fine) {
    const kit = coarse(fine);
    kit.ambient({ distance: 0.35, growth: 0.15 });
    // Wie in `gefaehrt`, ohne die Rohre an der Unterseite: Die sieht hier niemand.
    const inside = kit.group(...rumpf(kit), ...kabine(kit), ...kopf(kit), ...dach(kit), ...innen(kit), ...(Object.keys(LEGS) as LegName[]).map((name) => bein(kit, name)));
    inside.position.y = -PIVOT;
    return kit.group(kit.pivot("gefaehrt-rumpf", [0, PIVOT, 0], inside));
  },
});
