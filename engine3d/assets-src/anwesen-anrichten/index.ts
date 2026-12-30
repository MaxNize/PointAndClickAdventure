// Zwei gleiche Anrichten an der Fensterwand des Salons: Sockel, vier Füllungen, zwei Schübe, Ecksäulen und eine schwere Platte. Darauf spiegelgleich
// je eine Deckelschüssel und zwei Kannen aus Silber. Ursprung: Boden an der Wand, mitten zwischen beiden.
import type { BufferGeometry } from "three";
import { fielded } from "../anwesen-huelle/panelling.ts";
import { edges } from "../kit/doorway.ts";
import { defineAsset } from "../kit/index.ts";
import { border, moulding, spindle } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lying, plankOf } from "../lehrsaal-huelle/slab.ts";

/** Korpus, Oberkante der Platte, Mitte vor der Wand, Abstand der Anrichten von der Raummitte */
const BODY = { w: 1.2, d: 0.4 }, TOP = 0.94, Z = 0.285, OUT = 3.05, FRONT = BODY.d / 2;
/** Profil der Deckplatte und des Sockels: Einzug ab dem Grundriss, Höhe */
const SLAB: V2[] = [[0.034, 0.878], [0.03, 0.89], [0.012, 0.902], [0.004, 0.906], [0, 0.912], [0, 0.93], [0.008, 0.938], [0.02, TOP]], PLINTH: V2[] = [[0, 0], [0, 0.075], [0.006, 0.086], [0.02, 0.092], [0.026, 0.104]];

