// Außenseite des Ausgangs, Entwurf in echter Größe: Erdrampe zwischen zwei Pfeilern, darüber die dunkle Fassade mit genau einem hellen Fenster.
// Nur aus dem Blick von draußen zurück zu sehen. Dieselben Meter wie im Raum, draußen ist z negativ.
import type { BufferGeometry } from "three";
import { defineAsset } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { grid, inRut } from "../rampe-huelle/ground.ts";
import { FRONT, GATE, LIT, PASSAGE, PIERS, RAMP, ROOM, WINDOWS } from "../rampe-huelle/plan.ts";
import { block, box, core, courses, own } from "../rampe-huelle/walls.ts";

const FACE = -ROOM.wall - 0.12;
/** Von der Ansicht einer Wand nach draußen gedreht: Dort zählt x von rechts nach links. */
const out = (kit: Kit, z: number) => (g: BufferGeometry) => own(kit.place(g, { at: [0, 0, z], rotate: [0, 180, 0] }));

/** Weg vom Tor hinauf, zu beiden Seiten liegt das Gelände oben. Ganz vorn läuft er unter der Kamera weiter. */
function ground(kit: Kit): BufferGeometry {
  const { left, right, deep } = PIERS, end = -19;
  const path = (x: number, z: number) => { const t = Math.min(1, Math.max(0, (-z - 0.35) / (RAMP.far - 0.35))), up = RAMP.rise * (0.5 - 0.5 * Math.cos(Math.PI * t)), side = Math.max(0, left[1] - 0.35 - x, x - right[0] - 0.35), bank = -z > deep ? Math.min(1, side / 1.6) : 1; return x > left[1] - 0.3 && x < right[0] + 0.3 ? up : up + (RAMP.rise + 0.05 - up) * bank; };
  // In der Mitte liegen die Maschen dichter, dort laufen die Spuren.
  // Im rechten Pfeiler taucht das Gelände unter den Seitengang.
  const level = (x: number, z: number) => (x > PASSAGE.from - 0.1 && x < PASSAGE.to + 0.4 && -z < PASSAGE.deep + 0.45 ? -0.4 : path(x, z));
  const g = grid(110, 60, (u, v) => { const s = 2 * u - 1, x = 5 + 13 * (0.25 * s + 0.75 * s ** 3), z = end + (-ROOM.wall - end) * v; return [x, level(x, z) + 0.05 * (kit.noise(x * 0.8, z * 0.8, 2) - 0.5) - 0.05 * inRut(x, 0), z]; });
  kit.paint(g, { tone: -0.8, dirt: 0.7 });
  return own(kit.paint(g, { tone: -1, dirt: 1, where: ([x]) => inRut(x, 0) }));
}

