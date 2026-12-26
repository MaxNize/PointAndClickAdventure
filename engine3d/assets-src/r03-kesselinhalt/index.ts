// Was im Projekt von Novitas aus dem Kessel kommt: der Schaum, der beim falschen Rühren über den Rand steigt, und am Ende der Leuchtstein
// auf der Schaumkelle. Ursprung wie `kessel-dreibein`, die Höhen folgen dessen Rand.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { LEVEL, RIM } from "../kessel-dreibein/pot.ts";

/** Schaumberg aus Kugelkappen: außen klein, in der Mitte groß, zwei Zungen laufen über den Rand */
function froth(kit: Kit): BufferGeometry[] {
  const random = kit.rng("schaum"), out: BufferGeometry[] = [], ball = (at: V3, r: number) => out.push(kit.place(kit.lathe([[0, -r * 0.4], [r * 0.9, -r * 0.4], [r, 0], [r * 0.82, r * 0.56], [r * 0.42, r * 0.9], [0, r]], { segments: r > 0.045 ? 16 : 11, bevel: 0, crease: 70 }), { at, rotate: [(random() - 0.5) * 50, random() * 90, (random() - 0.5) * 50] }));
  for (let i = 0; i < 118; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 118), r = (0.062 - 0.028 * q) * (0.42 + 1.05 * random() ** 1.6); ball([Math.cos(a) * q * 0.3, LEVEL + 0.045 + 0.13 * (1 - q * q) + 0.02 * random(), Math.sin(a) * q * 0.3], r); }
  for (const [deg, long] of [[74, 0.2], [198, 0.12], [118, 0.09]] as const) for (let i = 0; i < 13; i++) { const t = i / 12, a = ((deg + (random() - 0.5) * 15) * Math.PI) / 180, q = RIM.r + 0.012 + 0.036 * Math.sin(Math.min(1, t * 2) * (Math.PI / 2)); ball([Math.cos(a) * q, RIM.y + 0.018 - t * long, Math.sin(a) * q], 0.026 * (1.15 - 0.6 * t) * (0.7 + 0.6 * random())); }
  return out;
}

export default defineAsset({
  id: "r03-kesselinhalt",
  budget: { triangles: 20000, size: [0.86, 0.55, 0.72], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.07, wall: false, ground: false });
    const foam = kit.mesh(kit.merge(froth(kit)), "leuchten-eis", { castShadow: false }); foam.userData.glow = 0.2;
    const y = 1.215, bowl = kit.lathe([[0, 0], [0.05, 0.004], [0.088, 0.026], [0.1, 0.05], [0.104, 0.052], [0.1, 0.055], [0.084, 0.03], [0.048, 0.009], [0, 0.005]], { segments: 34, bevel: 0 }), handle = kit.tube([[0.098, 0.05, 0], [0.16, 0.03, 0], [0.33, -0.172, 0], [0.52, -0.19, 0]], 0.0075, { radial: 8, bend: 0.06 });
    // Der Stiel liegt auf dem Rand des Kessels auf
    const ladle = [bowl, handle].map((g) => cast(kit.place(g, { at: [0, y, 0], rotate: [0, -28, 0] }), { wear: 0.6, dirt: 0.3 }));
    // Der gekochte Stein: ein Igel aus Kristallen, unten sitzt er noch in seiner Kruste
    const random = kit.rng("kristalle"), mid = y + 0.075, points = Array.from({ length: 64 }, (_, i) => {
      const v = 1 - (2 * (i + 0.5)) / 64, a = i * 2.39996, r = 0.007 + 0.015 * random() ** 1.5, long = 0.045 + 0.058 * random() ** 1.4 * (v > -0.2 ? 1 : 0.4), n = kit.lathe([[0, 0], [r, 0], [r * 0.92, long * 0.72], [0, long]], { segments: 6, bevel: 0, crease: 20 });
      return kit.place(kit.place(n, { rotate: [(random() - 0.5) * 34, 0, (Math.acos(v) * 180) / Math.PI + (random() - 0.5) * 30] }), { at: [0, mid, 0], rotate: [0, (a * 180) / Math.PI, 0] });
    });
    const crust = kit.deform(kit.lathe([[0, -0.07], [0.04, -0.064], [0.068, -0.04], [0.08, -0.01], [0.073, 0.004], [0.06, -0.006], [0, -0.01]], { segments: 30, bevel: 0 }), (p) => { const k = 0.86 + 0.34 * kit.noise(p.x * 30, p.y * 30, p.z * 30); p.x *= k; p.z *= k; p.y = p.y * (0.8 + 0.4 * kit.noise(p.x * 44, 2, p.z * 44)) + mid; });
    const lit = kit.mesh(kit.merge(points), "leuchten-kristall"); lit.userData.glow = 0.6;
    return kit.group(kit.part("r03-schaum", foam), kit.part("r03-stein", kit.mesh(kit.merge(ladle), "gusseisen"), lit, kit.mesh(kit.paint(crust, { tone: 0.2, dirt: 0.3 }), "stein")));
  },
});
