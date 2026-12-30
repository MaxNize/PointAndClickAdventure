// Zwei Farbballen am Halter: gepolstertes Leder an einem Holzgriff, damit tupft man die Schwärze auf den Satz.
import { cast } from "../kit/fittings.ts";
import { spindle } from "../kit/joinery.ts";
import { type Goods, put, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";
import { RACK } from "./layout.ts";

/** Ballen mit der Polsterung nach unten, Hals bei y = 0 */
function ball(kit: Kit, tone: number): Goods {
  const pad = kit.lathe([[0, -0.115], [0.03, -0.113], [0.056, -0.104], [0.073, -0.085], [0.078, -0.064], [0.074, -0.044], [0.06, -0.026], [0.036, -0.012], [0.024, 0], [0.027, 0.012], [0, 0.012]], { segments: 26, bevel: 0, crease: 70 });
  // Das Leder ist am Hals zusammengerafft: Falten, die zum Boden hin auslaufen
  const folds = kit.deform(pad, (p) => { const r = Math.hypot(p.x, p.z), a = Math.atan2(p.z, p.x), k = Math.min(1, Math.max(0, (p.y + 0.09) / 0.07)); if (r > 0.01) { const s = 1 + 0.085 * k * Math.sin(a * 13); p.x *= s; p.z *= s; } });
  kit.paint(folds, { tone, wear: 0.15 });
  kit.paint(folds, { tone: -0.8, dirt: 0.9, where: ([, y]) => Math.min(1, Math.max(0, (-0.05 - y) / 0.025)) });
  folds.userData.painted = true;
  const grip = kit.paint(spindle(kit, [[0, 0.01], [0.02, 0.01], [0.015, 0.03], [0.013, 0.06], [0.019, 0.1], [0.021, 0.125], [0.014, 0.145], [0, 0.149]], 12), { tone: 0.25, wear: 0.6 });
  grip.userData.painted = true;
  return { leder: [folds], holz: [grip], "eisen-matt": [kit.paint(kit.lathe([[0.024, -0.004], [0.0285, -0.004], [0.0285, 0.007], [0.024, 0.007]], { segments: 14, bevel: 0 }), { tone: -0.5 })] };
}

export function balls(kit: Kit): Goods {
  const [x, y, z] = RACK, out = 0.13, places = [0.045, -0.13];
  const collar = kit.place(kit.lathe([[0.035, -0.022], [0.052, -0.022], [0.052, 0.022], [0.035, 0.022]], { segments: 18, bevel: 0 }), { at: [x, y, z] });
  const arm = kit.tube([[x + 0.03, y, z], [x + out - 0.045, y, z], [x + out - 0.045, y, z - 0.21]], 0.008, { radial: 7, bend: 0.02 });
  const rings = places.map((dz) => kit.place(kit.tube(kit.ring(0.036, 14, { axis: "y" }), 0.0055, { radial: 6, closed: true, bend: 0 }), { at: [x + out, y, z + dz] }));
  return stack({ gusseisen: [cast(collar, { axis: 1 })], nietenstahl: [arm, ...rings] }, ...places.map((dz, i) => put(kit, ball(kit, i ? -0.2 : 0.1), { at: [x + out, y + 0.004, z + dz], rotate: [i ? 3 : -4, i * 70, 2] })));
}
