// Mauer der stehenden Joche: Quader, Keilsteine und Gesims wie am alten Ring (`platz-ring/bay.ts`), oben abgetragen bis zu `rise`. Dazu ein
// zweiter, zurückgesetzter Bogen in jeder Öffnung und das Gesims dort, wo es abgebrochen ist.
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { arch, bay, openAt } from "../platz-ring/bay.ts";
import type { Frame, Masonry } from "../platz-ring/masonry.ts";
import { type Bay, frameOf, halfOf, riseAt, STOREYS, FOOT } from "./plan.ts";

/** Wie weit eine Bruchkante von Stein zu Stein springt (m) */
const RAGGED = 0.35;
type Storey = (typeof STOREYS)[number];
type Site = { m: Masonry; f: Frame; storey: Storey; side: number; roll: () => number; top(u: number): number };
const shade = (roll: () => number) => 0.75 * (roll() - 0.6);

/** Zurückgesetzter Bogen: so weit springt er in die Öffnung vor, so weit liegt er hinter der Mauerfläche */
const STEP = 0.24, BACK = 0.62;
function inner({ m, f, storey: { low, half, spring, point, deep }, roll, top }: Site): void {
  const line = arch({ half: half - STEP, spring, point }, 11), outer = arch({ half: half + 0.05, spring, point }, 11);
  for (let i = 1; i < line.length; i++) {
    const p = line[i - 1]!, q = line[i]!;
    if (Math.min(top(p[0]), top(q[0])) < (p[1] + q[1]) / 2 + 0.35) continue;
    m.prism(f, [p, outer[i - 1]!, outer[i]!, q], { from: -deep, to: -BACK + 0.05 * roll(), edge: 0.04, tone: shade(roll) });
  }
  const start = low < 0 ? FOOT : low, many = Math.max(1, Math.round((spring - start) / 0.82)), tall = (spring - start) / many;
  for (let k = 0; k < many; k++) for (const s of [-1, 1]) {
    const v0 = start + k * tall, u: V2 = s < 0 ? [-half - 0.05, STEP - half] : [half - STEP, half + 0.05];
    if (top(s * half) > v0 + tall) m.block(f, u, [v0, v0 + tall - 0.012], { from: -deep, to: -BACK - 0.03 * roll(), tone: shade(roll), dirt: 0.2 * roll() });
  }
}
/** Abgebrochenes Gesims: Stein für Stein, solange die Mauer darunter steht. Ganze Gesimse legt `bay` selbst. */
function ledge({ m, f, storey: { high, deep }, side, roll, top }: Site): void {
  if (Math.min(top(-side), top(0), top(side)) >= high) return;
  const many = Math.round((2 * side) / 0.8), wide = (2 * side) / many;
  for (let i = 0; i < many; i++) {
    const u: V2 = [-side + i * wide + 0.005, -side + (i + 1) * wide - 0.005], here = Math.min(top(u[0]), top(u[1]));
    if (here < high - 0.25) continue;
    m.block(f, u, [high - 0.55, high - 0.26], { from: -deep, to: 0.24, tone: shade(roll) + 0.1 });
    if (here >= high) m.block(f, u, [high - 0.26, high], { from: -deep, to: 0.52 - 0.3 * roll() ** 3, edge: 0.05, tone: shade(roll) + 0.2 });
  }
}
/** Dunkler Kern in Pfeilern, Gesims und Säule: Zwischen zwei Steinen einer Lage und wo einer fehlt, blitzte sonst der Himmel durch die ganze Mauer. */
function core({ m, f, storey: { low, high, half, spring, point, deep }, side, top }: Site): void {
  const line = arch({ half, spring, point }, 13), o = f(0, 0, 0), n = f(0, 0, 1), away: V3 = [n[0] - o[0], 0, n[2] - o[2]];
  const plate = ([u0, u1]: V2, [v0, v1]: V2, w: number) => m.quad([f(u0, v0, w), f(u1, v0, w), f(u1, v1, w), f(u0, v1, w)], away, { tone: -1, dirt: 0.8 });
  for (let v = low; v < high - 0.6; v += 0.4) for (const s of [-1, 1]) {
    const edge = Math.max(openAt(line, half, v), openAt(line, half, v + 0.4)) + 0.2;
    let u = side;
    while (u - 0.15 > edge && top(s * (u - 0.15)) > v + 0.9) u -= 0.15;
    if (side - u > 0.2) plate([s * u, s * side], [v, v + 0.4], -deep / 2);
  }
  if (Math.min(top(-side), top(0), top(side)) >= high) plate([-side, side], [high - 0.62, high - 0.03], -deep / 2);
  if (top(side) > low + 0.9) plate([side - 0.36, side + 0.36], [low, Math.min(high, top(side)) - 0.1], 0.01);
}
export function wall(kit: Kit, m: Masonry, bays: readonly Bay[], name: string): void {
  const roll = kit.rng(name);
  for (const one of bays) {
    const side = halfOf(one), f = frameOf(one), rag = Array.from({ length: 12 }, () => RAGGED * roll()), top = (u: number) => riseAt(one, u) + rag[Math.min(11, Math.max(0, Math.floor(((u + side) / side) * 6)))]!;
    for (const storey of STOREYS) {
      const { low, high, half, spring, point, deep } = storey, site: Site = { m, f, storey, side, roll, top };
      if (Math.max(...one.rise.map(([, h]) => h)) < low + 0.3) continue;
      bay(m, f, { low, high, foot: low < 0 ? FOOT : low, half, spring, point, side, deep, top, blind: false }, roll);
      inner(site); ledge(site); core(site);
    }
  }
}
