// Nische des Materiallagers hinter der Lagertür: ein Regal voller Flaschen bis unter die Decke, eine Leiter, darüber die Lampe, die das
// Professorenzimmer beleuchtet. Man sieht sie durch das geklebte Fenster und die offene Tür, betreten kann man sie nicht. Raumfest.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { arch, STORE, STORE_DOOR, SUNK, THIN } from "../professorenzimmer-huelle/measures.ts";

const { from: X0, to: X1, deep: DEEP, h: H } = STORE, W = X1 - X0, own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
const box = (a: number, b: number, lo: number, hi: number): V2[] => [[a, lo], [b, lo], [b, hi], [a, hi]];
/** Bretter des Flaschenregals, unten weit, oben eng */
const LEVELS = [0.08, 0.52, 0.94, 1.34, 1.72, 2.1, 2.48, 2.86, 3.22, 3.58, 3.94, 4.3] as const, SHELF = { z: -1.62, d: 0.3 } as const;
/** Hier stehen die drei Gefäße aus dem Rezept (base.json): Brett in Augenhöhe, von x bis x (m). Die gemalten Flaschen lassen den Platz frei. */
const FREE = { level: 3, from: 4.12, to: 4.88 } as const;
/** Farben der Flaschen: im Dunkeln und wo das Licht hindurchfällt. Gedämpft, damit sie nie mit einer Seelenfarbe streiten. */
const BOTTLES = [["#1b1a22", "#8d7a5a"], ["#141a2a", "#8ea6cf"], ["#141f20", "#587a6d"], ["#181722", "#7c7690"], ["#1c1a1d", "#a08a63"], ["#121828", "#a9bfe6"]] as const;

