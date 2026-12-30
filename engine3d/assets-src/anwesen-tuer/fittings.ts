// Beschlag der Salontür: lange Schilde mit geschwungener Klinke auf beiden Flügeln, Schlüsselloch, Stoßblech am Boden, drei Bänder je Flügel.
import type { BufferGeometry } from "three";
import { rivets } from "../kit/hardware.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { GRIP, LEAF } from "./leaf.ts";

const FACE = LEAF.thick / 2, X = 0.082;
/** Schild: schmal, oben und unten in einer Spitze */
const PLATE: V2[] = [[-0.024, -0.14], [-0.011, -0.158], [0, -0.182], [0.011, -0.158], [0.024, -0.14], [0.024, 0.09], [0.011, 0.108], [0, 0.132], [-0.011, 0.108], [-0.024, 0.09]];
const KEY: V2[] = [[-0.0035, -0.112], [0.0035, -0.112], [0.0028, -0.095], [0.0058, -0.087], [0, -0.079], [-0.0058, -0.087], [-0.0028, -0.095]];

export function fittings(kit: Kit): { silver: BufferGeometry[]; iron: BufferGeometry[] } {
  const silver: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    const at = (g: BufferGeometry, p: V3 = [0, 0, 0]) => kit.place(g, { at: [s * X + p[0], GRIP + p[1], FACE + p[2]] });
    silver.push(
      at(kit.extrude({ outline: PLATE, holes: [[...KEY].reverse()] }, { depth: 0.005, bevel: 0.0016, segments: 1, rim: 0 })), at(kit.place(kit.lathe([[0, 0], [0.019, 0], [0.019, 0.005], [0.011, 0.011], [0.01, 0.034], [0, 0.036]], { segments: 14, bevel: 0 }), { rotate: [90, 0, 0] }), [0, 0, 0.004]),
      at(kit.tube([[0, 0, 0.034], [s * 0.02, 0.002, 0.046], [s * 0.06, 0.006, 0.048], [s * 0.1, -0.002, 0.046], [s * 0.128, -0.014, 0.044], [s * 0.14, -0.004, 0.044]], 0.0085, { bend: 0.012, bendSegments: 3, radial: 8, taper: (t: number) => 1.05 - 0.45 * t })),
      kit.place(kit.bevelBox(LEAF.w - 0.05, 0.15, 0.003, { bevel: 0.0012, segments: 1, rim: 0 }), { at: [s * (LEAF.w / 2 + 0.004), 0.115, FACE + 0.0012] }),
      rivets([-1, 1].flatMap((u) => [0.055, 0.175].map((y): V3 => [s * (LEAF.w / 2 + 0.004) + u * 0.32, y, FACE + 0.003])), { radius: 0.005, style: "round", segments: 6 }),
    );
    for (const y of [0.34, 1.36, 2.38]) iron.push(kit.place(kit.lathe([[0, -0.07], [0.006, -0.066], [0.0105, -0.055], [0.0105, 0.055], [0.006, 0.066], [0, 0.07]], { segments: 8, bevel: 0 }), { at: [s * (LEAF.w + 0.003), y, FACE + 0.002] }));
  }
  return { silver, iron };
}
