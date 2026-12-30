// Die Bauten, an denen man sich zurechtfindet. Es sind dieselben wie in der Aussicht des Festsaals: Pilgerhalle mit zwei Türmen, Badehaus mit
// Kuppel, Wasserleitung und Tor, dazu Uhrturm und Glockenturm. Jeder ist ein geschlossener Körper. Ursprung: Mitte seines Bauplatzes.
import type { BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { box, round, saddle, towered } from "./forms.ts";
import type { SITES } from "./plan.ts";
import { FOOT } from "./plan.ts";
import type { Opening } from "./windows.ts";

export type Landmark = { solids: BufferGeometry[]; holes: BufferGeometry[]; openings: Opening[] };
const spike = (kit: Kit, x: number, z: number, y: number, tall: number): BufferGeometry => kit.lathe([[0, 0], [0.03, 0], [0.024, tall * 0.5], [0.05, tall * 0.55], [0.024, tall * 0.6], [0.012, tall], [0, tall]], { segments: 6, bevel: 0 }).translate(x, y, z);
/** Bogen als Bohrer, von vorn nach hinten durch die Mauer */
const arch = (kit: Kit, x: number, r: number, low: number, spring: number, deep: number): BufferGeometry => {
  const curve = Array.from({ length: 9 }, (_, i): V2 => [x + r * Math.cos((Math.PI * i) / 8), spring + r * Math.sin((Math.PI * i) / 8)]);
  return kit.extrude([[x - r, low], [x + r, low], ...curve], { depth: deep, bevel: 0, rim: 0, center: true });
};
const slits = (x: number, z: number, from: number, to: number, w = 0.08): Opening[] => Array.from({ length: Math.floor((to - from) / 0.55) + 1 }, (_, i) => ({ x, y: from + i * 0.55, z, w, h: 0.2 }));

function hall(kit: Kit): Landmark {
  const nave = saddle(kit, { w: 1.3, d: 2.4, eave: 2.05, rise: 0.95 }, false), side = [-1, 1].flatMap((s) => towered(kit, 0.52, s < 0 ? 4.1 : 3.75, s < 0 ? 1.75 : 1.5, [s * 0.98, 0.95]));
  const rider = [box(kit, [0.2, 1, 0.2], [0, 2.75, -0.35]), kit.csg.hull([box(kit, [0.26, 0.03, 0.26], [0, 3.7, -0.35]), box(kit, [0.02, 0.02, 0.02], [0, 4.55, -0.35])])];
  const piers = [-1, 1].flatMap((s) => [-0.75, -0.2, 0.35].map((z) => box(kit, [0.18, 1.6 - FOOT, 0.12], [s * 0.72, FOOT, z])));
  return { solids: [...nave, ...side, ...rider, ...piers], holes: [], openings: [...[-0.98, 0.98].flatMap((x) => slits(x, 1.21, 1.5, 3.3)), ...[-0.36, 0, 0.36].map((x) => ({ x, y: 1.35, z: 1.2, w: 0.16, h: x ? 0.5 : 0.7 }))] };
}
function clock(kit: Kit): Landmark {
  const w = 0.82, h = 3.25, corner = w / 2 - 0.02, small = [-1, 1].flatMap((x) => [-1, 1].map((z) => round(kit, [[0.02, h - 0.75], [0.13, h - 0.5], [0.13, h + 0.12], [0.17, h + 0.14], [0.012, h + 0.62]], [x * corner, z * corner], 8)));
  return { solids: [...towered(kit, w, h, 1.6), ...small, spike(kit, 0, 0, h + 1.55, 0.4)], holes: [], openings: [{ x: 0, y: 2.55, z: w / 2, w: 0.34, h: 0.34 }, ...slits(-0.15, w / 2, 0.7, 1.9), ...slits(0.17, w / 2, 0.95, 1.9)] };
}
function belfry(kit: Kit): Landmark {
  const helm: V2[] = [[0.2, 3.05], [0.36, 3.12], [0.34, 3.3], [0.22, 3.48], [0.12, 3.6], [0.1, 3.75], [0.17, 3.86], [0.1, 4], [0.02, 4.35]];
  return { solids: [box(kit, [0.52, 2.45 - FOOT, 0.52], [0, FOOT, 0]), box(kit, [0.62, 0.07, 0.62], [0, 2.4, 0]), box(kit, [0.5, 0.75, 0.5], [0, 2.4, 0]), box(kit, [0.62, 0.06, 0.62], [0, 3.06, 0]), round(kit, helm, [0, 0], 10)], holes: [arch(kit, 0, 0.12, 2.58, 2.86, 2), kit.place(arch(kit, 0, 0.12, 2.58, 2.86, 2), { rotate: [0, 90, 0] })], openings: slits(0, 0.26, 0.6, 1.9) };
}
function baths(kit: Kit): Landmark {
  const dome: V2[] = [[0.92, FOOT], [0.92, 1.1], [1, 1.12], [1, 1.24], [0.88, 1.25], [0.86, 1.45], [0.72, 1.8], [0.46, 2.04], [0.2, 2.13], [0.19, 2.32], [0.25, 2.34], [0.13, 2.47], [0.02, 2.62]];
  return { solids: [round(kit, dome, [0, 0], 22)], holes: [], openings: [-50, -25, 0, 25, 50].map((a) => { const r = (a * Math.PI) / 180; return { x: 0.915 * Math.sin(r), y: 0.62, z: 0.915 * Math.cos(r), w: 0.12, h: 0.32, turn: a }; }) };
}
/** Wasserleitung auf Bögen: Durch sie hindurch sieht man den Himmel. Links ist sie zu Ende gegangen, der letzte Pfeiler steht allein. */
function aqueduct(kit: Kit): Landmark {
  const bay = 0.78, first = -1.25, top = 1.95, wall = kit.extrude([[first - 0.2, FOOT], [2.2, FOOT], [2.2, top], [first + 0.62, top], [first + 0.5, top - 0.2], [first + 0.3, top - 0.24], [first + 0.12, top - 0.55], [first - 0.2, top - 0.62]], { depth: 0.24, bevel: 0, rim: 0, center: true });
  const holes = Array.from({ length: 4 }, (_, i) => first + 0.55 + i * bay).flatMap((x) => [arch(kit, x, 0.27, -0.3, 0.42, 2), arch(kit, x, 0.24, 0.92, 1.38, 2)]);
  return { solids: [wall, box(kit, [3.5 - 0.62, 0.05, 0.32], [(first + 0.62 + 2.24) / 2, 1.9, 0]), box(kit, [0.28, 1.35 - FOOT, 0.24], [-2.1, FOOT, 0]), box(kit, [0.85, 0.35 - FOOT, 0.2], [-1.65, FOOT, 0])], holes, openings: [] };
}
/** Stadttor. Nach rechts läuft die Mauer flach aus, dort steht die Sonne. */
function gate(kit: Kit): Landmark {
  const towers = [-0.45, 0.2].flatMap((x) => [round(kit, [[0.2, FOOT], [0.19, 1], [0.24, 1.04], [0.24, 1.14], [0.2, 1.16], [0.02, 1.72]], [x, 0], 12)]), teeth = [-0.27, -0.125, 0.02].map((x) => box(kit, [0.07, 0.09, 0.2], [x, 0.84, 0]));
  return { solids: [...towers, box(kit, [0.6, 0.86 - FOOT, 0.22], [-0.125, FOOT, 0]), ...teeth, ...[[0.5, 0.5], [0.68, 0.36], [0.84, 0.2]].map(([x, top]) => box(kit, [0.24, top! - FOOT, 0.12], [x!, FOOT, 0]))], holes: [arch(kit, -0.125, 0.12, 0, 0.32, 2)], openings: [{ x: -0.125, y: 0.66, z: 0.11, w: 0.07, h: 0.12 }] };
}
export const LANDMARKS: Record<keyof typeof SITES, (kit: Kit) => Landmark> = { aqueduct, clock, hall, belfry, baths, gate };
