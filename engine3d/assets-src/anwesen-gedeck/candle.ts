// Eine Kerze ohne eine einzige Träne: gerader Schaft, Docht, stehende Flamme. Für die Leuchter auf der Tafel und den Kronleuchter darüber.
import type { BufferGeometry, Mesh } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type Candle = { wax: BufferGeometry; wick: BufferGeometry; flame: BufferGeometry };
/** Fuß bei y = 0. Die Mitte der Flamme liegt `FLAME` über dem Wachs. */
export const FLAME = 0.024;
export function candle(kit: Kit, { r, h, around = 8 }: { r: number; h: number; around?: number }): Candle {
  const turn = (line: [number, number][], n: number) => kit.lathe(line, { segments: n, bevel: 0, crease: 70 });
  return {
    wax: turn([[0, 0], [r, 0], [r, h - r * 0.35], [r * 0.7, h], [0, h - r * 0.2]], around),
    wick: turn([[0, 0], [0.0011, 0], [0.0008, 0.009], [0, 0.009]], 4),
    flame: kit.place(turn([[0, -0.018], [0.0052, -0.011], [0.0066, -0.003], [0.0042, 0.012], [0, 0.03]], Math.max(6, around - 2)), {}),
  };
}
/** Dieselbe Kerze an vielen Plätzen, je Material ein Netz */
export function candles(kit: Kit, one: Candle, h: number, places: readonly V3[], glow: number): Mesh[] {
  const all = (g: BufferGeometry, up: number) => kit.merge(places.map(([x, y, z]) => kit.place(g, { at: [x, y + up, z] })));
  const wax = kit.mesh(all(one.wax, 0), "leuchten-mond"), flame = kit.mesh(all(one.flame, h + FLAME), "leuchten-orange", { castShadow: false });
  wax.userData.glow = 0.1; flame.userData.glow = glow;
  return [wax, flame, kit.mesh(all(one.wick, h - 0.001), "gusseisen", { castShadow: false })];
}
