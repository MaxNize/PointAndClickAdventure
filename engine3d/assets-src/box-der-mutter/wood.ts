// Holz in der Größe einer Schatulle. Das Rezept `holz-dunkel` ist für Möbel gemacht: An 22 cm wären seine Jahre fingerbreit, und
// enger gestellt würde sein Relief zu Riefen. Deshalb liegt es hier weit und flach, die feine Faser steht als Farbe in den Ecken.
import type { BufferGeometry } from "three";
import { walnut } from "../kit/joinery.ts";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Abstand der Zeilen quer zur Faser in Metern */
export const ROW = 0.0008;
/** Anteil der Maserung des Rezepts, der bleibt */
const CALM = 0.55;

/** Zeilen von `a` bis `b`, höchstens `step` auseinander */
export const rows = (a: number, b: number, step = ROW): number[] => { const n = Math.max(1, Math.ceil(Math.abs(b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n); };

/** Gitter mit Blick nach oben (+y) aus `at(x, z)`. `hole`: Radius um die Mitte, der frei bleibt */
export function sheet(xs: readonly number[], zs: readonly number[], at: (x: number, z: number) => V3, hole = 0): BufferGeometry {
  const index: number[] = [], row = xs.length, points = zs.flatMap((z) => xs.flatMap((x) => at(x, z)));
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < row - 1; i++) {
    const a = j * row + i, c = a + row;
    if (Math.max(Math.abs(xs[i]!), Math.abs(xs[i + 1]!)) ** 2 + Math.max(Math.abs(zs[j]!), Math.abs(zs[j + 1]!)) ** 2 < hole * hole) continue;
    index.push(a, c, a + 1, a + 1, c, c + 1);
  }
  return finish({ points, index }, { crease: 48 });
}

export type Where = (p: V3) => number;
export type Look = { tone?: number; wear?: number; /** Schein der Naht auf dem Holz daneben */ shine?: Where; /** Dunkle Fugen und Schnitte */ cut?: Where; seed: number };

/** Nussbaum mit feiner Faser entlang U: scharfe dunkle Poren, eine Zeile breit, dazwischen weiches Frühholz, von Hand geölt und nie ganz gleich */
export function finewood(kit: Kit, source: BufferGeometry, { tone = 0, wear = 0.5, shine, cut, seed }: Look): BufferGeometry {
  const g = walnut(kit, source, tone, { spread: 0.06, wear }), { uv, color, position: p } = g.attributes, a = color!.array;
  const clamp = (v: number) => Math.min(255, Math.max(0, Math.round(v)));
  for (let i = 0; i < p!.count; i++) {
    const u = uv!.getX(i), v = uv!.getY(i) + 0.0016 * (kit.noise(u * 11, uv!.getY(i) * 24, seed) - 0.5), at: V3 = [p!.getX(i), p!.getY(i), p!.getZ(i)];
    const fine = kit.noise(u * 26, v * 780, seed + 3) - 0.5, broad = kit.noise(u * 5, v * 130, seed + 5) - 0.5, pore = Math.min(1, Math.max(0, kit.noise(u * 17, uv!.getY(i) * 1250, seed + 9) - 0.64) * 7);
    const dark = Math.min(1, cut?.(at) ?? 0), light = Math.min(1, shine?.(at) ?? 0);
    a[i * 4 + 3] = clamp(a[i * 4 + 3]! + 255 * (fine * 0.5 + broad * 0.24 - pore * 0.62 - dark * 0.75));
    a[i * 4 + 1] = clamp(Math.max(a[i * 4 + 1]! * (1 - dark), 255 * light));
    a[i * 4 + 2] = clamp(a[i * 4 + 2]! + 255 * (dark * 0.95 + pore * 0.55));
    uv!.setXY(i, u * CALM, v * CALM);
  }
  return g;
}

/** Ungleichmäßig, wie von einer Flamme hinter dem Spalt: 0,45 bis 1 */
export const flicker = (kit: Kit, x: number, z: number): number => 0.45 + 0.55 * Math.min(1, Math.max(0, kit.noise(x * 34 + 5, z * 34 + 9, 2.5) * 1.6 - 0.3));
