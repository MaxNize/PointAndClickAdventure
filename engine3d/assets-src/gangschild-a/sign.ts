// Gangschild im Magazin: drei Bretter an zwei Eisenstangen, darauf ein gemalter Buchstabe. A, H und G haben dieselbe Tafel, dieselbe Farbe
// und dieselbe Schrift, nur die Spur am Rand ist eine andere (`Mark`). Ursprung: unter dem Schild auf dem Boden, Schauseite +Z.
import type { BufferGeometry } from "three";
import { cast, studs } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { type Goods, shelve, stack } from "../kit/stores.ts";
import type { AssetDef, Kit } from "../kit/types.ts";
import { plankOf } from "../lehrsaal-huelle/slab.ts";
import { type Letter, letter } from "./letters.ts";

/** Maße wie der Graukasten in base.json. `front`: Vorderseite der Bretter */
export const SIGN = { w: 0.62, h: 0.36, y: 2.95, thick: 0.024, front: 0.012, rod: 0.26, top: 4.2 } as const;
const { w: W, h: H, y: Y, thick: T, front: F } = SIGN, PLANKS = 3;
/** Was an diesem Schild anders ist: Farbe auf den Brettern und Dinge daran, beides mit der Mitte der Tafel als Ursprung */
export type Mark = { paint?(kit: Kit, g: BufferGeometry): void; things?(kit: Kit): Goods };

const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Bretter quer, jedes ein wenig anders lang und gebeizt */
function boards(kit: Kit, id: string): BufferGeometry[] {
  const random = kit.rng(`bretter-${id}`), high = H / PLANKS;
  return Array.from({ length: PLANKS }, (_, i) => {
    const plank = plankOf(kit, high - 0.0015, W - random() * 0.008, T, { rows: 14, bevel: 0.003, tone: 0.25 + random() * 0.25 });
    return own(kit.place(kit.refine(plank, 0.045), { at: [0, (i - 1) * high, 0], rotate: [0, 0, 90] }));
  });
}
/** Gemalte Linie rundum */
function border(kit: Kit): BufferGeometry[] {
  const x = W / 2 - 0.026, y = H / 2 - 0.026, thin = 0.005, line = (w: number, h: number, at: V3) => own(kit.paint(kit.place(kit.refine(kit.bevelBox(w, h, 0.0012, { bevel: 0, rim: 0 }), 0.04), { at }), { tone: 0.35, where: ([a, b]) => 0.5 + kit.noise(a * 30, b * 30, 7) * 0.6 }));
  return [-1, 1].flatMap((s) => [line(2 * x + thin, thin, [0, s * y, F + 0.0006]), line(thin, 2 * y - thin, [s * x, 0, F + 0.0006])]);
}
/** Bügel über der Oberkante, Öse und Stange bis zum Balken */
function irons(kit: Kit): BufferGeometry[] {
  return [-SIGN.rod, SIGN.rod].flatMap((x) => {
    const band = [-1, 1].map((s) => kit.place(kit.bevelBox(0.026, H * 0.42, 0.004, { bevel: 0.001, segments: 1, rim: 0 }), { at: [x, H * 0.3, s * (T / 2 + 0.002)] }));
    const over = kit.place(kit.bevelBox(0.026, 0.005, T + 0.008, { bevel: 0.001, segments: 1, rim: 0 }), { at: [x, H / 2 + 0.0025, 0] });
    const eye = kit.tube(kit.circle(0.017, 14).map(([a, b]): V3 => [x + a, H / 2 + 0.02 + b, 0]), 0.0042, { closed: true, radial: 7 });
    const hook = kit.tube([[x, H / 2 + 0.034, 0.011], [x, H / 2 + 0.03, 0], [x, H / 2 + 0.038, -0.011], [x, H / 2 + 0.056, -0.009], [x, H / 2 + 0.072, 0], [x, SIGN.top - Y, 0]], 0.0052, { radial: 7 });
    const nail = studs([0.1, 0.36].map((t) => [[x, H / 2 - H * t, T / 2 + 0.004], [0, 0, 1]] as const), 0.0062);
    return [...band, over, eye, hook, nail].map((g) => cast(g, { wear: 0.5, tone: -0.1 }));
  });
}

export function signOf(id: Letter, { paint, things }: Mark): AssetDef {
  return defineAsset({
    id: `gangschild-${id}`,
    budget: { triangles: 9000, size: [W, SIGN.top - Y + H / 2, 0.06], tolerance: 0.06 },
    build(kit) {
      kit.ambient({ distance: 0.05, detail: 0, ground: false, wall: false });
      const wood = boards(kit, id), lines = [...border(kit), kit.place(letter(kit, id), { at: [0, 0, F - 0.0002] })];
      for (const g of [...wood, ...lines]) paint?.(kit, g);
      const body = shelve(kit, { "holz-dunkel": wood }), fine = shelve(kit, stack({ putz: lines, gusseisen: irons(kit) }, things?.(kit) ?? {}));
      // Den Schatten wirft die Tafel allein.
      for (const mesh of fine) mesh.userData.castShadow = false;
      const all = kit.group(...body, ...fine);
      all.position.y = Y;
      return kit.group(all, kit.hotspot(`hotspot-gang-${id}`, kit.place(kit.bevelBox(W + 0.06, H + 0.06, 0.1, { bevel: 0, rim: 0 }), { at: [0, Y, 0] })));
    },
  });
}