/** Die Fassade als eine Fläche mit flachem Relief, die Fenster sind echte Löcher mit dunklem Grund. */
function facade(kit: Kit): { stone: BufferGeometry[]; dark: BufferGeometry[]; lit: BufferGeometry[]; bars: BufferGeometry[] } {
  const { from, to, low, high } = FRONT, { columns, rows, w, h } = WINDOWS, spots = columns.flatMap((x, column) => rows.map((y, row) => ({ x, y, lit: column === LIT.column && row === LIT.row })));
  const mirror = (x: number) => -x, gate = box(mirror(GATE.to + 0.13), mirror(GATE.from - 0.13), low, GATE.high + 0.17), gang = box(mirror(PASSAGE.to + 0.2), mirror(PASSAGE.from - 0.1), low, PASSAGE.high + 0.25), turn = out(kit, FACE + 0.1);
  const holes = spots.map(({ x, y }) => ({ from: mirror(x) - w / 2, to: mirror(x) + w / 2, low: y - h / 2, high: y + h / 2 }));
  const stone = [turn(core(kit, box(mirror(to), mirror(from), low, high), [...holes.map((o) => box(o.from, o.to, o.low, o.high)), gate, gang], 0, 0.1))];
  const wall = (z: number) => (g: BufferGeometry) => own(kit.place(g, { at: [0, 0, z] }));
  // Pfeiler zwischen den Fenstern, drei Gesimse, Rahmen um jedes Fenster. Der über dem rechten Torpfeiler beginnt erst auf ihm, darunter liegt der Seitengang.
  for (const x of [-7.6, -3.6, 0.4, 7.2, 11.2, 15.2]) for (const [y, tall, deep] of [[2.4, 6.4, 0.75], [8.3, 5.4, 0.5]] as const) { const cut = x === 7.2 && y < 5 ? PIERS.high + 0.8 : 0; stone.push(block(kit, [0.85, tall - cut, deep], [x, y + cut / 2, FACE - deep / 2], -0.75), block(kit, [1, 0.16, deep + 0.12], [x, y + tall / 2, FACE - deep / 2 - 0.03], -0.6)); }
  for (const [y, tall, deep] of [[3.45, 0.22, 0.22], [6.5, 0.18, 0.18], [9.75, 0.3, 0.32]] as const) stone.push(block(kit, [to - from, tall, deep], [(from + to) / 2, y, FACE - deep / 2], -0.6));
  for (const { x, y } of spots) stone.push(...[-1, 1].map((s) => block(kit, [0.16, h + 0.3, 0.12], [x + s * (w / 2 + 0.08), y, FACE - 0.05], -0.55)), block(kit, [w + 0.5, 0.18, 0.2], [x, y - h / 2 - 0.09, FACE - 0.08], -0.5), block(kit, [w + 0.5, 0.2, 0.16], [x, y + h / 2 + 0.1, FACE - 0.06], -0.5));
  const pane = (x: number, y: number) => wall(FACE + 0.22)(kit.place(kit.bevelBox(w + 0.3, h + 0.3, 0.04, { bevel: 0 }), { at: [x, y, 0] }));
  const bars = spots.flatMap(({ x, y }) => [block(kit, [0.05, h, 0.05], [x, y, FACE + 0.08], -0.6, 0.006), ...[-0.3, 0.3].map((d) => block(kit, [w, 0.04, 0.04], [x, y + d, FACE + 0.08], -0.6, 0.006))]);
  return { stone, bars, dark: spots.filter((s) => !s.lit).map(({ x, y }) => own(kit.paint(pane(x, y), { tone: -1, dirt: 1 }))), lit: spots.filter((s) => s.lit).map(({ x, y }) => pane(x, y)) };
}

/** Zwei schwere Pfeiler fassen das Tor ein. Im rechten liegt der Seitengang, sein Kern beginnt erst dahinter. */
function piers(kit: Kit): BufferGeometry[] {
  const { deep, high, left, right } = PIERS;
  return [left, right].flatMap(([a, b], i) => {
    const wide = b - a, free = i === 0 ? 0 : PASSAGE.deep - 0.2, cheek = i === 0 ? { at: [b, 0, FACE] as V3, rotate: [0, 90, 0] as V3 } : { at: [a, 0, FACE - deep] as V3, rotate: [0, -90, 0] as V3 };
    return [
      block(kit, [wide - 0.1, high + 0.4, deep - 0.05 - free], [(a + b) / 2, high / 2 - 0.2, FACE - (deep + free) / 2 + 0.02], -1, 0),
      ...courses(kit, { from: -b, to: -a, high, seed: `pfeiler-${i}`, course: 0.41, stone: 0.8 }).map(out(kit, FACE - deep)),
      ...courses(kit, { from: 0, to: deep, high, seed: `backe-${i}`, course: 0.41, stone: 0.8 }).map((g) => own(kit.place(g, cheek))),
      block(kit, [wide + 0.24, 0.2, deep + 0.2], [(a + b) / 2, high + 0.1, FACE - deep / 2], -0.6),
    ];
  });
}

export default defineAsset({
  id: "rampe-aussen",
  budget: { triangles: 70000, size: [26, 13, 18.7], tolerance: 0.6 },
  build(kit) {
    kit.ambient({ distance: 0.6, growth: 0.05, detail: 0.4, ground: false, wall: false });
    const { stone, dark, lit, bars } = facade(kit), calm = { castShadow: false };
    return kit.group(
      kit.mesh(kit.merge([...stone, ...piers(kit)]), "putz"),
      kit.mesh(ground(kit), "putz", calm),
      kit.mesh(kit.merge([...dark, ...bars]), "holz-dunkel", calm),
      kit.part("fensterlicht", kit.mesh(kit.merge(...lit), "leuchten-flamme", calm)),
    );
  },
});
