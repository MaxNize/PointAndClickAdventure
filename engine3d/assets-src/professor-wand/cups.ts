// Zwei Hakenleisten mit je sieben geklebten Tassen und Krügen. Keine gleicht der anderen: Form, Größe, Bruch und Lage sind je Haken eigen.
// Ansicht der Wand: X nach rechts, Y nach oben, Z in den Raum, Mitte der Leiste im Ursprung.
import type { MaterialName } from "../../src/materials/names.ts";
import { crock, SHAPES } from "../kit/crocks.ts";
import { cast } from "../kit/fittings.ts";
import { bead } from "../kit/mend.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

const HOOK = 0.062;
type Piece = { shape: keyof typeof SHAPES; r: number; h: number; clay: MaterialName; tone: number; count: number; gone?: number; odd?: MaterialName; turn: number; tilt: number };
/** Von links nach rechts, je Seite sieben */
const SETS: Record<"links" | "rechts", readonly Piece[]> = {
  links: [
    { shape: "tasse", r: 0.044, h: 0.07, clay: "papier", tone: 0.7, count: 8, turn: 24, tilt: 9 }, { shape: "krug", r: 0.053, h: 0.125, clay: "stein", tone: 0.7, count: 11, odd: "papier", turn: -14, tilt: 5 },
    { shape: "becher", r: 0.036, h: 0.082, clay: "putz", tone: 0.9, count: 7, turn: 31, tilt: 12 }, { shape: "schale", r: 0.055, h: 0.056, clay: "papier", tone: 0.35, count: 9, gone: 1, turn: -28, tilt: 7 },
    { shape: "tasse", r: 0.04, h: 0.08, clay: "stein", tone: 0.4, count: 8, odd: "papier", turn: 12, tilt: 14 }, { shape: "krug", r: 0.046, h: 0.105, clay: "papier", tone: 0.55, count: 10, turn: 38, tilt: 4 }, { shape: "becher", r: 0.04, h: 0.07, clay: "papier", tone: 0.1, count: 7, odd: "stein", turn: -20, tilt: 10 },
  ],
  rechts: [
    { shape: "becher", r: 0.041, h: 0.092, clay: "papier", tone: 0.6, count: 9, gone: 1, turn: -30, tilt: 8 }, { shape: "tasse", r: 0.047, h: 0.066, clay: "putz", tone: 1, count: 8, odd: "papier", turn: 18, tilt: 12 },
    { shape: "schale", r: 0.05, h: 0.05, clay: "stein", tone: 0.6, count: 7, turn: 34, tilt: 6 }, { shape: "krug", r: 0.056, h: 0.115, clay: "papier", tone: 0.4, count: 12, odd: "stein", turn: -10, tilt: 5 },
    { shape: "tasse", r: 0.038, h: 0.06, clay: "papier", tone: 0.8, count: 6, turn: -36, tilt: 15 }, { shape: "becher", r: 0.037, h: 0.1, clay: "stein", tone: 0.3, count: 9, turn: 22, tilt: 9 }, { shape: "tasse", r: 0.045, h: 0.077, clay: "putz", tone: 0.75, count: 9, odd: "stein", turn: -16, tilt: 11 },
  ],
};
/** Hängt am Henkel: Die Achse liegt entlang der Leiste, die Öffnung zeigt schräg nach unten */
function hung(kit: Kit, { shape, r, h, clay, tone, count, gone, odd, turn, tilt }: Piece, x: number, seed: string): Goods {
  const out = 0.03, high = h * 0.76, low = h * 0.28, mug = crock(kit, { line: SHAPES[shape](r, h), count, seed, clay, tone, ...(gone && { gone }), ...(odd && { odd: { material: odd, count: 2, tone: 0.4 } }), handle: { low, high, out, thick: 0.0048 }, fine: 3, far: true });
  const drop = Math.max(...SHAPES[shape](r, h).filter(([, y]) => y > low && y < high).map(([v]) => v)) + out - 0.006;
  return put(kit, put(kit, put(kit, mug, { at: [-drop, -(low + high) / 2, 0] }), { rotate: [0, 0, 90 + tilt] }), { at: [x, -0.004, HOOK], rotate: [0, turn, 0] });
}
function hook(kit: Kit, x: number, bent: number) {
  const g = kit.tube([[0, 0.026, 0.01], [0, 0.026, 0.034], [0, -0.004, 0.046], [0, -0.007, HOOK + 0.006], [0, 0.016, HOOK + 0.018]], 0.0036, { radial: 6, bend: 0.011, bendSegments: 2 });
  return cast(kit.place(g, { at: [x, 0, 0], rotate: [0, bent, 0] }), { wear: 0.6 });
}
export function rail(kit: Kit, side: keyof typeof SETS): Goods {
  const random = kit.rng(`leiste-${side}`), long = 1.12, step = 0.152, set = SETS[side], crack = side === "links" ? 0.215 : -0.1;
  const board = kit.paintWear(kit.paint(kit.refine(kit.place(kit.board(long, 0.072, 0.022, { bevel: 0.004 }), { at: [0, 0.028, 0.012] }), 0.08), { tone: 0.15 }), { amount: 0.8, dirt: 0.4, radius: 0.012 }); board.userData.painted = true;
  const seam = bead(kit, [[crack - 0.016, 0.066, 0.0235], [crack + 0.004, 0.04, 0.0235], [crack - 0.004, 0.022, 0.0235], [crack + 0.018, -0.01, 0.0235]], { r: 0.0048, step: 0.012, seed: 6, high: 0.7 });
  // Um den Bruch in der Leiste ist Zwirn gewickelt
  const twine = Array.from({ length: 5 }, (_, i): V3[] => { const x = crack + 0.032 + i * 0.0055; return [[x, 0.066, 0.002], [x + 0.002, 0.066, 0.0255], [x + 0.003, -0.0105, 0.0255], [x + 0.001, -0.0105, 0.002]]; }).map((path) => kit.tube(path, 0.0025, { radial: 5, bend: 0.004, bendSegments: 1 }));
  const x = (i: number) => (i - 3) * step + (random() - 0.5) * 0.018, spots = set.map((_, i) => x(i));
  return stack({ "holz-dunkel": [board], papier: [kit.paint(seam, { tone: -0.3, wear: 0.4 }), kit.paint(kit.merge(twine), { tone: 0.1, dirt: 0.2 })], gusseisen: [...spots.map((at) => hook(kit, at, (random() - 0.5) * 16)), kit.rivets([[-0.5, 0.03, 0.0235], [0.5, 0.034, 0.0235], [0.02, 0.05, 0.0235]], { radius: 0.0065, style: "slot" })] }, ...set.map((piece, i) => hung(kit, piece, spots[i]!, `${side}-${i}`)));
}
