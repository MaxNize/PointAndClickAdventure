// Rest eines Geländers an der Kante: drei Eisenpfosten mit Fußplatten. Zwischen den ersten beiden hält der Handlauf, dahinter ist er abgerissen
// und hängt gebogen zum Boden.
import type { BufferGeometry } from "three";
import type { V3 } from "../kit/index.ts";
import type { Kit } from "../kit/types.ts";

function post(kit: Kit, x: number, lean: V3): BufferGeometry {
  const pole = kit.lathe([[0, 0], [0.021, 0], [0.021, 0.12], [0.03, 0.135], [0.021, 0.15], [0.018, 0.74], [0.028, 0.755], [0.028, 0.79], [0.016, 0.8], [0.032, 0.835], [0.024, 0.87], [0, 0.885]], { segments: 12, bevel: 0 });
  const plate = kit.bevelBox(0.13, 0.014, 0.13, { bevel: 0.003, rim: 0 }), bolts = kit.rivets([[-0.045, 0.014, -0.045], [0.045, 0.014, -0.045], [-0.045, 0.014, 0.045], [0.045, 0.014, 0.045]], { radius: 0.01, style: "hex", up: [0, 1, 0] });
  return kit.place(kit.merge(pole, kit.place(plate, { at: [0, 0.007, 0] }), bolts), { at: [x, 0, 0], rotate: lean });
}
export function railing(kit: Kit): BufferGeometry {
  const bar = (points: V3[], r: number) => kit.tube(points, r, { radial: 8, bend: 0.03 });
  return kit.merge(
    post(kit, -0.85, [0, 0, 2]), post(kit, 0, [-3, 0, -1]), post(kit, 0.88, [-16, 0, -11]),
    bar([[-0.98, 0.768, 0], [-0.88, 0.77, 0], [-0.02, 0.768, -0.036], [0.16, 0.76, -0.04], [0.34, 0.66, -0.02], [0.5, 0.42, 0.05], [0.6, 0.16, 0.13], [0.68, 0.025, 0.2]], 0.0165),
    bar([[-0.93, 0.44, 0.002], [-0.02, 0.44, -0.022], [0.12, 0.432, -0.02], [0.21, 0.4, 0]], 0.0105), bar([[0.95, 0.42, -0.12], [0.8, 0.44, -0.11], [0.7, 0.47, -0.07]], 0.0105),
  );
}
