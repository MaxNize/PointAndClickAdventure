// Trümmer in der Mulde, geordnet wie nach einem Einschlag: am Rand hochgedrückte Platten des alten Platzes, dann Blöcke, Brocken und Splitt,
// am Stein seine eigenen Abbrüche. Alles kippt vom Einschlag weg. Ein halb versunkener Bogen und eine Säule des alten Rings zeigen die Größe.
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { arch } from "../platz-ring/bay.ts";
import { Body, Heap, leaning, type Skin } from "./body.ts";
import { away, type Lie, radius, RIM } from "./ground.ts";

type Roll = () => number;
/** Oben eines Körpers, der um `lean` vom Einschlag weg gekippt ist, dazu etwas Zufall */
const tipped = (x: number, z: number, lean: number, roll: Roll, wild: number): V3 => { const [ax, az] = away(x, z); return [ax * lean + (roll() - 0.5) * wild, 1, az * lean + (roll() - 0.5) * wild]; };

/** Eine Platte bricht in zwei bis vier Stücke, jedes behält seinen Teil des Umrisses. */
function broken(wide: number, roll: Roll): Body[] {
  let parts = [Body.prism([[-wide / 2 + 0.02, 0.58], [wide / 2 - 0.02, 0.58], [wide / 2 - 0.02, -0.58], [-wide / 2 + 0.02, -0.58]], -0.24, 0)];
  for (let k = 0; k < 1 + Math.round(2 * roll()); k++) {
    const a = roll() * 7, way: V3 = [Math.cos(a), (roll() - 0.5) * 0.5, Math.sin(a)], far = (roll() - 0.5) * 0.7;
    parts = parts.flatMap((p) => [p.cut(way, far - 0.02), p.cut([-way[0], -way[1], -way[2]], -far - 0.02)].filter((b) => b.faces.length > 3));
  }
  return parts;
}
/** Seitlich der Brüstung liegt hinter ihr noch der heile Boden. Innen am Rand und weit draußen fehlen die Platten ganz. */
const kept = (x: number, z: number, r: number) => !(z > -2.4 && (x < 16.4 || x > 26.4)) && r >= RIM - 2.6 && r <= 31;
/** Die Platten des Platzes, gleiche Reihen wie der heile Boden. Je näher am Rand, desto kleiner die Stücke und desto steiler stehen sie. */
export function paving(kit: Kit, lie: Lie): Heap {
  const heap = new Heap(), roll = kit.rng("pflaster");
  for (let row = 0, z = -0.25; z > -11.5; row++, z -= 1.2) for (let x = 3 + (row % 2) * 0.7; x < 37; ) {
    const wide = 1.35 + 0.7 * roll(), mx = x + wide / 2, mz = z - 0.6, r = radius(mx, mz), near = smooth(30.5, RIM - 0.5, r);
    x += wide;
    if (!kept(mx, mz, r) || roll() < 0.1 + 0.5 * smooth(RIM, RIM - 2.6, r)) continue;
    const parts = broken(wide, roll);
    const tone = 0.7 * roll() - 0.45;
    for (const part of parts) {
      const at = part.faces.flat().reduce((s, p) => [s[0] + p[0], s[1] + p[2]] as V2, [0, 0] as V2), many = part.faces.flat().length, px = mx + (at[0] / many) * (1 + 0.4 * near), pz = mz + (at[1] / many) * (1 + 0.4 * near), own = new Body(part.faces.map((f) => f.map(([a, b, c]): V3 => [a - at[0] / many, b, c - at[1] / many])));
      if (roll() < 0.12 * near) continue;
      const lean = 0.04 + near * near * (0.25 + 0.6 * roll()), chamfer = own.chipped(roll, [wide * 0.3, 0.1, 0.35], 3, 0.25);
      heap.put(chamfer, leaning([px, lie.at(px, pz) + 0.1 + 0.32 * near * roll() + 0.25 * lean, pz], (roll() - 0.5) * 0.5 * near, tipped(px, pz, lean, roll, 0.3 * near)), { tone: tone + 0.15 * roll(), wear: 0.25, rough: 0.2 }, 0.45, lie.at);
    }
  }
  return heap;
}

