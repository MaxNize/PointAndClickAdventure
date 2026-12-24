// Gebälkarme: Sie führen vom Gesims an den Pfeilern (±45°) zu den freien Säulen und tragen je eine Vase.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import type { V2, V3 } from "../kit/solid.ts";
import { at, COLUMN_TOP, COLUMNS } from "./plan.ts";
import { grid, range } from "./surface.ts";

/** Auskragung [nach außen, Höhe] von der Unterkante bis oben, danach die Deckfläche. */
const PROFILE: V2[] = [[0, COLUMN_TOP], [0, 5.24], [0.075, 5.25], [0.075, 5.3], [0.09, 5.31], [0.13, 5.36], [0.15, 5.365], [0.15, 5.405], [0.135, 5.42]];
const HALF = 0.25;

function stub(kit: Kit, [x, z]: V2): BufferGeometry[] {
  const wall = at(x < 6 ? -45 : 45, 6, 0), dx = wall[0] - x, dz = wall[2] - z, l = Math.hypot(dx, dz), u: V2 = [dx / l, dz / l], n: V2 = [-u[1], u[0]];
  const point = (along: number, across: number, y: number): V3 => [x + u[0] * along + n[0] * across, y, z + u[1] * along + n[1] * across];
  // Umlauf um drei Seiten: Wand, Ende über der Säule, zurück zur Wand
  const loop = (out: number, y: number): V3[] => { const e = HALF + out; return [point(l + 0.1, -e, y), point(l / 2, -e, y), point(-e, -e, y), point(-e, 0, y), point(-e, e, y), point(l / 2, e, y), point(l + 0.1, e, y)]; };
  const sides = grid(PROFILE.map(([out, y]) => loop(out, y)), { crease: 32 });
  const cap = (y: number, e: number, up: boolean) => grid(range(2).map((j) => range(4).map((i) => point(-e + ((l + 0.1 + e) * i) / 3, (up ? 1 - 2 * j : 2 * j - 1) * e, y))));
  const urn = kit.lathe([[0, 0], [0.15, 0], [0.15, 0.05], [0.06, 0.09], [0.05, 0.13], [0.1, 0.17], [0.165, 0.3], [0.175, 0.4], [0.15, 0.45], [0.1, 0.48], [0.13, 0.52], [0.125, 0.54], [0.05, 0.6], [0.03, 0.64], [0.045, 0.68], [0.03, 0.72], [0, 0.735]], { segments: 22, bevel: 0, crease: 45 });
  return [
    kit.paint(sides, { tone: -0.12, wear: 0.5, where: ([, y]) => (y > 5.355 && y < 5.41 ? 0.75 : 0.05) }), kit.paint(cap(COLUMN_TOP, HALF, false), { tone: -0.12 }), kit.paint(cap(5.42, HALF + 0.135, true), { tone: -0.12 }),
    kit.place(kit.paintWear(kit.paint(urn, { tone: 0.02 }), { amount: 0.5 }), { at: [x, 5.418, z] }),
  ];
}

export const buildStubs = (kit: Kit): BufferGeometry[] => COLUMNS.flatMap((c) => stub(kit, c));
