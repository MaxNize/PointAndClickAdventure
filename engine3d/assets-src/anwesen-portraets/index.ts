// Fünf Ahnen im Salon der Gründerfamilie (FA-E-32), dicht an dicht: ein Gesicht, fünf Trachten, schwarze Rahmen mit feiner Silberkante.
// Ursprung: Unterkante der Reihe an der Wand, Blick nach +Z. Die Bilder sind beleuchtet wie der Raum, nichts daran leuchtet.
import type { BufferGeometry } from "three";
import { field } from "../galerie-huelle/relief.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { CANVAS, type Dress, dressed, heads } from "./sitter.ts";

/** Von links nach rechts, die ältesten außen links */
const ROW: readonly Dress[] = ["muehlstein", "spitze", "halstuch", "schal", "schulterkragen"];
const STEP = 0.4975, FRAME = { w: 0.47, h: 1.2 } as const, DEEP = 0.05;
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };

/** Grund: alter Firnis, hinter dem Kopf heller, zu den Rändern fast schwarz */
function ground(kit: Kit): BufferGeometry {
  const g = kit.place(kit.refine(plate(kit, CANVAS.w + 0.01, CANVAS.h + 0.01), 0.11), { at: [0, 0, 0.008] });
  return own(kit.paint(kit.paint(g, { tone: -0.6 }), { tone: 1, where: ([x, y]) => Math.max(0, 1 - Math.hypot(x / 0.24, (y - 0.24) / 0.34)) * (0.75 + 0.5 * kit.noise(x * 22, y * 9, 3)) }));
}
/** Rahmen: breite schwarze Leiste mit Hohlkehle, innen und außen eine Silberkante */
function frame(kit: Kit): { black: BufferGeometry; silver: BufferGeometry[] } {
  const { w, h } = FRAME, black = field(w, h, [[0, 0], [0, DEEP * 0.62], [0.006, DEEP * 0.8], [0.013, DEEP], [0.024, DEEP], [0.031, DEEP * 0.86], [0.043, DEEP * 0.5], [0.052, DEEP * 0.42], [0.056, DEEP * 0.42]], true);
  const lip = field(w - 0.11, h - 0.11, [[0, DEEP * 0.4], [0.0015, DEEP * 0.58], [0.005, DEEP * 0.62], [0.008, 0.007]], true), line = field(w - 0.052, h - 0.052, [[0, DEEP * 0.8], [0.001, DEEP * 0.94], [0.0035, DEEP * 0.94], [0.005, DEEP * 0.78]], true);
  const label = kit.place(kit.bevelBox(0.09, 0.02, 0.004, { bevel: 0.0014, segments: 1, rim: 0 }), { at: [0, -h / 2 + 0.018, DEEP + 0.001] });
  return { black: own(kit.paint(black, { tone: -0.75, wear: 0.12 })), silver: [lip, line, label] };
}

export default defineAsset({
  id: "anwesen-portraets",
  budget: { triangles: 24000, size: [2.46, 1.2, 0.055], tolerance: 0.025 },
  build(kit) {
    kit.ambient({ distance: 0.06, growth: 0, ground: false, wall: false });
    const head = heads(kit), border = frame(kit), back = ground(kit), parts = { back: [] as BufferGeometry[], black: [] as BufferGeometry[], skin: [] as BufferGeometry[], hair: [] as BufferGeometry[], coat: [] as BufferGeometry[], linen: [] as BufferGeometry[], silver: [] as BufferGeometry[] };
    ROW.forEach((dress, i) => {
      const at: V3 = [(i - 2) * STEP, FRAME.h / 2, 0], hang = (g: BufferGeometry) => Object.assign(kit.place(g, { at }), { userData: { ...g.userData } }), worn = dressed(kit, dress);
      parts.back.push(hang(back)); parts.black.push(hang(border.black)); parts.skin.push(hang(head.skin)); parts.hair.push(hang(head.hair));
      parts.coat.push(hang(worn.coat)); parts.linen.push(hang(worn.linen)); parts.silver.push(...[...border.silver, ...worn.silver].map(hang));
    });
    return kit.group(
      kit.mesh(own(kit.merge([...parts.black, ...parts.hair])), "holz-dunkel"), kit.mesh(kit.merge(parts.back), "leder", { castShadow: false }), kit.mesh(kit.paint(kit.merge(parts.skin), { tone: -0.75 }), "eisen-matt", { castShadow: false }),
      kit.mesh(kit.merge(parts.coat), "gummi", { castShadow: false }), kit.mesh(kit.paint(kit.merge(parts.linen), { tone: -0.35 }), "eisen-matt", { castShadow: false }), kit.mesh(kit.merge(parts.silver), "stahl-blank", { castShadow: false }),
      kit.hotspot("hotspot-portraets", kit.place(kit.bevelBox(2.46, 1.2, 0.05, { bevel: 0 }), { at: [0, 0.6, 0.02] })),
    );
  },
});
