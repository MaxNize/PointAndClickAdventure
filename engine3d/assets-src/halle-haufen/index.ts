// Haufen auf dem gewischten Boden der Halle (Kapitel 3): nasser Schlamm, darauf zwei kleine Teile aus Metall. Umriss höchstens
// 0,8 × 0,7 m. Ursprung: Mitte auf dem Boden.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import { finish, type Placement, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const RINGS = 20, SECTORS = 54, WIDE = 0.385, DEEP = 0.335;
/** Höhe des Schlamms: in der Mitte ein zusammengesackter Berg, außen ein dünner Fladen */
function heightAt(kit: Kit, x: number, z: number): number {
  const a = Math.atan2(z / DEEP, x / WIDE), r = Math.hypot(x / WIDE, z / DEEP) / (0.84 + 0.16 * Math.sin(a * 3 + 1) * Math.cos(a * 2)), rim = Math.max(0, 1 - r * r);
  const lumps = kit.noise(x * 11, z * 11, 5) * 0.6 + kit.noise(x * 26, z * 26, 9) * 0.25, slump = Math.max(0, 1 - ((x + 0.05) ** 2 + ((z + 0.04) * 1.15) ** 2) / 0.095);
  return 0.002 + 0.03 * Math.sqrt(rim) * (0.5 + lumps) + slump ** 1.8 * (0.09 + 0.13 * lumps);
}
/** Schlamm als Netz aus Ringen. `up` ist der Stand des Wassers darauf: Es bleibt in den Senken, die Klumpen schauen heraus */
function mud(kit: Kit, up: (x: number, z: number) => number): BufferGeometry {
  const points: number[] = [], index: number[] = [];
  for (let j = 0; j <= RINGS; j++) for (let i = 0; i < SECTORS; i++) {
    const a = (i / SECTORS) * Math.PI * 2, edge = 0.84 + 0.16 * Math.sin(a * 3 + 1) * Math.cos(a * 2) + 0.035 * (kit.noise(Math.cos(a) * 5, Math.sin(a) * 5, 2) - 0.5), r = (j / RINGS) * edge, x = Math.cos(a) * r * WIDE, z = Math.sin(a) * r * DEEP;
    points.push(x, j === RINGS ? 0 : heightAt(kit, x, z) + up(x, z), z);
    if (j < RINGS) { const p = j * SECTORS + i, q = j * SECTORS + ((i + 1) % SECTORS); index.push(p, q, p + SECTORS, q, q + SECTORS, p + SECTORS); }
  }
  return finish({ points, index }, { crease: 70 });
}
/** Legt etwas Flaches auf den Hang: Neigung aus dem Gefälle, `sink` drückt es ein */
function onto(kit: Kit, [x, , z]: V3, turn: number, sink: number): Placement[] {
  const e = 0.03, tilt = (a: number, b: number) => (Math.atan2(a - b, 2 * e) * 180) / Math.PI;
  return [{ rotate: [0, turn, 0] }, { rotate: [tilt(heightAt(kit, x, z - e), heightAt(kit, x, z + e)), 0, tilt(heightAt(kit, x + e, z), heightAt(kit, x - e, z))], at: [x, heightAt(kit, x, z) + sink, z] }];
}
const circle = (r: number, at: V3 = [0, 0, 0]): V3[] => Array.from({ length: 16 }, (_, i): V3 => [at[0] + Math.cos((i / 8) * Math.PI) * r, at[1], at[2] + Math.sin((i / 8) * Math.PI) * r]);

