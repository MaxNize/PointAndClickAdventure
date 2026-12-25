// Kasten der Box: vier Bretter, an den Ecken von Hand gezinkt, nach unten etwas breiter. Jede Zinke sitzt ein wenig anders.
import type { BufferGeometry } from "three";
import { walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { fineGrain } from "./lid.ts";

/** Kasten oben gemessen, `flare` macht ihn unten breiter. `seam`: Höhe der Fuge zum Deckel */
export const BODY = { w: 0.196, d: 0.14, seam: 0.089, thick: 0.009, flare: 0.09 } as const;
const { w: W, d: D, seam: H, thick: T } = BODY;

/** Stellt die Wände schräg: Am Boden ist der Kasten um `flare` breiter als an der Fuge */
export const flare = (kit: Kit, g: BufferGeometry): BufferGeometry => kit.deform(g, (p) => { const k = 1 + BODY.flare * (1 - p.y / H); p.x *= k; p.z *= k; });
export const flared = (v: number, y: number): number => v * (1 + BODY.flare * (1 - y / H));

type Tail = { y: number; wide: number; narrow: number };
const TAILS = [0.0165, 0.0445, 0.0725] as const;

/** Schwalbenschwänze einer Ecke, dazwischen bleiben die Zinken des Seitenbretts stehen */
function corner(random: () => number): { tails: Tail[]; pins: V2[][] } {
  const tails = TAILS.map((y): Tail => ({ y: y + (random() - 0.5) * 0.003, wide: 0.0098 + (random() - 0.5) * 0.0016, narrow: 0.0074 + (random() - 0.5) * 0.0012 })), gap = 0.00025;
  const lows = [...tails.map((t) => [t.y - t.narrow, t.y - t.wide] as const), [H, H] as const], highs = [[0, 0] as const, ...tails.map((t) => [t.y + t.narrow, t.y + t.wide] as const)];
  const pins = highs.map(([a, b], i): V2[] => { const [c, d] = lows[i]!; return [[-T, a + gap], [0, b + gap], [0, d - gap], [-T, c - gap]]; });
  return { tails, pins };
}

const edge = (tails: Tail[]): V2[] => tails.flatMap(({ y, wide, narrow }): V2[] => [[-T, y - narrow], [0, y - wide], [0, y + wide], [-T, y + narrow]]);

export function body(kit: Kit): BufferGeometry {
  const random = kit.rng("zinken"), wood: BufferGeometry[] = [], add = (g: BufferGeometry, at: V3, tone: number) => wood.push(walnut(kit, flare(kit, kit.place(g, { at })), tone, { spread: 0.1, wear: 0.6 }));
  for (const s of [1, -1]) {
    const right = corner(random), left = corner(random);
    const outline: V2[] = [[-W / 2 + T, 0], [W / 2 - T, 0], ...edge(right.tails).map(([x, y]): V2 => [W / 2 + x, y]), [W / 2 - T, H], [-W / 2 + T, H], ...edge(left.tails).reverse().map(([x, y]): V2 => [-W / 2 - x, y])];
    add(kit.refine(kit.uv(kit.extrude(outline, { depth: T, bevel: 0.0007, segments: 1, rim: 0.003 }), "grain", { along: "x" }), 0.02), [0, 0, s > 0 ? D / 2 - T : -D / 2], 0.05);
    // Stirnholz ist dunkler, die Zinken stehen einen Hauch vor
    for (const [sign, pins] of [[1, right.pins], [-1, left.pins]] as const) for (const pin of pins) {
      const shape = pin.map(([x, y]): V2 => [sign * (W / 2 + x + (x === 0 ? 0.0003 : 0)), y]);
      add(kit.extrude(sign > 0 ? shape : [...shape].reverse(), { depth: T + 0.0003, bevel: 0.0006, segments: 1, rim: 0 }), [0, 0, s > 0 ? D / 2 - T : -D / 2 - 0.0003], -0.45);
    }
    add(kit.refine(kit.board(T, H, D - 2 * T, { bevel: 0.0007, segments: 1 }), 0.02), [s * (W / 2 - T / 2), H / 2, 0], -0.05);
  }
  add(kit.board(W - 2 * T, 0.007, D - 2 * T, { bevel: 0, rim: 0 }), [0, 0.0055, 0], -0.2);
  // Kloben hinter dem Überwurf
  add(kit.board(0.016, 0.017, 0.0095, { bevel: 0.0015, segments: 1, rim: 0 }), [0, H - 0.012, D / 2 + 0.0042], -0.1);
  return fineGrain(kit.merge(wood));
}
