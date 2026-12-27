// Boden der Tore: dunkle Platten unter dünnem Eis und davor die Rinne, in der das Rad läuft, mit Zahnstange, Eisenkanten und Prellbock.
// Er bleibt ganz eben, denn das Spiegelbild rechnet mit einer Ebene. Matte Stellen sind Reif, blanke sind Eis.
import type { BufferGeometry, Object3D } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { TEETH, WHEEL } from "../tore-rad/roll.ts";
import { AXIS, GATE, GUTTER, YARD } from "./plan.ts";

const { w: W, d: D } = YARD, FLOOR = -GUTTER.deep + 0.05, near = (d: number, r: number) => Math.max(0, 1 - Math.abs(d) / r);
type Area = readonly [x0: number, x1: number, z0: number, z1: number];
function field([x0, x1, z0, z1]: Area, step: number): BufferGeometry {
  const nx = Math.ceil((x1 - x0) / step), nz = Math.ceil((z1 - z0) / step), points: number[] = [], index: number[] = [], uv: [number, number][] = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + ((x1 - x0) * i) / nx, z = z0 + ((z1 - z0) * j) / nz; points.push(x, 0, z); uv.push([x - AXIS + 0.4, z - GUTTER.front]); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  return finish({ points, index, uv: index.flatMap((i) => uv[i]!) });
}
export function ice(kit: Kit): Object3D {
  const { noise } = kit, g = kit.merge(field([-0.6, W + 0.6, -GATE.deep, GUTTER.back], 0.25), field([-0.6, W + 0.6, GUTTER.front, D + 1], 0.22));
  kit.paint(g, { tone: -0.72 });
  // Reif in Flecken und an den Mauern, in der Mitte vom Wind blank gefegt
  kit.paint(g, { wear: 0.95, tone: -0.1, where: ([x, , z]) => Math.max(0, noise(x * 0.55, 4, z * 0.8, 4) - 0.46 + 0.25 * near(x, 2) + 0.25 * near(W - x, 2)) * 2.6 });
  kit.paint(g, { dirt: 0.7, tone: -1, where: ([x, , z]) => Math.max(near(z - GUTTER.front, 0.25), near(x, 0.3), near(W - x, 0.3)) * 0.8 });
  g.userData.painted = true;
  const mesh = kit.mesh(g, "fliese", { castShadow: false });
  mesh.userData.tile = 0.8;
  return mesh;
}

/** Trog der Rinne, seine Eisenkanten und die Zahnstange am Grund */
export function gutter(kit: Kit): { stone: BufferGeometry[]; iron: BufferGeometry[]; wood: BufferGeometry[] } {
  const { back, front, deep } = GUTTER, box = (size: V3, at: V3, bevel = 0) => kit.place(kit.bevelBox(...size, { bevel, segments: 1, rim: 0 }), { at }), mid = (back + front) / 2, pitch = (2 * Math.PI * WHEEL.r) / TEETH;
  const stone = [box([W + 1, 0.3, 0.3], [W / 2, -deep - 0.15, mid]), box([W + 1, deep, 0.2], [W / 2, -deep / 2 - 0.012, back - 0.1]), box([W + 1, deep, 0.2], [W / 2, -deep / 2 - 0.012, front + 0.1])];
  const iron = [box([W, 0.05, 0.035], [W / 2, -0.021, back - 0.012], 0.006), box([W, 0.05, 0.045], [W / 2, -0.021, front + 0.016], 0.006), box([9.4, 0.05, 0.1], [4.7, FLOOR - 0.025, WHEEL.front - 0.16], 0.004)];
  for (let x = AXIS + 1.5 * pitch; x > 0.3; x -= pitch) iron.push(box([0.085, 0.13, 0.05], [x + pitch / 2, FLOOR + 0.03, WHEEL.front + 0.02], 0.008));
  // Prellbock an der linken Seitenwand, genau auf der Höhe der Achse
  iron.push(box([0.03, 1.0, 0.3], [0.085, GATE.y, 0.35], 0.006));
  return { stone, iron, wood: [box([0.12, 1.3, 0.36], [0.01, GATE.y, 0.35], 0.012)] };
}
