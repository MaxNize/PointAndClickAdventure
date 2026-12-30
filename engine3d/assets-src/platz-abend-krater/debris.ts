// Was im Krater liegt: aufgeworfene Platten des alten Platzes, am Kamm und am Grubenrand steil, dazwischen halb versunken. Dazu Blöcke und
// Splitt in Strahlen vom Einschlag weg. Jede Platte, die steht, zieht im tiefen Licht einen langen Schatten.
import { type Matrix4, Vector3 } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { lay } from "../platz-abend-bruestung/stones.ts";
import { smooth } from "../platz-huelle/plan.ts";
import { Body, Heap, leaning, type Skin } from "../platz-mulde/body.ts";
import { away, CEILING, type Form, POLE } from "./plan.ts";

type Roll = () => number;
/** Ein Gürtel: wie viele, wie weit vom Kamm (`crest`) oder vom Grubenrand (`pit`), halbe Größe, Neigung */
type Belt = { many: number; edge: "crest" | "pit"; from: number; to: number; size: readonly [number, number]; lean: readonly [number, number]; step: number };
const SLABS: readonly Belt[] = [
  { many: 90, edge: "crest", from: -0.5, to: 1.2, size: [0.22, 1], lean: [0.3, 2.6], step: 0.5 },
  { many: 120, edge: "crest", from: 2, to: 11.5, size: [0.22, 1.1], lean: [0.05, 2.4], step: 0.5 },
  { many: 40, edge: "pit", from: -1.4, to: 0.3, size: [0.25, 1.2], lean: [0.2, 1.9], step: 0.5 },
];
/** Höher als erlaubt ragt kein Stück: Was zu hoch stünde, sinkt ein. */
function sunk(body: Body, where: Matrix4): Matrix4 {
  const v = new Vector3(), top = Math.max(...body.faces.flat().map((p) => v.set(...p).applyMatrix4(where).y)), over = top - CEILING + 0.02;
  if (over > 0) where.elements[13]! -= over;
  return where;
}
const spot = (form: Form, a: number, edge: Belt["edge"], by: number): readonly [number, number] => { const r = form.ray(a)[edge] - by; return [POLE.x + Math.sin(a) * r, POLE.z - Math.cos(a) * r]; };

/** Umriss eines Bruchstücks: fünf bis sieben Ecken, keine zwei gleich, oben enger als unten */
function shard(roll: Roll, [wide, thick, deep]: V3): Body {
  const many = 5 + Math.floor(3 * roll()), first = roll() * 7, poly = Array.from({ length: many }, (_, i): V2 => { const a = first + ((i + 0.55 * (roll() - 0.5)) / many) * 2 * Math.PI, far = 0.72 + 0.38 * roll(); return [Math.cos(a) * wide * far, -Math.sin(a) * deep * far]; });
  return Body.prism(poly, -thick, thick).chipped(roll, [wide, thick, deep], 3, 0.4);
}

export function slabs(kit: Kit, form: Form): Heap {
  const heap = new Heap(), roll = kit.rng("platten");
  for (const { many, edge, from, to, size, lean, step } of SLABS) for (let i = 0; i < many; i++) {
    // Gleichmäßig über den Bogen, den man sieht, mit Zufall: So entstehen keine Haufen und keine Zahnreihe.
    const a = ((i + 0.9 * roll()) / many - 0.5) * 2.9, [x, z] = spot(form, a, edge, from + (to - from) * roll()), s = size[0] + (size[1] - size[0]) * roll() ** 2.4, half: V3 = [s, 0.05 + 0.07 * roll() + 0.04 * s, s * (0.6 + 0.4 * roll())];
    const out = away(x, z), tip = lean[0] + (lean[1] - lean[0]) * roll() ** 1.4, up: V3 = [out[0] * tip + 0.5 * (roll() - 0.5), 1, out[2] * tip + 0.5 * (roll() - 0.5)], sine = tip / Math.hypot(1, tip);
    const body = shard(roll, half), skin: Skin = { tone: 0.8 * roll() - 0.1, wear: 0.35 * roll(), rough: 0.2 };
    lay(heap, body, sunk(body, leaning([x, form.height(x, z) + half[2] * sine * (0.2 + 0.4 * roll()) + 0.04, z], (roll() - 0.5) * 1.6, up)), () => skin, step);
  }
  return heap;
}

type Layer = { many: number; size: readonly [number, number]; cuts: number; flat: number; tone: readonly [number, number] };
/** Von groß nach fein */
const LAYERS: readonly Layer[] = [
  { many: 150, size: [0.16, 0.5], cuts: 5, flat: 0.6, tone: [-0.4, 0.4] },
  { many: 900, size: [0.07, 0.2], cuts: 2, flat: 0.65, tone: [-0.6, 0.4] },
];
export function rubble(kit: Kit, form: Form): Heap {
  const heap = new Heap(), roll = kit.rng("schutt");
  for (const { many, size, cuts, flat, tone } of LAYERS) for (let i = 0, tries = 0; i < many && tries < many * 14; tries++) {
    const a = (roll() - 0.5) * 2.9, { crest, pit } = form.ray(a), by = -0.6 + (crest - pit + 5) * roll(), [x, z] = spot(form, a, "crest", by);
    // Zwischen den Strahlen liegt nur Asche. Am Fuß der Abbrüche sammelt sich Schutt.
    const foot = Math.max(smooth(2.6, 1.2, Math.abs(by - 1.6)), smooth(1.6, 0.6, Math.abs(crest - by - pit + 3)));
    if (roll() > 0.06 + 0.7 * form.streak(x, z) + 0.45 * foot) continue;
    i++;
    const s = size[0] + (size[1] - size[0]) * roll() ** 2.4, half: V3 = [s, s * flat * (0.6 + 0.6 * roll()), s * (0.55 + 0.4 * roll())], out = away(x, z), up: V3 = [out[0] * 0.3 + 0.9 * (roll() - 0.5), 1, out[2] * 0.3 + 0.9 * (roll() - 0.5)];
    const body = Body.box(...half).chipped(roll, half, cuts, 0.5), skin: Skin = { tone: tone[0] + (tone[1] - tone[0]) * roll(), wear: 0.2 * roll(), rough: 0.24 };
    heap.put(body, sunk(body, leaning([x, form.height(x, z) + half[1] * 0.5, z], roll() * 7, up)), skin, 1.2, form.height);
  }
  return heap;
}