function carcass(kit: Kit): { wood: BufferGeometry[]; silver: BufferGeometry[] } {
  const { w, d } = BODY, bay = (w - 0.16) / 4, wood: BufferGeometry[] = [], silver: BufferGeometry[] = [], front = (g: BufferGeometry, x: number, y: number, z = FRONT) => kit.place(g, { at: [x, y, z] });
  wood.push(kit.place(kit.board(w - 0.03, 0.8, d - 0.03, { bevel: 0.004, rim: 0, tone: -0.4 }), { at: [0, 0.49, -0.004] }), kit.place(kit.board(1.24, 0.02, 0.43, { bevel: 0.002, rim: 0 }), { at: [0, TOP - 0.0104, 0] }));
  wood.push(...moulding(kit, { w: 1.28, d: 0.46 }, SLAB, { step: 0.5 }), ...moulding(kit, { w: 1.26, d: 0.45 }, PLINTH, { step: 0.5 }));
  for (let i = 0; i <= 4; i++) if (i % 2 === 0) wood.push(front(plankOf(kit, 0.04, 0.8, 0.03, { bevel: 0.004, rows: 2, ends: false }), (i - 2) * bay, 0.49, FRONT - 0.013));
  for (const y of [0.13, 0.66, 0.86]) wood.push(front(lying(kit, plankOf(kit, 0.04, w - 0.12, 0.03, { bevel: 0.004, rows: 3, ends: false }), [0, 0, 0]), 0, y, FRONT - 0.012));
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * bay, s = i % 2 ? -1 : 1;
    wood.push(front(fielded(kit, bay - 0.026, 0.49, "y", i * 1.7), x, 0.395, FRONT - 0.03)); silver.push(front(border(bay - 0.11, 0.38, 0.005, 0.0035), x, 0.395, FRONT));
    silver.push(front(kit.place(kit.lathe([[0, 0], [0.011, 0], [0.011, 0.003], [0.005, 0.006], [0.0045, 0.014], [0.0105, 0.02], [0.007, 0.028], [0, 0.03]], { segments: 10, bevel: 0 }), { rotate: [90, 0, 0] }), x + s * (bay / 2 - 0.036), 0.43, FRONT - 0.004));
  }
  for (const s of [-1, 1]) {
    const x = s * bay; wood.push(front(fielded(kit, 2 * bay - 0.04, 0.158, "x", s + 4), x, 0.76, FRONT - 0.03));
    silver.push(front(border(2 * bay - 0.22, 0.05, 0.004, 0.003), x, 0.76, FRONT), ...[-0.13, 0.13].map((o) => front(kit.tube([[-0.034, 0, 0], [-0.03, -0.006, 0.018], [0, -0.012, 0.024], [0.03, -0.006, 0.018], [0.034, 0, 0]], 0.0042, { bend: 0.006, bendSegments: 2, radial: 6 }), x + o, 0.765, FRONT)));
    wood.push(kit.place(spindle(kit, [[0, 0.1], [0.036, 0.1], [0.036, 0.13], [0.026, 0.14], [0.031, 0.158], [0.024, 0.175], [0.03, 0.3], [0.029, 0.55], [0.022, 0.79], [0.03, 0.805], [0.024, 0.82], [0.036, 0.835], [0.036, 0.88], [0, 0.88]], 14), { at: [s * (w / 2 - 0.035), 0, FRONT - 0.012] }));
  }
  return { wood: wood.map((g) => edges(kit, kit.paint(g, { tone: 0.1 }), 0.55)), silver };
}
/** Silber auf der Platte: Schüssel mit Deckel in der Mitte, links und rechts eine schlanke Kanne */
function plate(kit: Kit): BufferGeometry[] {
  const bowl = kit.lathe([[0, 0], [0.062, 0], [0.064, 0.006], [0.03, 0.014], [0.026, 0.03], [0.07, 0.048], [0.112, 0.082], [0.122, 0.116], [0.128, 0.12], [0.124, 0.126], [0.112, 0.146], [0.066, 0.18], [0.02, 0.194], [0.011, 0.204], [0.018, 0.216], [0.012, 0.23], [0, 0.236]], { segments: 26, bevel: 0 });
  const jug = kit.lathe([[0, 0], [0.042, 0], [0.043, 0.006], [0.02, 0.016], [0.018, 0.026], [0.046, 0.056], [0.054, 0.1], [0.042, 0.15], [0.022, 0.19], [0.02, 0.222], [0.031, 0.25], [0.026, 0.252], [0.012, 0.236], [0, 0.236]], { segments: 18, bevel: 0 });
  const grip = (s: number): V3[] => [[s * 0.022, 0.23, 0], [s * 0.055, 0.236, 0], [s * 0.078, 0.2, 0], [s * 0.072, 0.15, 0], [s * 0.05, 0.12, 0]];
  return [
    kit.place(bowl, { at: [0, TOP, 0] }), ...[-1, 1].map((s) => kit.tube([[s * 0.118, TOP + 0.108, 0], [s * 0.15, TOP + 0.118, 0], [s * 0.158, TOP + 0.09, 0], [s * 0.11, TOP + 0.078, 0]], 0.005, { bend: 0.012, bendSegments: 2, radial: 6 })),
    ...[-1, 1].flatMap((s) => [kit.place(jug, { at: [s * 0.4, TOP, 0.01] }), kit.place(kit.tube(grip(s), 0.0052, { bend: 0.02, bendSegments: 3, radial: 6 }), { at: [s * 0.4, TOP, 0.01] })]),
  ];
}

export default defineAsset({
  id: "anwesen-anrichten",
  budget: { triangles: 12000, size: [7.38, 1.19, 0.47], tolerance: 0.05 },
  build(kit) {
    kit.ambient({ distance: 0.18, growth: 0.03, detail: 0.1 });
    const { wood, silver } = carcass(kit), twice = (list: BufferGeometry[]) => kit.merge([-OUT, OUT].flatMap((x) => list.map((g) => Object.assign(kit.place(g, { at: [x, 0, Z] }), { userData: { ...g.userData } }))));
    return kit.group(kit.mesh(twice(wood), "holz-dunkel"), kit.mesh(twice([...silver, ...plate(kit)]), "stahl-blank"));
  },
});
