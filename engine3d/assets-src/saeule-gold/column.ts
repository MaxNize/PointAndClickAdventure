// Eine Säule vor dem Gang: links das Gold, rechts das Blei. Sie rahmen das Bild. Ihre Ahnen schauen den Gang entlang
// zueinander, man sieht sie im Profil. Zwei Assets, damit jede für sich ausblendet, wenn sie vor Vita steht. Ursprung: Achse am Boden.
import type { BufferGeometry } from "three";
import { type AssetDef, defineAsset } from "../kit/index.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { COLUMN, type Metal } from "../korridor-huelle/measures.ts";
import { block } from "../korridor-huelle/stone.ts";
import { ancestor, TALL } from "../wandpfeiler/elder.ts";
import { badge, canopy, corbel, STAND } from "../wandpfeiler/pillar.ts";

const { r: R } = COLUMN;

function column(kit: Kit, metal: Metal, inward: 1 | -1): Goods {
  const random = kit.rng(`saeule-${metal}`), stone: BufferGeometry[] = [block(kit, [0.5, 0.2, 0.5], [0, 0.1, 0], -0.55, 0.014), block(kit, [0.44, 0.07, 0.44], [0, 0.235, 0], -0.35, 0.02)];
  stone.push(kit.paint(kit.lathe([[R + 0.05, 0.27], [R + 0.05, 0.31], [R + 0.015, 0.345], [R + 0.03, 0.375], [R + 0.03, 0.4], [R, 0.43]], { segments: 28, bevel: 0.004 }), { tone: -0.3, wear: 0.3 }));
  // Schaft aus Trommeln, jede ein wenig anders getönt
  for (let y = 0.43; y < 4.2;) { const h = Math.min(0.56 + random() * 0.2, 4.2 - y); stone.push(kit.paint(kit.refine(kit.lathe([[R - 0.006, y + 0.002], [R, y + 0.008], [R - 0.001, y + h - 0.008], [R - 0.007, y + h - 0.002]], { segments: 28, bevel: 0 }), 0.3), { tone: -0.45 + random() * 0.5, wear: 0.15 })); y += h; }
  stone.push(kit.paint(kit.lathe([[R, 4.2], [R + 0.03, 4.22], [R + 0.03, 4.25], [R + 0.01, 4.28], [R + 0.05, 4.42], [R + 0.13, 4.54], [0, 4.54]], { segments: 28, bevel: 0.004 }), { tone: -0.2 }), block(kit, [0.62, 0.1, 0.62], [0, 4.59, 0], 0), block(kit, [0.36, 0.42, 0.5], [0, 4.83, 0], -0.4));
  const niche = stack({ stein: [...corbel(kit, 0.27, 0.27, -0.1), ...canopy(kit, 0.27, 0.27).map((g) => kit.place(g, { at: [0, TALL + 0.07, 0] }))] }, put(kit, ancestor(kit, metal), { at: [0, 0, 0.15] }));
  for (const g of stone) kit.paint(g, { wear: 0.8, where: ([, y]) => Math.max(0, 1 - Math.abs(y - 1.2) / 0.4) * 0.8 });
  return stack({ stein: stone }, put(kit, niche, { at: [inward * (R - 0.02), STAND, 0], rotate: [0, inward * 90, 0] }), badge(kit, metal, [0, 1.5, R - 0.004]));
}

export const frontColumn = (id: string, metal: Metal, inward: 1 | -1): AssetDef => defineAsset({
  id,
  budget: { triangles: 20000, size: [0.77, 5.04, 0.62], tolerance: 0.06 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.04, detail: 0.15 });
    return kit.group(...shelve(kit, column(kit, metal, inward)));
  },
});
