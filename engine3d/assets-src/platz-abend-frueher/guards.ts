// Aufgeworfene Erde am Fuß des Steins und darauf vier Wachen mit ihren Feuerschalen. Sie sind rund 40 Bildpunkte hoch: Es zählt nur der Umriss
// aus schwerem Umhang, Helm mit Krempe und Lanze, in den Maßen von `platz-wachen/figure.ts`.
import { BufferAttribute, type BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { bytes, mix } from "../platz-abend-himmel/tones.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { Masonry } from "../platz-ring/masonry.ts";
import { BANK, GUARD, GUARDS } from "./plan.ts";

const CLOAK: V2[] = [[0.4, 0.04], [0.33, 0.55], [0.28, 0.98], [0.29, 1.28], [0.25, 1.38], [0.13, 1.47], [0.1, 1.52], [0.085, 1.66]], HELMET: V2[] = [[0, 1.64], [0.19, 1.67], [0.19, 1.685], [0.125, 1.73], [0.11, 1.815], [0.06, 1.89], [0.022, 1.95], [0, 2.02]];
const BOWL: V2[] = [[0, 0], [0.16, 0.02], [0.04, 0.08], [0.035, 0.66], [0.12, 0.72], [0.31, 0.88], [0.29, 0.9], [0, 0.84]], FLAME: V2[] = [[0.1, 0.86], [0.19, 0.96], [0.14, 1.1], [0.05, 1.27], [0, 1.42]];
const NIGHT: V3 = [0.004, 0.002, 0.0015], EARTH: V3 = [0.03, 0.011, 0.006], WHITE: V3 = [1, 0.5, 0.09], EMBER: V3 = [0.75, 0.1, 0.012];

/** Höhe der Erde: Schollen und Buckel, nach vorn fällt sie ab */
export function bankAt(kit: Kit, x: number): number { return BANK.high + 0.5 * (kit.noise(x * 0.35, 1, 5) - 0.5) + 0.34 * (kit.noise(x * 1.7, 2, 9) - 0.5) + 0.12 * (kit.noise(x * 5, 3, 2) - 0.5); }
function bank(kit: Kit): BufferGeometry {
  const m = new Masonry(), step = 0.3, many = 140, x0 = 4.75 - (many * step) / 2, row = (x: number, k: number): V3 => [x, bankAt(kit, x) - [0, 0.5, 3.4][k]! - 0.2 * k * kit.noise(x * 2.4, k, 7), BANK.z + [0, 0.7, 2.2][k]!];
  for (let i = 0; i < many; i++) for (const k of [0, 1]) { const [a, b] = [x0 + i * step, x0 + (i + 1) * step]; m.quad([row(a, k + 1), row(b, k + 1), row(b, k), row(a, k)], [0, 0.4, 1]); }
  return m.done();
}
/** Malt je Ecke: `tone` bekommt Ort und Normale. */
function paint(g: BufferGeometry, tone: (at: V3, n: V3) => V3): BufferGeometry {
  const p = g.attributes.position!, n = g.attributes.normal!, color = new Uint8Array(p.count * 4);
  for (let i = 0; i < p.count; i++) color.set([...bytes(tone([p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)])), 60], i * 4);
  g.setAttribute("color", new BufferAttribute(color, 4, true)); g.userData.painted = true;
  return g;
}
function guard(kit: Kit, rests: boolean, side: number): BufferGeometry {
  const x = rests ? 0.03 * side : 0.43 * side, z = rests ? 0.33 : 0.17, turned = (line: V2[], segments: number) => kit.lathe(line, { segments, bevel: 0 });
  const arms = (rests ? [-1, 1] : [side]).map((s) => kit.tube([[s * 0.2, 1.38, 0], [s * 0.37, 1.1, 0.1], [x, 1.13, z]], 0.06, { radial: 5 }));
  return kit.merge(kit.place(turned(CLOAK, 14), { at: [0, 0, 0] }), turned(HELMET, 12), kit.tube([[x, 0, z], [x, 2.6, z]], 0.026, { radial: 5 }), kit.place(turned([[0, 2.5], [0.03, 2.55], [0.062, 2.7], [0, 3.02]], 5), { at: [x, 0, z] }), ...arms);
}
export function watch(kit: Kit): { dark: BufferGeometry; fire: BufferGeometry } {
  const dark: BufferGeometry[] = [], fire: BufferGeometry[] = [];
  for (const { x, rests, side } of GUARDS) {
    const put = (g: BufferGeometry, by: number) => kit.place(g, { at: [x + by, bankAt(kit, x + by) - 0.03, BANK.z + 0.12], scale: GUARD });
    dark.push(put(guard(kit, rests, side), 0), put(kit.lathe(BOWL, { segments: 10, bevel: 0 }), -0.62 * side));
    fire.push(put(kit.lathe(FLAME, { segments: 6, bevel: 0 }), -0.62 * side));
  }
  const earth = paint(bank(kit), ([x, y], n) => mix(NIGHT, EARTH, (0.25 + 0.9 * clamp(n[1])) * smooth(-0.6, 0.3, y - bankAt(kit, x) + 0.3)));
  return { dark: kit.merge(earth, paint(kit.merge(...dark), (_, n) => mix(NIGHT, EARTH, 0.7 * clamp(n[1]) + 0.35 * smooth(0.75, 1, Math.abs(n[0]))))), fire: paint(kit.merge(...fire), ([, y], n) => mix(WHITE, EMBER, smooth(0.35, 0.95, 1 - n[2]) + 0.4 * smooth(0.6, 1.1, y))) };
}
