// Ein Laden: vier Bretter hoch, oben im Viertelkreis geschnitten, damit zwei Läden den Rundbogen füllen. In die Bretter sind Sterne
// gesägt: Sind die Läden zu, stehen die Sternbilder im dunklen Saal, und die Sonne wirft sie auf den Boden.
import type { BufferGeometry } from "three";
import { edges } from "../kit/doorway.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Goods } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { WINDOW } from "../lehrsaal-huelle/measures.ts";

export type Star = readonly [x: number, y: number, size: number];
/** So weit greift der Laden über das Gewände, sonst fiele ringsum ein heller Strich Licht herein */
export const LAP = 0.035;
export const LEAF = { w: WINDOW.half + LAP - 0.0025, thick: 0.026, boards: 4, low: 0.004 } as const;
const HIGH = (x: number) => WINDOW.spring + Math.sqrt(Math.max(0, (WINDOW.half + LAP) ** 2 - x ** 2));

/** Vierzackig, unten etwas länger, wie mit der Laubsäge geschnitten. Im Uhrzeigersinn, denn es ist ein Loch. */
const starHole = (cx: number, cy: number, r: number): V2[] => Array.from({ length: 8 }, (_, i): V2 => {
  const a = Math.PI / 2 - (i * Math.PI) / 4, q = i % 2 ? r * 0.42 : i === 4 ? r * 1.25 : r;
  return [cx + Math.cos(a) * q, cy + Math.sin(a) * q];
});

/** Lokal: Bandseite bei x = 0, die Mitte des Fensters liegt bei x = `side` · −w. `side` −1 = linker Laden, er reicht nach +x. */
export function shutter(kit: Kit, side: -1 | 1, stars: readonly Star[], seed: string): Goods {
  const random = kit.rng(`laden-${seed}`), w = LEAF.w / LEAF.boards, wood: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  /** Abstand vom Band → lokales x */
  const at = (d: number) => -side * d, top = (d: number) => HIGH(LEAF.w - d);
  for (let i = 0; i < LEAF.boards; i++) {
    const a = i * w + 0.0015, b = (i + 1) * w - 0.0015, line = [0, 1, 2, 3, 4].map((k) => b + ((a - b) * k) / 4);
    const outline: V2[] = ([[a, LEAF.low], [b, LEAF.low], ...line.map((d): V2 => [d, top(d)])] as V2[]).map(([d, y]) => [at(d), y]);
    const holes = stars.filter(([x]) => x > a && x < b).map(([x, y, r]) => starHole(at(x), y, r * 1.35));
    const g = kit.extrude({ outline: side < 0 ? outline : outline.reverse(), holes }, { depth: LEAF.thick, bevel: 0.003, segments: 1, rim: 0 });
    // Bretter liegen nicht ganz eben, jedes ist anders nachgedunkelt. Unten, wo Generationen dagegenstießen, ist es blank.
    kit.paint(g, { tone: -0.1 + random() * 0.6, dirt: 0.12 });
    kit.paint(g, { wear: 0.6, where: ([, y]) => Math.max(0, 1 - y / 0.7) * 0.7 });
    wood.push(kit.uv(edges(kit, kit.place(g, { at: [0, 0, random() * 0.003] }), 0.7), "grain", { along: "y" }));
  }
  const rail = (y: number, h: number) => kit.place(kit.board(LEAF.w - 0.05, h, 0.024, { bevel: 0.004, rim: 0, tone: 0.1 }), { at: [at(LEAF.w / 2), y, LEAF.thick + 0.013] });
  wood.push(...RAILS.map((y) => edges(kit, rail(y, 0.1), 0.7)));
  const slope = Math.atan2(RAILS[1] - RAILS[0] - 0.1, LEAF.w - 0.12), brace = kit.board((LEAF.w - 0.12) / Math.cos(slope), 0.07, 0.02, { bevel: 0.004, rim: 0, tone: 0 });
  wood.push(edges(kit, kit.place(brace, { at: [at(LEAF.w / 2), (RAILS[0] + RAILS[1]) / 2, LEAF.thick + 0.012], rotate: [0, 0, (-side * slope * 180) / Math.PI] }), 0.7));
  for (const y of RAILS) {
    iron.push(kit.place(strap(kit, side), { at: [0, y, LEAF.thick + 0.026] }));
    iron.push(kit.place(kit.lathe([[0, -0.05], [0.014, -0.05], [0.014, 0.05], [0, 0.05]], { segments: 10, bevel: 0.002 }), { at: [0, y, LEAF.thick + 0.01] }));
    iron.push(kit.rivets([0.06, 0.18, 0.3, 0.4].map((d): V3 => [at(d), y, LEAF.thick + 0.031]), { radius: 0.009, segments: 6 }));
  }
  const ring = kit.tube(kit.circle(0.034, 14).map(([x, y]): V3 => [at(LEAF.w - 0.07) + x, 1.02 + y, LEAF.thick + 0.02]), 0.005, { radial: 5, closed: true });
  return { "holz-dunkel": wood, gusseisen: iron.map((g) => kit.paint(g, { tone: -0.2 })), messing: [kit.paint(ring, { wear: 0.7 })] };
}
const RAILS = [0.34, 1.42, 2.5] as const;
const STRAP: readonly V2[] = [[0, -0.02], [0.4, -0.012], [0.44, -0.024], [0.48, 0], [0.44, 0.024], [0.4, 0.012], [0, 0.02]];
/** Langband mit Lilienspitze */
const strap = (kit: Kit, side: -1 | 1) => kit.extrude(side < 0 ? [...STRAP] : [...STRAP].reverse().map(([d, v]): V2 => [-d, v]), { depth: 0.006, bevel: 0.0015, segments: 1, rim: 0 });
