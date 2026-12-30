// Blumen am Fuß der Statue: drei Sträuße, der jüngste in Papier, die älteren lose und dürr. Alle welken, die Blüten sind strohgelb.
// Ursprung wie die Statue, sie liegen vor dem Sockel auf dem Boden.
import type { BufferGeometry, Object3D } from "three";
import { finish, type V2, type V3 } from "../kit/solid.ts";
import { type Goods, put, shelve, stack } from "../kit/stores.ts";
import type { Kit } from "../kit/types.ts";

// Kalkstein mit viel Belag ist das hellste, blasseste Gelb im Licht der Halle. Papier wäre dafür zu rot.
const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
type Net = { points: number[]; index: number[] };
/** Blatt aus vier Dreiecken je Seite, in der Mitte geknickt. `droop` lässt die Spitze sinken. */
function blade(net: Net, at: V3, turn: number, [long, wide]: V2, { rise, droop }: { rise: number; droop: number }): void {
  const base = net.points.length / 3, c = Math.cos(turn), s = Math.sin(turn), p = (l: number, w: number, up: number) => net.points.push(at[0] + c * l * long - s * w * wide, at[1] + rise * l * long + up * long, at[2] + s * l * long + c * w * wide);
  p(0, 0, 0); p(0.55, 0.5, 0.02); p(0.55, -0.5, 0.02); p(0.6, 0, 0.09); p(1, 0, -droop);
  for (const [a, b, d] of [[0, 3, 1], [1, 3, 4], [0, 2, 3], [2, 4, 3]] as const) net.index.push(base + a, base + b, base + d, base + a, base + d, base + b);
}
/** Blüte im Ursprung, Kelch nach +Y: zwei Kränze aus Blättern um einen kleinen Knopf */
function bloom(random: () => number, r: number, old: number): Net {
  const net: Net = { points: [], index: [] };
  for (const [count, size, rise, y] of [[8, 1, 0.35 - old * 0.6, 0], [6, 0.66, 0.9 - old * 0.5, r * 0.12]] as const) for (let i = 0; i < count; i++) blade(net, [0, y, 0], ((i + random() * 0.5) / count) * Math.PI * 2, [r * size * (0.8 + random() * 0.35), r * 0.62 * size], { rise, droop: 0.12 + old * 0.4 * random() });
  return net;
}
type Bunch = { stems: number; long: number; old: number; seed: string };
/** Strauß, liegend entlang +X: Stiele bei 0 gebunden, Blüten bei `long` */
function bunch(kit: Kit, { stems, long, old, seed }: Bunch): Goods {
  const random = kit.rng(`strauss/${seed}`), petals: BufferGeometry[] = [], knobs: BufferGeometry[] = [], green: BufferGeometry[] = [], leaves: Net = { points: [], index: [] };
  for (let i = 0; i < stems; i++) {
    const a = i * 2.4 + random(), q = Math.sqrt((i + 0.3) / stems), far = long * (0.74 + 0.26 * random()), z = Math.cos(a) * q * 0.115, y = 0.03 + Math.abs(Math.sin(a)) * q * 0.075, end: V3 = [far, y - old * 0.012, z];
    green.push(own(kit.paint(kit.tube([[-0.09 - random() * 0.04, 0.012 + 0.2 * y, -z * 0.35], [0, 0.02, z * 0.06], [far * 0.6, y * 0.8 + 0.006, z * 0.6], end], 0.0021, { radial: 4, bend: 0 }), { tone: -0.2 - random() * 0.25, dirt: 0.3 })));
    petals.push(own(kit.paint(kit.place(finish(bloom(random, 0.027 + random() * 0.012, old), { crease: 40 }), { at: end, rotate: [Math.cos(a) * 30, 0, -58 - random() * 30] }), { tone: 0.9 - old * 0.5 - random() * 0.3, dirt: 0.8 - old * 0.3 })));
    knobs.push(own(kit.paint(kit.place(kit.lathe([[0, -0.004], [0.007, -0.002], [0.0085, 0.004], [0.005, 0.009], [0, 0.0095]], { segments: 8, bevel: 0 }), { at: end, rotate: [Math.cos(a) * 30, 0, -70] }), { tone: -0.75, dirt: 0.5 })));
    for (let k = 0; k < 3; k++) blade(leaves, [far * (0.3 + 0.2 * k), y * (0.4 + 0.2 * k) + 0.008, z * (0.3 + 0.2 * k)], (random() - 0.5) * 2.4, [0.05 + random() * 0.02, 0.016], { rise: 0.25 - old * 0.3, droop: 0.1 });
  }
  const tie = kit.tube(Array.from({ length: 14 }, (_, i): V3 => { const a = (i / 14) * Math.PI * 2; return [0.004 * Math.sin(a * 2), 0.02 + Math.sin(a) * 0.017, Math.cos(a) * 0.021]; }), 0.003, { closed: true, radial: 5, bend: 0 });
  return { papier: [...knobs, ...green, own(kit.paint(finish(leaves, { crease: 60 }), { tone: -0.25, dirt: 0.25 }))], stein: [...petals, own(kit.paint(tie, { tone: 0.1, dirt: 0.6 }))] };
}
/** Papier als offene Tüte um den Strauß, der Rand steht gewellt ab */
function wrap(kit: Kit): BufferGeometry {
  const rows = 9, cols = 26, points: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const t = i / rows, a = -0.35 * Math.PI + (j / cols) * 1.62 * Math.PI, r = 0.026 + 0.098 * t ** 0.85 + 0.007 * t * Math.sin(j * 1.9 + 2 * kit.noise(j * 0.4, t * 3, 2));
    points.push(-0.05 + t * (0.25 + 0.035 * Math.sin(j * 0.8)), Math.max(0.0015, 0.03 + 0.03 * t - Math.sin(a) * r * 0.62), Math.cos(a) * r);
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = i * (cols + 1) + j, b = a + cols + 1; index.push(a, b, a + 1, a + 1, b, b + 1, a, a + 1, b, a + 1, b + 1, b); }
  return own(kit.paint(kit.paint(finish({ points, index }, { crease: 60 }), { tone: 0.9 }), { tone: 0.2, dirt: 0.35, where: ([x, , z]) => Math.max(0, kit.noise(x * 22, z * 22, 5) - 0.5) * 1.6 }));
}
/** Einzelne Blütenblätter, die schon abgefallen sind */
function fallen(kit: Kit): BufferGeometry {
  const random = kit.rng("blaetter"), net: Net = { points: [], index: [] };
  for (let i = 0; i < 22; i++) blade(net, [-0.26 + random() * 0.56, 0.002, 0.42 + random() * 0.3], random() * 6.28, [0.018 + random() * 0.012, 0.014], { rise: 0.1, droop: 0.06 });
  return own(kit.paint(finish(net, { crease: 40 }), { tone: 0.5, dirt: 0.7 }));
}
export function flowers(kit: Kit): Object3D[] {
  const lay = (goods: Goods, at: V3, turn: number) => put(kit, goods, { at, rotate: [0, turn, 0] });
  return shelve(kit, stack(
    lay(stack(bunch(kit, { stems: 13, long: 0.24, old: 0.25, seed: "frisch" }), { papier: [wrap(kit)] }), [0.04, 0, 0.5], -24),
    lay(bunch(kit, { stems: 10, long: 0.22, old: 0.75, seed: "alt" }), [0, 0, 0.52], 197), lay(bunch(kit, { stems: 7, long: 0.2, old: 1, seed: "duerr" }), [0.14, 0.012, 0.44], 162), { stein: [fallen(kit)] },
  ));
}
