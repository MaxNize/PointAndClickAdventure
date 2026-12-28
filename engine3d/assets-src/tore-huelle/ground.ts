// Boden der Tore: Pflaster aus rauem Naturstein mit breiten Fugen, darin ein paar gefrorene Pfützen. Davor die Rinne, in der das Rad läuft,
// mit Zahnstange, Eisenkanten und Prellbock. Der Schnee darüber gehört zu tore-schnee (cover.ts), er füllt die Fugen.
import type { BufferGeometry } from "three";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { finish } from "../kit/solid.ts";
import { TEETH, WHEEL } from "../tore-rad/roll.ts";
import { AXIS, GATE, GUTTER, PUDDLES, YARD } from "./plan.ts";

const { w: W, d: D } = YARD, FLOOR = -GUTTER.deep + 0.05, own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** Gitter über einem Viereck: `at(u, v)` nennt den Ort zu 0 bis 1 */
function grid(nx: number, nz: number, at: (u: number, v: number) => V3): BufferGeometry {
  const points: number[] = [], index: number[] = [], uv: V2[] = [];
  for (let k = 0; k <= nz; k++) for (let i = 0; i <= nx; i++) { const p = at(i / nx, k / nz); points.push(...p); uv.push([p[0], p[2]]); }
  for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const a = k * (nx + 1) + i, b = a + nx + 1; index.push(a, b, b + 1, a, b + 1, a + 1); }
  return finish({ points, index, uv: index.flatMap((i) => uv[i]!) });
}

/** Grund unter den Fugen und die Schwelle im Tor */
export const bed = (kit: Kit): BufferGeometry[] => [
  own(kit.paint(grid(60, 44, (u, v) => [-0.6 + (W + 1.2) * u, -0.06, GUTTER.front + (D + 1 - GUTTER.front) * v]), { tone: -1, dirt: 0.9 })),
  own(kit.paint(grid(60, 6, (u, v) => [-0.6 + (W + 1.2) * u, 0, -GATE.deep + (GUTTER.back + GATE.deep) * v]), { tone: -1, dirt: 0.5 })),
];

/** Pflastersteine in ungleichen Reihen quer zum Tor. Jeder ist oben rund getreten, ein wenig gekippt und anders getönt. */
export function paving(kit: Kit): BufferGeometry[] {
  const roll = kit.rng("pflaster"), out: BufferGeometry[] = [], { noise } = kit, gap = 0.012;
  /** Reihen laufen krumm, und die Stöße dazwischen stehen schief. */
  const bent = (x: number, z: number): V2 => [x + 0.09 * (noise(x * 2.1, z * 2.1, 1, 3) - 0.5), z + 0.13 * (noise(x * 0.9, z * 1.3, 5, 3) - 0.5) * Math.min(1, (z - GUTTER.front) * 3)];
  for (let z = GUTTER.front + 0.03; z < D + 0.9;) {
    const deep = 0.3 + 0.2 * roll();
    for (let x = -0.3 - 0.5 * roll(); x < W + 0.1;) {
      const wide = 0.36 + 0.42 * roll(), [x0, z0] = [x, z], c = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => bent(x0 + wide * u!, z0 + deep * v!)) as [V2, V2, V2, V2], lift = -0.004 + 0.009 * (roll() - 0.5), lean = 0.014 * (roll() - 0.5), pitch = 0.014 * (roll() - 0.5), seed = roll() * 50;
      const n = Math.max(6, Math.round(wide / 0.075)), g = grid(n, 6, (u0, v0) => {
        // Zum Rand hin liegen die Reihen dichter, dort ist die Rundung.
        const [u, v] = [u0, v0].map((t) => 0.5 - 0.5 * Math.cos(Math.PI * t) * (0.72 + 0.28 * Math.abs(Math.cos(Math.PI * t)))) as [number, number], [px, pz] = [0, 1].map((k) => (c[0][k]! * (1 - u) + c[1][k]! * u) * (1 - v) + (c[3][k]! * (1 - u) + c[2][k]! * u) * v) as [number, number];
        const edge = Math.min(u * wide, (1 - u) * wide, v * deep, (1 - v) * deep) - gap, round = edge <= 0 ? 1 : Math.max(0, 1 - edge / 0.075) ** 2.2, chip = noise(px * 9, pz * 9, seed, 3) - 0.5;
        return [px, lift + lean * (u - 0.5) + pitch * (v - 0.5) + 0.016 * chip * (1 - round) - (0.05 + 0.03 * chip) * round, pz];
      });
      out.push(own(kit.paint(g, { tone: -1 + 0.18 * roll(), dirt: 0.1 + 0.8 * roll() })));
      x += wide;
    }
    z += deep;
  }
  return out;
}

/** Gefrorene Pfützen in den Mulden: dunkel, mit ausgefranstem Rand und welliger Haut, die jeden Glanz bricht */
export function frozen(kit: Kit): BufferGeometry {
  const { noise } = kit;
  return own(kit.paint(kit.merge(...PUDDLES.map(([x, z, rx, rz], k) => grid(40, 10, (u, v) => {
    const a = -2 * Math.PI * u, far = v * (0.72 + 0.55 * noise(Math.cos(a) * 1.7 + 9 * k, Math.sin(a) * 1.7, 3, 4)), [px, pz] = [x + rx * far * Math.cos(a), z + rz * far * Math.sin(a)];
    return [px, 0.007 - 0.03 * v ** 6 + 0.006 * (noise(px * 5, pz * 5, 2, 3) - 0.5), pz];
  }))), { tone: -0.4, dirt: 0.35 }));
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
