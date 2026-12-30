// Tor des Ausgangs, Entwurf in echter Größe: zwei Flügel aus Bohlen. Der schmale linke bleibt zu, der breite rechte schlägt nach draußen auf.
// Zwei Drehpunkte sitzen ineinander an derselben Achse: `spalt` lehnt ihn an, `weit` öffnet ihn ganz. Ursprung: linke Ecke des Raums, also
// dieselben Meter wie in der Hülle.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { GATE, ROOM } from "../rampe-huelle/plan.ts";
import { own } from "../rampe-huelle/walls.ts";

const THICK = 0.075, GAP = 0.008, LOW = 0.015, TOP = GATE.high - 0.01;
/** Achse des rechten Flügels, an seiner äußeren Kante, damit er frei nach draußen schwingt */
export const HINGE: V3 = [GATE.to - 0.01, 0, -ROOM.wall + 0.04];
const MID = HINGE[2] + THICK / 2, FACE = HINGE[2] + THICK;

/** Bohlen von `a` bis `b`, zwei Querriegel auf der Innenseite */
function leaf(kit: Kit, a: number, b: number, seed: string): { wood: BufferGeometry[]; iron: BufferGeometry[] } {
  const roll = kit.rng(seed), n = Math.round((b - a) / 0.21), w = (b - a) / n, wood: BufferGeometry[] = [], iron: BufferGeometry[] = [];
  const board = (size: V3, at: V3) => own(kit.paint(kit.refine(kit.place(kit.board(...size, { bevel: 0.006, segments: 1 }), { at }), 0.4), { tone: -0.35 + 0.5 * roll(), wear: 0.25, dirt: 0.35 }));
  for (let i = 0; i < n; i++) wood.push(board([w - 0.004, TOP - LOW, THICK - 0.012 * roll()], [a + (i + 0.5) * w, (TOP + LOW) / 2, MID]));
  // Dahinter dicht, sonst stünde Licht in den Fugen
  wood.push(own(kit.paint(kit.place(kit.bevelBox(b - a - 0.01, TOP - LOW - 0.01, 0.01, { bevel: 0 }), { at: [(a + b) / 2, (TOP + LOW) / 2, HINGE[2] + 0.02] }), { tone: -1 })));
  for (const y of [0.45, 1.95]) {
    iron.push(own(kit.paint(kit.place(kit.bevelBox(b - a - 0.06, 0.085, 0.012, { bevel: 0.003, segments: 1, rim: 0 }), { at: [(a + b) / 2, y, FACE + 0.006] }), { tone: -0.2, dirt: 0.4, wear: 0.3 })));
    iron.push(kit.rivets(Array.from({ length: n }, (_, i): V3 => [a + (i + 0.5) * w, y, FACE + 0.012]), { radius: 0.012, segments: 7 }));
  }
  return { wood, iron };
}

export default defineAsset({
  id: "rampe-tor",
  budget: { triangles: 22000, size: [2, 2.5, 0.2], tolerance: 0.1 },
  build(kit) {
    const fixed = leaf(kit, GATE.from + 0.01, GATE.split - GAP / 2, "fluegel-links"), wing = leaf(kit, GATE.split + GAP / 2, HINGE[0], "fluegel-rechts");
    const local = (g: BufferGeometry) => own(kit.place(g, { at: [-HINGE[0], -HINGE[1], -HINGE[2]] })), bolt = own(kit.paint(kit.place(kit.bevelBox(0.5, 0.07, 0.05, { bevel: 0.008, segments: 1, rim: 0 }), { at: [GATE.split + 0.3, 1.18, FACE + 0.035] }), { tone: -0.1, wear: 0.5 }));
    return kit.group(
      kit.mesh(kit.merge(fixed.wood), "holz-dunkel"), kit.mesh(kit.merge(fixed.iron), "gusseisen"),
      kit.pivot("rampe-tor-spalt", HINGE, kit.pivot("rampe-tor-weit", [0, 0, 0], kit.mesh(kit.merge(wing.wood.map(local)), "holz-dunkel"), kit.mesh(kit.merge([...wing.iron, bolt].map(local)), "gusseisen"))),
      kit.hotspot("hotspot-tor", kit.place(kit.bevelBox(GATE.to - GATE.from, GATE.high, 0.16, { bevel: 0 }), { at: [(GATE.from + GATE.to) / 2, GATE.high / 2, -0.14] })),
    );
  },
});
