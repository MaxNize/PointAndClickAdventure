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
  for (let i = 0; i < 118; i++) { const a = i * 2.39996, q = Math.sqrt((i + 0.5) / 118), r = (0.062 - 0.028 * q) * (0.65 + 0.7 * random()); ball([Math.cos(a) * q * 0.3, LEVEL + 0.045 + 0.13 * (1 - q * q) + 0.02 * random(), Math.sin(a) * q * 0.3], r); }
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
    const ladle = [bowl, handle].map((g) => cast(kit.place(g, { at: [0, y, 0], rotate: [0, -28, 0] }), { wear: 0.6, dirt: 0.3 })), stone = kit.place(kit.deform(kit.lathe(Array.from({ length: 17 }, (_, i) => { const a = (Math.PI * i) / 16; return [Math.sin(a) * 0.084, -Math.cos(a) * 0.075] as const; }), { segments: 26, bevel: 0 }), (p) => { p.multiplyScalar(0.82 + 0.4 * kit.noise(p.x * 17, p.y * 17, p.z * 17) + 0.05 * kit.noise(p.x * 70, p.y * 70, p.z * 70)); }), { at: [0, y + 0.08, 0] });
    const crust = kit.merge(Array.from({ length: 11 }, (_, i) => { const a = i * 2.4, v = -0.7 + (1.3 * i) / 10, q = Math.sqrt(1 - v * v); return kit.place(kit.deform(kit.bevelBox(0.05, 0.042, 0.016, { bevel: 0.006, segments: 1, rim: 0 }), (p) => { p.multiplyScalar(0.8 + 0.5 * kit.noise(p.x * 40 + i, p.y * 40, 1)); }), { at: [Math.cos(a) * q * 0.078, y + 0.08 + v * 0.07, Math.sin(a) * q * 0.078], rotate: [-v * 60, 90 - (a * 180) / Math.PI, i * 31] }); }));
    const lit = kit.mesh(stone, "leuchten-kristall"); lit.userData.glow = 0.75;
    return kit.group(kit.part("r03-schaum", foam), kit.part("r03-stein", kit.mesh(kit.merge(ladle), "gusseisen"), lit, kit.mesh(kit.paint(crust, { tone: 0.2, dirt: 0.3 }), "stein")));
  },
});