/** Ring mit drei Schlüsseln, flach ausgebreitet */
function keys(kit: Kit): BufferGeometry {
  const one = (long: number, turn: number) => kit.place(kit.merge(kit.tube(circle(0.0125, [0.012, 0, 0]), 0.0026, { closed: true, radial: 6 }), kit.tube([[0.024, 0, 0], [0.024 + long, 0, 0]], 0.0036, { radial: 8 }), kit.place(kit.bevelBox(0.015, 0.005, 0.02, { bevel: 0.0008, segments: 1, rim: 0 }), { at: [0.018 + long, 0, 0.011] })), { at: [Math.cos((turn * Math.PI) / 180) * 0.03, 0.002, -Math.sin((turn * Math.PI) / 180) * 0.03], rotate: [0, turn, 0] });
  return kit.merge(kit.tube(circle(0.034), 0.0024, { closed: true, radial: 7 }), one(0.066, -18), one(0.054, -58), one(0.074, -102));
}
/** Schild mit Rand und zwei Löchern */
const plate = (kit: Kit): BufferGeometry => {
  const at = (g: BufferGeometry) => kit.place(g, { rotate: [-90, 0, 0] }), line: V3[] = [[-0.036, 0.0052, -0.021], [0.036, 0.0052, -0.021], [0.036, 0.0052, 0.021], [-0.036, 0.0052, 0.021]];
  return kit.merge(at(kit.extrude({ outline: kit.roundCorners([[-0.042, -0.027], [0.042, -0.027], [0.042, 0.027], [-0.042, 0.027]], 0.008, { segments: 4 }), holes: [-1, 1].map((s) => kit.circle(0.0028, 10, [s * 0.036, 0]).reverse()) }, { depth: 0.004, bevel: 0.0009, segments: 1, rim: 0 })), kit.tube(line, 0.0011, { closed: true, radial: 5, bend: 0.004 }));
};

export default defineAsset({
  id: "halle-haufen",
  budget: { triangles: 9000, size: [0.72, 0.21, 0.62], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.02, detail: 0.05, ground: true, wall: false });
    const own = (g: BufferGeometry) => { g.userData.painted = true; return g; }, set = (g: BufferGeometry, steps: Placement[]) => steps.reduce((o, step) => kit.place(o, step), g);
    // Unten feucht und dunkel, auf den Klumpen schon angetrocknet. Der Schlüsselbund folgt jeder Mulde, das Schild ist steif
    const body = kit.paint(kit.paint(mud(kit, () => 0), { tone: 0.4, dirt: 0.7 }), { tone: 0.9, dirt: 1, where: ([x, y, z]) => Math.max(0, kit.noise(x * 26, z * 26, 9) - 0.45) * 1.6 * Math.min(1, y / 0.08) });
    const bunch = kit.deform(kit.refine(kit.place(keys(kit), { scale: 1.15, at: [0.13, 0, 0.15], rotate: [0, 10, 0] }), 0.02), (p) => { p.y += heightAt(kit, p.x, p.z) + 0.001; }), sign = set(kit.place(plate(kit), { scale: 1.15 }), onto(kit, [-0.13, 0, 0.15], 16, 0.001));
    const badge = own(kit.paint(kit.paintWear(sign, { amount: 0.7, dirt: 0.5 }), { tone: -0.5, dirt: 1, where: ([x, , z]) => (kit.noise(x * 60, z * 60, 4) > 0.52 ? 0.85 : 0) }));
    return kit.group(
      kit.part("halle-haufen", kit.pivot("schlamm", [0, 0, 0], kit.mesh(own(body), "leder")), kit.pivot("schlamm-nass", [0, 0, 0], kit.mesh(mud(kit, (x, z) => 0.0045 - 0.015 * kit.noise(x * 15, z * 15, 7) - 0.12 * Math.max(0, heightAt(kit, x, z) - 0.05)), "glas-rauch", { castShadow: false })), kit.pivot("schlamm-metall", [0, 0, 0], kit.mesh(own(kit.paintWear(bunch, { amount: 0.8, dirt: 0.5 })), "eisen-matt"), kit.mesh(badge, "messing"))),
      kit.hotspot("hotspot-haufen", kit.place(kit.bevelBox(0.84, 0.3, 0.74, { bevel: 0 }), { at: [0, 0.13, 0] })),
    );
  },
});
