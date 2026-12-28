// Regal neben der Tafel (hotspot-regal): „Gläser, Dosen, Bücher. Alles beschriftet, nichts lesbar.“ Der mittlere Boden hat sich unter
// den Büchern durchgebogen, eine Schranktür schließt nicht mehr, und ein Glas vom letzten Leuchtstein glimmt noch immer nach.
import { defineAsset } from "../kit/index.ts";
import { type Rack, rack, scrolls, stock } from "../kit/rack.ts";
import { put, stack } from "../kit/stores.ts";
import { retort, vessel } from "../laborregal-links/glass.ts";
import { display } from "../laborregal-links/stock.ts";

const SHELF: Rack = { w: 1.36, h: 2.4, d: 0.38, seed: "lehrsaal-regal", levels: [0.78, 1.18, 1.56, 1.92], doors: 4, ajar: [2, 21], sag: [0, 0.004, 0.016, 0.003], rails: [1, 3] };

export default defineAsset({
  id: "lehrsaal-regal",
  budget: { triangles: 47000, size: [1.42, 2.57, 0.5], tolerance: 0.06 },
  build(kit) {
    // Ohne Wand: Das Kit setzt sie bei z = 0, also mitten ins Regal, und färbt alles dahinter schwarz. Sie steht erst hinter der Rückwand.
    kit.ambient({ distance: 0.26, growth: 0.03, wall: false, ground: true });
    const goods = stack(rack(kit, SHELF), stock(kit, SHELF, [
      { level: 0, books: 0.1, glass: 0.3, front: true, to: 0.2 }, { level: 1, books: 0.05, glass: 0.55 },
      { level: 2, books: 0.95, glass: 0, to: 0.34 }, { level: 3, books: 0.12, glass: 0.4, to: 0.42 },
    ]), put(kit, retort(kit, "wachs"), { at: [0.34, SHELF.levels[0]! + 0.001, -0.04] }), scrolls(kit, "plaene", [0.47, SHELF.levels[2]! + 0.018, 0], 5, 0.26));
    // Auf dem Gesims: was zu groß für die Böden war
    const crown = stack(put(kit, vessel(kit, { shape: "bauch", h: 0.17, inside: "leder", fill: 0.5, dust: 0.8 }), { at: [-0.45, 2.4, 0] }));
    const old = display(kit, put(kit, vessel(kit, { shape: "flasche", h: 0.2, fill: 0.34, inside: "leuchten-gruen", tag: true, dust: 0.5 }), { at: [0.53, SHELF.levels[3]! + 0.001, 0.02], rotate: [0, -14, 0] }));
    for (const mesh of old) if (mesh.name.includes("leuchten") || (mesh.material as { name?: string }).name?.startsWith("leuchten")) mesh.userData.glow = 0.16;
    return kit.group(...display(kit, stack(goods, crown)), ...old, kit.hotspot("hotspot-regal", kit.place(kit.bevelBox(1.4, 2.4, 0.4, { bevel: 0 }), { at: [0, 1.2, 0] })));
  },
});
