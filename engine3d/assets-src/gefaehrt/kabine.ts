// Die Kabine: eine Kutsche mit runden Ecken. Wände mit ausgeschnittenen Fenstern, Messingrahmen, gewölbtes Lederdach mit Spriegeln.
import type { BufferGeometry, Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import { lineOn, on, rivetsOn, skin, span, wrap, type Surface } from "./flaechen.ts";
import { CABIN, cabin, GIRTH, girthAt, WINDOWS } from "./masse.ts";

const { base, sill, head, eave, top } = CABIN, WALL = 0.024;
const face: Surface = (q, y) => cabin(q, y);
/** Fenster als [von, bis] auf dem Umfang: je Seite zwei, vorn die Windschutzscheibe, hinten ein kleines über der Naht */
const LEFT = WINDOWS.map(([a, b]): V2 => [girthAt(a), girthAt(b)]), RIGHT = LEFT.map(([a, b]): V2 => [GIRTH - b, GIRTH - a]);
const FRONT: V2 = [GIRTH / 2 - 0.46, GIRTH / 2 + 0.46], REAR: V2[] = [[0.02, 0.27], [GIRTH - 0.27, GIRTH - 0.02]];
const OPENINGS = [...LEFT, ...RIGHT, FRONT, ...REAR];
const outline = ([a, b]: V2, by = 0, round = 0.07): V2[] => kitRect(a - by, sill - by, b + by, head + by, round + by);
function kitRect(x0: number, y0: number, x1: number, y1: number, r: number): V2[] {
  const corner = (cx: number, cy: number, from: number) => span(from, from + 90, 6).map((d): V2 => [cx + r * Math.cos((d * Math.PI) / 180), cy + r * Math.sin((d * Math.PI) / 180)]);
  return [...corner(x1 - r, y1 - r, 0), ...corner(x0 + r, y1 - r, 90), ...corner(x0 + r, y0 + r, 180), ...corner(x1 - r, y0 + r, 270)];
}

/** Wand als vier Tafeln, die sich in den Ecken stoßen, mit Löchern für die Fenster */
function walls(kit: Kit): BufferGeometry {
  const cuts = [0, girthAt(-0.98), girthAt(0.86), GIRTH - girthAt(0.86), GIRTH - girthAt(-0.98), GIRTH];
  return kit.merge(...cuts.slice(1).map((to, i) => {
    const from = cuts[i]!, holes = OPENINGS.filter(([a, b]) => a > from && b < to).map((w) => outline(w));
    const panel = kit.extrude({ outline: [[from, base], [to, base], [to, eave], [from, eave]], holes }, { depth: WALL, bevel: 0 });
    return wrap(kit, kit.place(panel, { at: [0, 0, -WALL] }), face, { max: 0.1 });
  }));
}

const loop = (kit: Kit, w: V2, by: number, out: number, radius: number) => kit.tube(lineOn(face, outline(w, by), out), radius, { closed: true, radial: 8 });
/** Mittelsprosse je Fenster, vorn zwei */
const bars = (kit: Kit) => kit.merge(...[...LEFT, ...RIGHT].map(([a, b]) => [(a + b) / 2]).concat([[FRONT[0] + 0.31, FRONT[0] + 0.61]]).flat()
  .map((q) => wrap(kit, kit.place(kit.bevelBox(0.026, head - sill, 0.024, { rim: 0, segments: 1 }), { at: [q, (sill + head) / 2, -0.008] }), face, { max: 0.12 })));
/** Profilleisten: unter den Fenstern ringsum, senkrecht in den Ecken und zwischen den Fenstern. Dazwischen stehen Füllungen vor. */
function mouldings(kit: Kit): BufferGeometry[] {
  const posts = [girthAt(-0.98), girthAt(-0.875), girthAt(0.62), girthAt(0.86)].flatMap((q) => [q, GIRTH - q]), low = base + 0.05;
  const upright = posts.map((q) => wrap(kit, kit.place(kit.bevelBox(0.03, eave - low, 0.02, { bevel: 0.006, rim: 0, segments: 1 }), { at: [q, (eave + low) / 2, 0.006] }), face, { max: 0.14 }));
  const belt = [sill - 0.045, head + 0.024].map((y) => kit.tube(lineOn(face, span(0, GIRTH, 85).slice(0, -1).map((q): V2 => [q, y]), 0.004), 0.009, { closed: true, radial: 8 }));
  const fields = [[-0.96, -0.895], [0.64, 0.84]].flatMap(([a, b]) => [[girthAt(a!), girthAt(b!)], [GIRTH - girthAt(b!), GIRTH - girthAt(a!)]] as V2[]);
  return [...upright, ...belt, ...fields.map(([a, b]) => wrap(kit, kit.place(kit.bevelBox(b - a - 0.05, 0.38, 0.016, { bevel: 0.007, rim: 0 }), { at: [(a + b) / 2, 1.99, 0.004] }), face, { max: 0.12 }))];
}
const pane = (kit: Kit, w: V2) => wrap(kit, kit.place(kit.extrude(outline(w, 0.004), { depth: 0.004, bevel: 0 }), { at: [0, 0, -0.018] }), face, { max: 0.16 });

/** Dach: Leder über Spriegeln, mit Paspel an der Kante und einer Reihe Polsternägel */
function roof(kit: Kit): Object3D[] {
  const ribs = [-0.62, -0.32, -0.02, 0.28, 0.58].map((z) => girthAt(z)), near = (q: number) => Math.min(...ribs.flatMap((r) => [Math.abs(q - r), Math.abs(GIRTH - q - r)]));
  const cover = skin(face, [0, GIRTH], [eave - 0.012, top - 1e-4], [132, 12], { out: (q, y) => 0.012 - 0.006 * Math.min(1, near(q) / 0.05) * Math.min(1, (y - eave) / 0.03), crease: 70 });
  const lining = skin(face, [0, GIRTH], [eave - 0.01, top - 1e-4], [60, 5], { out: () => -0.02, inside: true, crease: 70 });
  const trim = (y: number, r: number, out: number) => kit.tube(lineOn(face, span(0, GIRTH, 97).slice(0, -1).map((q): V2 => [q, y]), out), r, { closed: true, radial: 8 });
  return [
    kit.mesh(kit.paint(cover, { wear: 0.8, where: (p) => (p[1] > 2.37 ? 0.7 : 0.15) }), "leder"), kit.mesh(lining, "samt"),
    kit.mesh(kit.merge(trim(eave - 0.012, 0.011, 0.014), trim(base + 0.012, 0.014, 0.012)), "messing"),
    kit.mesh(rivetsOn(face, span(0, GIRTH, 91).slice(0, -1).map((q): V2 => [q, eave + 0.012]), 0.006, 0.008), "messing"),
  ];
}

/** Tür um das vordere linke und rechte Fenster: Fuge, Bänder, Griff, darunter die Trittleiter */
function doors(kit: Kit): Object3D[] {
  const metal: BufferGeometry[] = [], dark: BufferGeometry[] = [];
  for (const [a, b] of [LEFT[1]!, RIGHT[1]!]) {
    const hinge = a < GIRTH / 2 ? b + 0.045 : a - 0.045, latch = a < GIRTH / 2 ? a - 0.02 : b + 0.02;
    metal.push(kit.tube(lineOn(face, kitRect(a - 0.05, base + 0.035, b + 0.05, head + 0.03, 0.05), 0.006), 0.0075, { closed: true, radial: 6 }));
    for (const y of [1.68, 2.18]) { const { at, up } = on(face, hinge, y, 0.008); metal.push(kit.place(kit.bevelBox(0.05, 0.014, 0.03, { rim: 0 }), { at, up }), kit.place(kit.lathe([[0, -0.024], [0.008, -0.024], [0.008, 0.024], [0, 0.024]], { segments: 10 }), { at: on(face, hinge, y, 0.016).at })); }
    const grip = on(face, latch, 1.71, 0.0), out = on(face, latch, 1.71, 0.045).at, back = latch + (a < GIRTH / 2 ? 0.1 : -0.1);
    metal.push(kit.tube([grip.at, out, on(face, back, 1.705, 0.045).at], 0.0085, { radial: 8, bend: 0.012 }));
  }
  for (const s of [1, -1]) dark.push(...[1.42, 1.26].map((y, i) => kit.place(kit.bevelBox(0.3, 0.018, 0.09, { rim: 0 }), { at: [s * (0.9 + 0.075 * i), y, 0.2], rotate: [0, 90, 0] })), ...[0.06, 0.34].map((z) => kit.tube([[s * 0.84, 1.52, z], [s * 0.945, 1.44, z], [s * 1.0, 1.23, z]] as V3[], 0.009, { radial: 7, bend: 0.03 })));
  return [kit.mesh(kit.merge(...metal), "messing"), kit.mesh(cast(kit.merge(...dark), { wear: 1 }), "gusseisen")];
}

export function kabine(kit: Kit): Object3D[] {
  const frames = OPENINGS.flatMap((w) => [loop(kit, w, 0.006, 0.006, 0.0115), loop(kit, w, 0.0, -0.012, 0.007)]);
  const heads = OPENINGS.map((w) => rivetsOn(face, outline(w, 0.03).filter((_, i) => i % 3 === 0), 0.0045, 0.002));
  return [
    kit.mesh(kit.paintWear(walls(kit), { amount: 0.45, dirt: 0.5 }), "holz-dunkel"), kit.mesh(kit.paintWear(kit.merge(...mouldings(kit)), { amount: 0.8, dirt: 0.4 }), "holz"),
    kit.mesh(kit.merge(...frames, ...heads), "messing"), kit.mesh(bars(kit), "holz-dunkel"),
    // Altes Glas spiegelt das weiche Licht von vorn nicht (materials/recipes.ts). Blankes `glas` zöge damit einen violetten Schein über Vitas Haar.
    kit.mesh(kit.paint(kit.merge(...OPENINGS.map((w) => pane(kit, w))), { dirt: 0.05 }), "glas-alt", { castShadow: false }),
    ...roof(kit), ...doors(kit),
  ];
}
