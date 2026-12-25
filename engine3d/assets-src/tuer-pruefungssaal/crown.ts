// Über dem Sturz geht eine halbe Sonne aus Stein auf, auf beiden Seiten der Wand. So wirkt die Tür höher als die übrigen und ist
// auch vom anderen Ende des Gangs zu erkennen.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { DOOR } from "../korridor-huelle/measures.ts";
import { block } from "../korridor-huelle/stone.ts";

/** Fuß über dem Sturzgesims, Halbmesser innen und außen */
export const CROWN = { y: DOOR.height + 0.32, inner: 0.47, outer: 0.6 } as const;
const on = (deg: number, r: number): V2 => { const a = (deg * Math.PI) / 180; return [Math.cos(a) * r, CROWN.y + Math.sin(a) * r]; };
const arc = (r: number, from: number, to: number, steps: number): V2[] => Array.from({ length: steps + 1 }, (_, i) => on(from + ((to - from) * i) / steps, r));

export function crown(kit: Kit): { stone: BufferGeometry[]; brass: BufferGeometry[] } {
  const random = kit.rng("saalkrone"), stones = 13, slice = 180 / stones, stone: BufferGeometry[] = [], brass: BufferGeometry[] = [];
  const slab = (points: V2[], depth: number, tone: number, bevel = 0.008) => stone.push(kit.paint(kit.place(kit.extrude(points, { depth: depth + 0.02, bevel, segments: 1, rim: 0 }), { at: [0, 0, -0.02] }), { tone, wear: 0.16 }));
  slab(arc(CROWN.inner + 0.02, 0, 180, 28), 0.022, -0.75, 0.002);
  for (let i = 0; i < stones; i++) {
    const a = i * slice + 0.35, b = (i + 1) * slice - 0.35, key = i === 6;
    slab([...arc(CROWN.inner, b, a, 3), ...arc(CROWN.outer + (key ? 0.05 : random() * 0.008), a, b, 3)], 0.1 + (key ? 0.03 : random() * 0.008), -0.3 + random() * 0.45);
  }
  // Steinerne Strahlen, dazwischen schmale aus Messing, unten der halbe Ball
  for (let i = 0; i < 9; i++) { const deg = 10 + i * 20; slab([on(deg - 3.2, 0.2), on(deg - 5.6, 0.425), on(deg, 0.452), on(deg + 5.6, 0.425), on(deg + 3.2, 0.2)], 0.046, -0.2 + random() * 0.3, 0.012); }
  for (let i = 0; i < 8; i++) { const deg = 20 + i * 20; brass.push(kit.place(kit.extrude([on(deg - 1.4, 0.2), on(deg, 0.42), on(deg + 1.4, 0.2)], { depth: 0.012, bevel: 0.003, segments: 1, rim: 0 }), { at: [0, 0, 0.02] })); }
  brass.push(kit.place(kit.extrude(arc(0.165, 0, 180, 30), { depth: 0.045, bevel: 0.02, segments: 4, rim: 0 }), { at: [0, 0, 0.018] }), kit.place(kit.extrude([...arc(0.192, 0, 180, 30), ...arc(0.178, 180, 0, 30)], { depth: 0.02, bevel: 0.004, segments: 1, rim: 0 }), { at: [0, 0, 0.018] }));
  stone.push(block(kit, [2 * CROWN.outer + 0.1, 0.055, 0.17], [0, CROWN.y - 0.022, 0.05], -0.1, 0.016));
  return { stone, brass: brass.map((g) => kit.paint(g, { wear: 0.35, dirt: 0.45 })) };
}