function walls(kit: Kit): BufferGeometry[] {
  // Mit Brettern verkleidet: Heller Putz stünde so nah an der Lampe überstrahlt in Tür und Fenster
  const face = (w: number, at: V3, turn: number, holes: V2[][] = [], lap = 0.1) => kit.place(sheet(kit, box(-lap, w + lap, -SUNK, H + 0.1), holes, 0.45), { at, rotate: [0, turn, 0] });
  // Vorn mit den Löchern von Tür und Fenster, gespiegelt gesehen, denn diese Seite zeigt nach hinten
  const flip = (p: V2[]): V2[] => p.map(([x, y]): V2 => [X1 - x, y]), front = [flip(arch()), flip(box(STORE_DOOR.x - STORE_DOOR.half, STORE_DOOR.x + STORE_DOOR.half, -SUNK * 0.9, STORE_DOOR.height)).reverse()];
  // Dieselbe Wand noch einmal nach vorn: Nur eine Rückseite wirft Schatten, sonst schiene die Lampe über die Mauer
  const flat = (y: number, turn: number) => kit.place(sheet(kit, box(-0.1, W + 0.1, turn < 0 ? THIN : 0, DEEP + (turn < 0 ? 0.1 : -THIN + 0.1)), [], 0.45), turn < 0 ? { at: [X0, y, 0], rotate: [-90, 0, 0] } : { at: [X0, y, -DEEP - 0.1], rotate: [90, 0, 0] });
  return [face(W, [X0, 0, -DEEP], 0), face(DEEP - THIN, [X0, 0, -THIN], 90, [], 0), face(DEEP - THIN, [X1, 0, -DEEP], -90, [], 0), face(W, [X1, 0, -THIN], 180, front), face(W, [X0, 0, -THIN - 0.005], 0, [arch(), box(STORE_DOOR.x - STORE_DOOR.half, STORE_DOOR.x + STORE_DOOR.half, -SUNK * 0.9, STORE_DOOR.height)].map((h) => h.map(([x, y]): V2 => [x - X0, y]).reverse())), flat(H, 1), flat(0, -1)]
    .map((g) => own(kit.paint(g, { tone: -0.9, dirt: 0.6, where: ([x, y]) => 0.5 + 0.5 * kit.noise(x * 2, y * 2, 3) })));
}
function shelves(kit: Kit): BufferGeometry[] {
  const out = LEVELS.map((y, i) => kit.place(kit.board(W, 0.03, SHELF.d, { bevel: 0.004, segments: 1, rim: 0, tone: 0.3 }), { at: [(X0 + X1) / 2, y - 0.015, SHELF.z], rotate: [0, 0, (i % 3) * 0.25 - 0.25] }));
  for (const x of [X0 + 0.03, X0 + 1, X1 - 1, X1 - 0.03]) out.push(kit.place(kit.board(0.05, 4.4, SHELF.d, { bevel: 0.004, segments: 1, rim: 0, tone: 0.3 }), { at: [x, 2.2, SHELF.z] }));
  // Leiter am rechten Rand, neben dem Weg des Professors
  const [low, top]: [V3, V3] = [[5.42, 0, -0.75], [5.5, 3.9, -1.44]];
  for (const s of [-0.19, 0.19]) out.push(kit.uv(kit.tube([[low[0] + s, low[1], low[2]], [top[0] + s, top[1], top[2]]], 0.021, { radial: 6 }), "grain", { along: "y" }));
  for (let i = 1; i < 13; i++) { const t = i / 13, at = (k: number) => low[k] + (top[k] - low[k]) * t; out.push(kit.tube([[at(0) - 0.19, at(1), at(2)], [at(0) + 0.19, at(1), at(2)]], 0.014, { radial: 5 })); }
  return out;
}
/** Umrisse der Flaschen in Einheiten der Höhe */
const SHAPES: readonly V2[][] = [
  [[0, 0], [0.3, 0], [0.3, 0.55], [0.1, 0.74], [0.1, 0.94], [0.13, 0.95], [0.13, 1], [0, 1]], [[0, 0], [0.26, 0], [0.4, 0.22], [0.26, 0.48], [0.09, 0.62], [0.09, 0.96], [0.13, 1], [0, 1]],
  [[0, 0], [0.36, 0], [0.1, 0.64], [0.1, 0.95], [0.14, 1], [0, 1]], [[0, 0], [0.33, 0], [0.33, 0.8], [0.28, 0.86], [0.28, 0.98], [0, 1]],
];
/** Gemalt statt beleuchtet: Das Licht der Lampe steht immer auf ihnen, und sie kosten keinen gebackenen Punkt. */
function bottles(kit: Kit): BufferGeometry[] {
  const random = kit.rng("flaschen-lager"), out: BufferGeometry[] = [];
  for (const [n, y] of LEVELS.entries()) for (let x = X0 + 0.12 + random() * 0.05; x < X1 - 0.12;) {
    const room = (LEVELS[n + 1] ?? H - 0.05) - y - 0.06, h = room * (0.5 + random() * 0.45), shape = SHAPES[Math.floor(random() * 4)], fat = Math.min(1, 0.26 / h), [dark, light] = BOTTLES[Math.floor(random() * 6)], own = 0.45 + random() * 0.75, z = SHELF.z + 0.02 + random() * 0.05;
    const g = kit.place(kit.lathe(shape.map(([r, v]): V2 => [r * h * fat, v * h]), { segments: 9, bevel: 0 }), { at: [x + 0.4 * h * fat, y, z], rotate: [0, random() * 40, 0] }), fill = y + h * (0.3 + random() * 0.4);
    kit.paintColor(g, dark, { occlusion: 0 });
    // Hell am Rand gegen die Lampe oben, im Inhalt satter
    kit.paintColor(g, light, { occlusion: 0, where: ([, v], [nx, ny, nz]) => Math.min(1, own * (0.25 + 0.16 * y) * (v < fill ? 0.75 : 0.3) * (0.35 + 0.5 * Math.max(0, ny) + 0.75 * Math.abs(nx) ** 3 + 0.35 * Math.max(0, nz))) });
    if (n !== FREE.level || x + 0.8 * h * fat < FREE.from || x > FREE.to) out.push(g);
    x += 0.78 * h * fat + 0.015 + random() * 0.05;
    if (random() < 0.07) x += 0.16;
  }
  return out;
}

export default defineAsset({
  id: "professor-lager",
  budget: { triangles: 70000, size: [3.4, 4.8, 2.1], tolerance: 0.3 },
  build(kit) {
    kit.ambient({ distance: 0.3, growth: 0, ground: false, wall: false });
    return kit.group(kit.mesh(kit.merge([...walls(kit), ...shelves(kit)]), "holz-dunkel"), kit.mesh(kit.merge(bottles(kit)), "bild", { castShadow: false }));
  },
});