type Layer = { many: number; from: number; to: number; size: V2; cuts: number; step: number; tone: V2; /** wie flach, 1 würfelig */ flat: number };
/** Von groß nach fein, vom Rand zur Asche */
const LAYERS: readonly Layer[] = [
  { many: 74, from: 19.5, to: 25.6, size: [0.32, 0.95], cuts: 5, step: 0.5, tone: [-0.25, 0.45], flat: 0.55 },
  { many: 560, from: 9, to: 27.5, size: [0.12, 0.36], cuts: 3, step: 1, tone: [-0.5, 0.4], flat: 0.6 },
  { many: 1500, from: 9, to: 28.5, size: [0.03, 0.11], cuts: 1, step: 1, tone: [-0.7, 0.5], flat: 0.7 },
];
export function rubble(kit: Kit, lie: Lie): Heap {
  const heap = new Heap(), roll = kit.rng("schutt");
  for (const { many, from, to, size, cuts, step, tone, flat } of LAYERS) for (let i = 0, tries = 0; i < many && tries < many * 12; tries++) {
    const r = to - (to - from) * roll() ** 1.4, a = (roll() - 0.5) * 2.1, x = 20 + Math.sin(a) * r, z = -30 + Math.cos(a) * r, d = lie.gap(x, z);
    // Schutt sammelt sich in Strahlen, die vom Einschlag ausgehen. Dazwischen liegt nur Asche.
    if (z > -0.7 || d < 2.5 || roll() > 0.08 + smooth(0.4, 0.62, kit.noise(a * 5.5, r * 0.16, 71) * 0.65 + 0.35 * kit.noise(x * 0.7, z * 0.7, 73))) continue;
    i++;
    const s = size[0] + (size[1] - size[0]) * roll() ** 2.6, half: V3 = [s, s * flat * (0.6 + 0.6 * roll()), s * (0.55 + 0.4 * roll())];
    heap.put(Body.box(...half).chipped(roll, half, cuts, 0.55), leaning([x, lie.at(x, z) + half[1] * 0.45, z], roll() * 7, tipped(x, z, 0.35, roll, 0.9)), { tone: clamp(tone[0] + (tone[1] - tone[0]) * roll() - 0.45 * smooth(9, 4, d), -1, 1), wear: 0.2 * roll(), rough: 0.4 }, step, lie.at);
  }
  return heap;
}
/** Abbrüche des Steins: dunkle Splitter, die in der aufgeworfenen Erde stecken und von ihm weg kippen */
export function shards(kit: Kit, lie: Lie): Heap {
  const heap = new Heap(), roll = kit.rng("abbrueche");
  for (let i = 0; i < 105; i++) {
    const x = 4 + 32 * roll(), large = roll() ** 5, d = 0.35 + 3 * roll() ** 2 + 1.1 * large, z0 = -25 + roll(), z = z0 + d - lie.gap(x, z0), s = 0.1 + 1.25 * large, half: V3 = [s * (0.45 + 0.4 * roll()), s * (0.8 + 0.9 * roll()), s * (0.22 + 0.25 * roll())];
    // Vor dem großen Riss bleibt es frei: Er läuft sichtbar bis in die Erde.
    if (Math.abs(x - 12.4) < 1.9 && s > 0.25) continue;
    heap.put(Body.box(...half).chipped(roll, half, 7, 0.6), leaning([x, lie.at(x, z) + half[1] * 0.35, z], roll() * 7, tipped(x, z, 0.75, roll, 0.9)), { tone: -0.75 + 0.35 * roll(), dirt: 0.35, rough: 0.35 + 0.4 * roll() }, 0.5, lie.at);
  }
  return heap;
}

/** Ein Bogen des alten Rings, bis zu den Kämpfern versunken, und eine Säule, die beim Einschlag vom Stein weg gefallen ist */
export function relics(kit: Kit, lie: Lie): Heap {
  const heap = new Heap(), roll = kit.rng("reste"), look = (): Skin => ({ tone: 0.65 + 0.35 * roll(), wear: 0.8, rough: 0.6 });
  const [x, z] = [25.9, -18.6], line = arch({ half: 1.65, spring: 1.1, point: 1.25 }, 9), foot = leaning([x, lie.at(x, z) - 0.35, z], -0.22, [0.12, 1, 0.12]);
  const stand = (poly: readonly V2[], deep: number) => new Body(Body.prism(poly.map(([a, b]): V2 => [a, -b]), -deep, deep).faces.map((f) => f.map(([a, b, c]): V3 => [a, -c, b])));
  line.slice(1).forEach((q, i) => {
    const p = line[i]!, out = ([a, b]: V2, by: number): V2 => { const l = Math.hypot(a, b - 0.8); return [a + (a / l) * by, b + ((b - 0.8) / l) * by]; };
    // Rechts vom Schlussstein fehlt einer: Der Bogen hält gerade noch.
    if (i !== 6) heap.put(stand([p, q, out(q, 0.62 + 0.1 * roll()), out(p, 0.62)], 0.55 + 0.05 * roll()).chipped(roll, [2, 2.4, 0.5], 1, 0.12), foot, look(), 0.4, lie.at);
  });
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) heap.put(stand([[s * 1.65, k * 0.5 - 0.5], [s * (2.3 + 0.15 * roll()), k * 0.5 - 0.5], [s * (2.3 + 0.15 * roll()), k * 0.5 - 0.02], [s * 1.65, k * 0.5 - 0.02]], 0.6), foot, look(), 0.4, lie.at);
  const round = (r: number) => Array.from({ length: 14 }, (_, i): V2 => [r * Math.cos((i / 7) * Math.PI), -r * Math.sin((i / 7) * Math.PI)]), [ax, az] = away(13.6, -13);
  for (let k = 0; k < 5; k++) {
    const far = k * 1.34 + 0.25 * k * roll(), cx = 13.6 + ax * far, cz = -13.4 + az * far, capital = k === 4;
    heap.put(Body.prism(round(capital ? 0.72 : 0.5), -0.6 + (capital ? 0.35 : 0), 0.6).chipped(roll, [0.5, 0.6, 0.5], 1, 0.2), leaning([cx, lie.at(cx, cz) + 0.3, cz], 0, [ax + (roll() - 0.5) * 0.35, 0.12 * (roll() - 0.3), az + (roll() - 0.5) * 0.35]), look(), 0.4, lie.at);
  }
  return heap;
}
