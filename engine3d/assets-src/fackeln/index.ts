// Zwei Fackeln neben dem Großen Tor: Wandschild, geschwungener Arm, kegeliger Griff, offener Feuerkorb mit Glut.
// Vorlage: foyer/room.svg, die Fackeln bei 781 und 1139. Raumfest, die Wand ist rund: Plätze bei ±19° (foyer-huelle, `anchor:fackel-*`).
// Die Flamme ist ein Effekt (`emit:flamme-*`), die Glut im Korb gehört zum Asset.
import type { BufferGeometry } from "three";
import { defineAsset, type Kit, type V2, type V3 } from "../kit/index.ts";
import { at, MIDDLE } from "../foyer-huelle/plan.ts";
import { cast } from "../siegelpresse/parts.ts";

const PLACES = [["links", -19], ["rechts", 19]] as const, BOWL = { y: 2.3, z: 0.15 };
const RAD = Math.PI / 180;

/** Eine Fackel, Wand bei z = 0, Höhen ab Boden. Auch `wandfackel` baut daraus. */
export function torch(kit: Kit, side: string): { iron: BufferGeometry[]; brass: BufferGeometry[]; coals: BufferGeometry[] } {
  const random = kit.rng(`fackel-${side}`), up = (g: BufferGeometry, y = 0, z = BOWL.z) => kit.place(g, { at: [0, y, z] });
  const shield: V2[] = [[0, -0.15], [0.05, -0.1], [0.062, 0], [0.05, 0.085], [0.022, 0.12], [0, 0.15], [-0.022, 0.12], [-0.05, 0.085], [-0.062, 0], [-0.05, -0.1]];
  const plate = kit.place(kit.extrude(shield, { depth: 0.014, bevel: 0.004, segments: 1, rim: 0 }), { at: [0, 2.06, -0.004] });
  const shaft = up(kit.lathe([[0, 1.868], [0.011, 1.878], [0.014, 1.892], [0.009, 1.905], [0.015, 1.92], [0.024, 2.12], [0.029, 2.215], [0.04, 2.232], [0.052, 2.246], [0, 2.246]], { segments: 10, bevel: 0, crease: 35 }));
  const arm = kit.tube([[0, 2.0, 0.008], [0, 1.985, 0.06], [0, 2.01, 0.105], [0, 2.075, BOWL.z - 0.018]], 0.0105, { bend: 0.03, radial: 6 });
  const brace = kit.tube([[0, 2.13, 0.008], [0, 2.145, 0.06], [0, 2.13, 0.105], [0, 2.118, BOWL.z - 0.02]], 0.0075, { bend: 0.025, radial: 5 });
  // Korb: acht nach außen gebogene Bügel zwischen Bodenteller und Reif, wie der Trapezkelch im Original
  const straps = Array.from({ length: 8 }, (_, i) => { const a = i * 45 + 22.5; return kit.place(kit.tube([[0, 2.244, 0.046], [0, 2.262, 0.07], [0, 2.31, 0.088], [0, 2.35, 0.106], [0, 2.373, 0.12]], 0.0062, { bend: 0, radial: 4 }), { at: [0, 0, BOWL.z], rotate: [0, a, 0] }); });
  const hoop = (r: number, y: number, h: number, t: number) => up(kit.lathe([[r - t, y], [r, y], [r + 0.004, y + h], [r - t + 0.004, y + h]], { segments: 16, bevel: 0, crease: 30 }));
  const cup = up(kit.lathe([[0, 2.246], [0.056, 2.25], [0.082, 2.29], [0.076, 2.29], [0.05, 2.258], [0, 2.256]], { segments: 14, bevel: 0, crease: 40 }));
  const ring = (y: number, r: number) => up(kit.lathe([[r - 0.008, y - 0.007], [r + 0.004, y - 0.005], [r + 0.004, y + 0.005], [r - 0.008, y + 0.007]], { segments: 10, bevel: 0, crease: 50 }));
  const coals = Array.from({ length: 13 }, (_, i) => { const a = i * 137.5 * RAD, r = Math.sqrt(i / 13) * 0.066, s = 0.023 + random() * 0.011; return kit.place(kit.lathe([[0, -s], [s, -s * 0.35], [s * 0.85, s * 0.5], [0, s * 0.8]], { segments: 5, bevel: 0, crease: 10 }), { at: [Math.sin(a) * r, 2.294 + (0.066 - r) * 0.42 + random() * 0.006, BOWL.z + Math.cos(a) * r], rotate: [random() * 50, random() * 90, random() * 50] }); });
  return {
    iron: [plate, shaft, arm, brace, ...straps, hoop(0.096, 2.316, 0.013, 0.006), cup],
    brass: [hoop(0.128, 2.366, 0.018, 0.008), ring(1.945, 0.018), ring(2.19, 0.029), kit.rivets([[0, 2.155, 0.011], [0, 1.955, 0.011]], { radius: 0.009, segments: 6 })], coals,
  };
}

export default defineAsset({
  id: "fackeln",
  budget: { triangles: 4000, size: [4.07, 0.52, 0.3], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ growth: 0, distance: 0.12, ground: false, wall: false });
    return kit.group(...PLACES.map(([side, deg]) => {
      const { iron, brass, coals } = torch(kit, side), put = (g: BufferGeometry) => kit.place(g, { at: [at(deg, 6, 0)[0], 0, at(deg, 6, 0)[2]], rotate: [0, -deg, 0] });
      const inside = (z: number, y: number): V3 => at(deg, 6 - z, y), away: V3 = [MIDDLE[0] - at(deg, 6, 0)[0], 0, MIDDLE[1] - at(deg, 6, 0)[2]];
      // Über dem Korb ist das Eisen verrußt, am Griff blank
      const soot = (g: BufferGeometry) => kit.paint(cast(kit, g, { wear: 0.5, axis: 1, tone: 0.1 }), { dirt: 0.5, where: (p) => (p[1] - 2.24) * 6 });
      return kit.group(
        ...iron.map((g) => kit.mesh(put(soot(g)), "gusseisen")), ...brass.map((g) => kit.mesh(put(kit.paint(kit.paintWear(g, { amount: 0.6 }), { dirt: 0.25 })), "messing")),
        kit.part(`glut-${side}`, ...coals.map((g) => kit.mesh(put(g), "leuchten-glut", { castShadow: false }))),
        kit.marker("emit", `flamme-${side}`, inside(BOWL.z, 2.318), [0, 1, 0]), kit.marker("light", `flamme-${side}`, inside(BOWL.z + 0.05, 2.5), away),
      );
    }));
  },
});
