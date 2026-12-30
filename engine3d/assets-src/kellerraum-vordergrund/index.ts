// Vordergrund, von der Kamera aus fast nur Umriss: links ein Bogenansatz aus Ziegeln auf einem Pfeiler, rechts zwei Rohre an Bändern unter dem
// Gewölbe. Aus der Standardkamera ragen beide nur in die oberen Ecken. Raumfest: Ursprung = Ecke hinten links.
import type { BufferGeometry } from "three";
import { cast, nuts } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Bogen als Viertel einer Ellipse: Kämpfer bei x = FROM, Scheitel bei x = FROM + A. Vorderkante bei FRONT, nach hinten DEEP */
const FROM = 0.42, A = 4.2, SPRING = 1.3, B = 1.26, FRONT = 7.2, DEEP = 0.4, THICK = 0.21, TOP = 3.3;
/** Unterkante des Bogens über der Stelle x, für die Prüfung */
export const under = (x: number): number => (x <= FROM ? 0 : x >= FROM + A ? Infinity : SPRING + B * Math.sqrt(1 - ((FROM + A - x) / A) ** 2));
const at = (t: number): V2 => [FROM + A - Math.cos(t) * A, SPRING + Math.sin(t) * B];

/** Ziegel für Ziegel auf der Ellipse, jeder zweite steht einen Hauch vor */
function bricks(kit: Kit): BufferGeometry[] {
  const random = kit.rng("bogen"), out: BufferGeometry[] = [], step = 0.079;
  for (let t = 0, i = 0; t < 1.5; i++) {
    const dx = Math.sin(t) * A, dy = Math.cos(t) * B, long = Math.hypot(dx, dy), turn = (Math.atan2(dy, dx) * 180) / Math.PI, next = step / long;
    const mid = at(t + next / 2), n: V2 = [-dy / long, dx / long], out1 = THICK / 2 + (random() - 0.5) * 0.008;
    if (at(t)[0] < 3.95) out.push(kit.paint(kit.place(kit.bevelBox(step - 0.006, THICK, DEEP - 0.02 + random() * 0.012, { bevel: 0.006, segments: 1, rim: 0 }), { at: [mid[0] + n[0] * out1, mid[1] + n[1] * out1, FRONT - DEEP / 2 + (random() - 0.5) * 0.008], rotate: [0, 0, turn] }), { tone: -0.75 + random() * 0.35, dirt: 0.4, wear: 0.1 }));
    t += next;
  }
  return out;
}
/** Pfeiler unter dem Kämpfer und das Mauerwerk über dem Bogen, dahinter liegt der Mörtel der Fugen */
function masonry(kit: Kit): BufferGeometry[] {
  const line = Array.from({ length: 25 }, (_, i) => at((i / 24) * 1.42)), shell: V2[] = [...line.map(([x, y]): V2 => [x - 0.012, y + 0.022]), [line.at(-1)![0], TOP], [-0.3, TOP], [-0.3, SPRING]];
  const wall = kit.place(kit.extrude(shell, { depth: DEEP - 0.045, bevel: 0, rim: 0 }), { at: [0, 0, FRONT - DEEP + 0.022] });
  const pier = [0, 1, 2, 3].map((i) => kit.place(kit.bevelBox(0.7 + (i % 2) * 0.02, SPRING / 4 - 0.008, DEEP + (i % 2) * 0.02, { bevel: 0.012, segments: 1, rim: 0 }), { at: [FROM - 0.35, (SPRING / 4) * (i + 0.5), FRONT - DEEP / 2] })), cap = kit.place(kit.bevelBox(0.78, 0.075, DEEP + 0.07, { bevel: 0.014, segments: 1, rim: 0 }), { at: [FROM - 0.355, SPRING - 0.03, FRONT - DEEP / 2] });
  return [wall, ...pier, cap].map((g) => { kit.paint(g, { tone: -0.85, dirt: 0.05, wear: 0.05 }); g.userData.painted = true; return g; });
}
/** Zwei Rohre entlang x, beide biegen oben ins Gewölbe ab */
function pipes(kit: Kit): BufferGeometry[] {
  const tube = (y: number, z: number, r: number, from: number, back: number) => kit.tube([[from, TOP, z], [from, y, z], [9, y - 0.05, back]], r, { bend: r * 3, bendSegments: 6, radial: 16 });
  const list = [tube(2.5, FRONT - 0.12, 0.05, 4.62, FRONT - 0.12), tube(2.41, FRONT - 0.3, 0.032, 4.98, FRONT - 0.3)];
  const sleeve = (x: number, y: number, z: number, r: number) => kit.place(kit.lathe([[r, -0.045], [r * 1.28, -0.045], [r * 1.34, -0.038], [r * 1.34, 0.038], [r * 1.28, 0.045], [r, 0.045]], { segments: 16, bevel: 0, crease: 34 }), { at: [x, y, z], rotate: [0, 0, 89.3] });
  const strap = (x: number, y: number, z: number, r: number) => [kit.tube([[x, TOP, z + r + 0.003], [x, y, z + r + 0.003], ...[1, 2, 3, 4, 5].map((i): V3 => [x, y - Math.sin((i * Math.PI) / 6) * (r + 0.003), z + Math.cos((i * Math.PI) / 6) * (r + 0.003)]), [x, y, z - r - 0.003], [x, TOP, z - r - 0.003]], 0.003, { profile: [[-0.014, -0.002], [0.014, -0.002], [0.014, 0.002], [-0.014, 0.002]], normal: [1, 0, 0], crease: 30 })];
  return [...list, sleeve(5.75, 2.487, FRONT - 0.12, 0.05), sleeve(6.6, 2.39, FRONT - 0.3, 0.032), sleeve(7.4, 2.468, FRONT - 0.12, 0.05), ...strap(5.35, 2.492, FRONT - 0.12, 0.05), ...strap(6.9, 2.474, FRONT - 0.12, 0.05), ...strap(5.6, 2.402, FRONT - 0.3, 0.032), ...strap(7.1, 2.384, FRONT - 0.3, 0.032), nuts([[5.35, 2.59, FRONT - 0.064], [6.9, 2.57, FRONT - 0.064]], 0.009, [0, 0, 1])];
}

export default defineAsset({
  id: "kellerraum-vordergrund",
  budget: { triangles: 9000, size: [9.3, 3.3, 0.47], tolerance: 0.12 },
  build(kit) {
    kit.ambient({ distance: 0.25, growth: 0.04, ground: true, wall: false });
    return kit.group(kit.mesh(kit.merge(bricks(kit)), "ziegel"), kit.mesh(kit.merge(masonry(kit)), "stein"), kit.mesh(kit.merge(pipes(kit).map((g) => cast(g, { wear: 0.35, tone: -0.35, dirt: 0.4 }))), "gusseisen"));
  },
});
