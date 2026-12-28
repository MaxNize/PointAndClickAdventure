// Der Boden der Mulde: ein Einschlagkrater rund um den Fuß des Steins. Hinter der Brüstung sackt der Platz ab, dann steht der hochgedrückte
// Rand, dahinter fällt die Wand in Stufen zur Asche. Am Stein ist Erde aufgeworfen, und zwischen ihr und dem Fels klafft eine dunkle Fuge.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, MID, smooth } from "../platz-huelle/plan.ts";
import { bank } from "./bank.ts";
import { Heap } from "./body.ts";

type Noise = Kit["noise"];
/** Mitte des Einschlags unter dem Stein. Alles in der Mulde neigt sich von hier weg. */
export const HIT = { x: MID, z: -30 } as const;
export const RIM = 26;
export const radius = (x: number, z: number) => Math.hypot(x - HIT.x, z - HIT.z);
/** Richtung vom Einschlag weg */
export const away = (x: number, z: number): readonly [number, number] => { const r = radius(x, z) || 1; return [(x - HIT.x) / r, (z - HIT.z) / r]; };
export type Lie = { at(x: number, z: number): number; /** Abstand vom Fels, vor dem Stein positiv (m) */ gap(x: number, z: number): number };

export function lieOf(noise: Noise, face: (x: number) => number): Lie {
  const gap = (x: number, z: number) => z - face(x);
  const at = (x: number, z: number) => {
    const r = radius(x, z) + 1.6 * (noise(x * 0.3, z * 0.3, 5) - 0.5), [ax, az] = away(x, z), d = gap(x, z), wild = smooth(0.2, -2.5, z);
    // Rippen vom Einschlag nach außen, wie sie Druck und Auswurf hinterlassen
    const rib = (noise(ax * 9, az * 9, r * 0.12) - 0.5) * 1.1 * smooth(29, 24, r) * smooth(9, 14, r), fall = smooth(RIM - 0.6, 17.5, r), step = fall - 0.045 * Math.sin(fall * Math.PI * 6);
    let y = -1 * smooth(30, 27.8, r) + 0.55 * Math.exp(-(((r - RIM) / 1.3) ** 2)) - 3.7 * step + wild * (rib + (noise(x * 0.8, z * 0.8, 11) - 0.5) * 0.5 + (noise(x * 2.3, z * 2.3, 17) - 0.5) * 0.16 + (noise(x * 6, z * 6, 23) - 0.5) * 0.05);
    y += (bank(noise, x) - y) * smooth(7.5, 1.3, d) ** 1.4 + 0.35 * (noise(x * 1.4, z * 1.4, 29) - 0.5) * smooth(4, 1.5, d);
    // Neben der Brüstung reicht der heile Boden noch über die Mulde, dort liegt sie tiefer.
    return y - 1.5 * smooth(0.95, 0, d) - 0.8 * smooth(-2.6, -2, z) * smooth(5, 5.7, Math.abs(x - 21.4));
  };
  return { at, gap };
}

/** Verbindet Reihen von Ecken zu Dreiecken, jede zweite Reihe ist um eine halbe Masche versetzt. */
function weave(heap: Heap, wide: number, rows: number, seen: (i: number, j: number) => boolean): void {
  for (let j = 0; j < rows; j++) for (let i = 0; i < wide; i++) {
    const a = j * (wide + 1) + i, b = a + 1, c = a + wide + 1, f = c + 1;
    if (seen(i, j)) for (const t of j % 2 ? [[a, b, f], [a, f, c]] : [[a, b, c], [b, f, c]]) heap.triangle(t[0]!, t[1]!, t[2]!);
  }
}
/** Netz aus versetzten Dreiecken mit weichen Normalen: Man sieht Asche und Erde, keine Kacheln. */
export function ground(kit: Kit, lie: Lie): BufferGeometry {
  const heap = new Heap(), { noise } = kit, roll = kit.rng("boden"), e = 0.12;
  const sheet = ([x0, x1]: readonly [number, number], step: number, sink: number) => {
    const wide = Math.ceil((x1 - x0) / step), rows = Math.ceil(31.4 / step), known: number[] = [];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= wide; i++) {
      const edge = i === 0 || i === wide || j === 0, x = x0 + (i + (j % 2) * 0.5) * step + (edge ? 0 : (roll() - 0.5) * 0.5 * step), z = 0.3 - j * step + (edge ? 0 : (roll() - 0.5) * 0.5 * step), y = lie.at(x, z), d = lie.gap(x, z);
      const nx = (lie.at(x - e, z) - lie.at(x + e, z)) / (2 * e), nz = (lie.at(x, z - e) - lie.at(x, z + e)) / (2 * e), l = Math.hypot(nx, 1, nz), n: V3 = [nx / l, 1 / l, nz / l];
      // Asche liegt hell in den Senken und fehlt an Hängen. Zum Stein hin ist der Boden zu Schlacke verglast: dunkel und glatt.
      const flat = smooth(0.8, 0.97, n[1]), ash = flat * smooth(0.42, 0.62, noise(x * 0.42, z * 0.42, 41)), slag = smooth(12, 7, d) * smooth(2.4, 4.4, d) * smooth(0.44, 0.52, noise(x * 0.55, z * 0.55, 47) + 0.06 * (noise(x * 4, z * 4, 3) - 0.5));
      known.push(heap.corner([x, y - sink, z], n, { tone: clamp(-0.35 + 0.85 * ash - 0.6 * slag + 0.5 * (noise(x * 1.9, z * 1.9, 53) - 0.5), -1, 1), dirt: 0.75 * slag, rough: clamp(0.5 - 0.4 * ash - 0.5 * slag) }));
    }
    // Hinter der Vorderkante des Steins sieht niemand den Boden.
    weave(heap, wide, rows, (i, j) => lie.gap(x0 + i * step, 0.3 - j * step) >= -1.6);
  };
  sheet([3, 37], 0.3, 0); sheet([-9, 4], 1.1, 0.12); sheet([36, 49], 1.1, 0.12);
  return heap.done();
}
