// Baut aus dem Blechplan eine Wand: Bleche, Flicken, Laschen über den Stößen, Winkel und Gurt, dazu die Niete. Alles in der
// Ebene der Wand, Vorderseite +Z, der Kern liegt bei z = 0. Nichts ragt weiter als `DEPTH` in den Raum.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { colorOf, finish, type V2, type V3 } from "../kit/solid.ts";
import { WALL_PLATE } from "../../src/materials/names.ts";
import { rivet } from "./plates.ts";
import { BELT, type Wall } from "./plan.ts";
import { ground, rivetPlaces, shapeOf, sheet, THICK, type Above, type Paint, type Plate, type Rect } from "./sheet.ts";

/** Am weitesten ragen die freien Schenkel von Winkeln und Gurt vor. */
export const DEPTH = 0.068;
const FLAT = 0.0355, LEG = 0.075, STEEL = 0.009;

/** Bauteil ohne Blechrand: Die UV liegt fern jeder Kante, so malt das Material dort weder Fuge noch Nietrost. */
export function plain(g: BufferGeometry, paint: (p: V3, n: V3) => { wear: number; dirt: number; tone: number }): BufferGeometry {
  const { position: p, normal: n, uv } = g.attributes, color = colorOf(g).array;
  for (let i = 0; i < p!.count; i++) {
    uv!.setXY(i, 1.5, WALL_PLATE.id * WALL_PLATE.plain + 1.5);
    const { wear, dirt, tone } = paint([p!.getX(i), p!.getY(i), p!.getZ(i)], [n!.getX(i), n!.getY(i), n!.getZ(i)]);
    [wear, dirt, tone * 0.5 + 0.502].forEach((v, c) => { color[i * 4 + 1 + c] = Math.round(255 * Math.min(1, Math.max(0, v))); });
  }
  g.userData.painted = true;
  return g;
}

const LIP = 0.0025;
/** Leiste entlang +Y aus einem offenen Querschnitt [quer, Tiefe], von links nach rechts. Ohne Rücken und Stirnseiten, die sieht niemand. */
function strip(profile: V2[], from: number, to: number): BufferGeometry {
  const n = Math.max(1, Math.round((to - from) / 0.8)), k = profile.length, points: number[] = [], index: number[] = [];
  for (let j = 0; j <= n; j++) for (const [a, z] of profile) points.push(a, from + ((to - from) * j) / n, z);
  for (let j = 0; j < n; j++) for (let i = 0; i < k - 1; i++) { const at = j * k + i; index.push(at, at + 1, at + k + 1, at, at + k + 1, at + k); }
  return finish({ points, index });
}
/** Winkelprofil: ein Schenkel liegt auf dem Blech, der andere steht in den Raum. */
const angle = (leg: number, side: 1 | -1): V2[] => {
  const a = leg / 2, top = FLAT + STEEL, web = a - STEEL, right: V2[] = [[-a, 0.008], [-a, top - LIP], [-a + LIP, top], [web, top], [web, DEPTH - LIP], [web + LIP, DEPTH], [a - LIP, DEPTH], [a, DEPTH - LIP], [a, 0.008]];
  return side > 0 ? right : right.map(([x, z]): V2 => [-x, z]).reverse();
};
const strap = (z: number): V2[] => [[-0.06, 0.004], [-0.06, z - LIP], [-0.06 + LIP, z], [0.06 - LIP, z], [0.06, z - LIP], [0.06, 0.004]];

/** Ruß unter der Decke, Schmutz über dem Boden, Laufspuren. */
export function wallPaint(kit: Kit, wall: Pick<Wall, "runs">, soot: (x: number, y: number) => number, salt: number): (own: number) => Paint {
  return (own) => ({
    tone: (x, y) => own - 0.75 * soot(x, y) - 0.4 * Math.max(0, 1 - y / 0.45) * (0.5 + kit.noise(x * 1.1, y, salt)) + (kit.noise(x * 0.7, y * 0.5, salt + own * 9) - 0.5) * 0.16,
    rust: (x, y) => wall.runs.reduce((most, [at, top, width, length, strength]) => (y > top ? most : Math.max(most, strength * Math.exp(-(((x - at) / width) ** 2)) * Math.max(0, 1 - (top - y) / length))), 0.16 * Math.max(0, 1 - y / 0.35)),
  });
}

export type Side = { skin: BufferGeometry[]; rivets: BufferGeometry[] };
export type SideOptions = { seed: string; holes?: Rect[]; soot: (x: number, y: number) => number; step?: [number, number]; /** Runde Köpfe, sonst flache mit einem Drittel der Dreiecke */ fine?: (x: number, y: number) => boolean };

export function buildWall(kit: Kit, wall: Wall, { seed, holes = [], soot, step = [0.36, 0.42], fine = () => true }: SideOptions): Side {
  const random = kit.rng(`wand-${seed}`), salt = random() * 40, paint = wallPaint(kit, wall, soot, salt), skin: BufferGeometry[] = [], rivets: BufferGeometry[] = [];
  const hole = (x: number, y: number) => holes.some((h) => x > h[0] - 0.05 && x < h[1] + 0.05 && y > h[2] - 0.05 && y < h[3] + 0.05);
  const belt: Rect = [0, wall.width, BELT.y - 0.01, BELT.y + BELT.tall], covers = (r: Rect, x: number, y: number) => x > r[0] - 0.012 && x < r[1] + 0.012 && y > r[2] - 0.012 && y < r[3] + 0.012;
  const heads = [[0.0175, false], [0.0175, true], [0.0115, true]].map(([r, flat]) => rivet(r as number, flat as boolean));
  /** Jeder Niet hat seinen eigenen Zustand: meist dunkel mit hellem Scheitel, mancher verrostet. */
  const head = (x: number, y: number, z: number, tone: number, small = false) => {
    const worn = random(), p = paint(tone);
    rivets.push(plain(kit.place(heads[small ? 2 : fine(x, y) ? 0 : 1]!, { at: [x, y, z] }), (_, n) => ({ wear: n[2] > 0.8 ? 0.35 + worn * 0.4 : 0.1, dirt: worn < 0.3 ? 0.75 : 0.25, tone: p.tone(x, y) + 0.06 })));
  };
  const bar = (g: BufferGeometry, tone: number, rust = 0.3) => { const p = paint(tone); skin.push(plain(g, ([x, y], n) => ({ wear: Math.max(...n.map(Math.abs)) < 0.97 ? 0.5 + 0.5 * kit.noise(x * 3, y * 3, salt) : 0.12, dirt: Math.max(p.rust(x, y), rust * kit.noise(x * 2, y * 0.9, salt)), tone: p.tone(x, y) }))); };

  const straps = wall.straps.map(([x, y0, y1]): Rect => [x - 0.06, x + 0.06, y0, y1]), angles = wall.angles.map(([x, y0, y1]): Rect => [x - LEG / 2, x + LEG / 2, y0, y1]);
  const patches = wall.patches.map(({ at, turn = 0 }): Above => ({ at, slack: (Math.abs(Math.sin((turn * Math.PI) / 180)) * Math.max(at[1] - at[0], at[3] - at[2])) / 2 }));
  /** Kanten unter Lasche, Winkel oder Gurt tragen ihre Niete dort, nicht im Blech. */
  const free = ({ at: [x0, x1, y0, y1], rows = "lrtb" }: Plate) => [...rows].filter((key) => key === "l" || key === "r"
    ? ![...straps, ...angles].some((r) => (key === "l" ? x0 : x1) > r[0] && (key === "l" ? x0 : x1) < r[1] && Math.min(y1, r[3]) - Math.max(y0, r[2]) > (y1 - y0) / 2)
    : !((key === "b" ? y0 : y1) > belt[2] && (key === "b" ? y0 : y1) < belt[3])).join("");
  let number = 1 + Math.floor(random() * 5);
  for (const [i, given] of wall.plates.entries()) {
    const plate = { ...given, rows: free(given) }, own = plate.tone ?? (random() - 0.5) * 0.3, shape = shapeOf(plate, random), above = [...wall.plates.filter((o) => (o.layer ?? 0) > (plate.layer ?? 0)).map((o) => o.at), ...straps, ...angles, belt];
    skin.push(sheet(kit, plate, shape, { number: number + i, step, holes, above: [...above.map((at) => ({ at })), ...patches], columns: wall.runs.filter(([, top, , length]) => top > plate.at[2] && top - length < plate.at[3]).flatMap(([x, , width]) => [x - width, x, x + width]), paint: paint(own) }));
    for (const [x, y] of rivetPlaces(plate)) if (!hole(x, y) && y > 0.14 && !above.some((r) => covers(r, x, y))) head(x, y, shape.z(x, y), own);
  }
  number += wall.plates.length;
  for (const [i, patch] of wall.patches.entries()) {
    const [x0, x1, y0, y1] = patch.at, xm = (x0 + x1) / 2, ym = (y0 + y1) / 2, flat: Plate = { ...patch, at: [x0 - xm, x1 - xm, y0 - ym, y1 - ym] }, shape = shapeOf(flat, random), a = ((patch.turn ?? 0) * Math.PI) / 180, own = patch.tone ?? 0.6;
    const moved = { tone: (x: number, y: number) => paint(own).tone(x + xm, y + ym), rust: (x: number, y: number) => paint(own).rust(x + xm, y + ym) };
    skin.push(kit.place(sheet(kit, flat, shape, { number: number + i, step: [0.2, 0.2], paint: moved }), { at: [xm, ym, 0], rotate: [0, 0, patch.turn ?? 0] }));
    for (const [x, y] of rivetPlaces(flat)) head(xm + x * Math.cos(a) - y * Math.sin(a), ym + x * Math.sin(a) + y * Math.cos(a), shape.z(x, y), own, true);
  }

  for (const [x, y0, y1, layer = 0] of wall.straps) {
    const z = ground(layer) + 0.0125;
    bar(kit.place(strip(strap(z), y0, y1), { at: [x, 0, 0] }), -0.12);
    for (let y = y0 + 0.06; y < y1 - 0.02; y += WALL_PLATE.pitch) for (const s of [-1, 1]) head(x + s * 0.034, y, z, -0.1);
  }
  for (const [x, y0, y1, side] of wall.angles) {
    bar(kit.place(strip(angle(LEG, side), y0, y1), { at: [x, 0, 0] }), -0.2, 0.45);
    for (let y = y0 + 0.2; y < y1 - 0.03; y += WALL_PLATE.pitch * 1.5) head(x - side * 0.008, y, FLAT + STEEL, -0.15);
  }
  for (const [x0, x1] of wall.belts) {
    bar(kit.place(strip(angle(BELT.tall, 1), x0, x1), { at: [0, BELT.y + BELT.tall / 2, 0], rotate: [0, 0, -90] }), -0.16, 0.4);
    for (let x = x0 + 0.1; x < x1 - 0.05; x += WALL_PLATE.pitch) head(x, BELT.y + BELT.tall * 0.58, FLAT + STEEL, -0.1);
  }
  return { skin, rivets };
}

/** Vorderwand und Decke: einfache Lagen versetzter Bleche. Man sieht sie nur im Anschnitt oder während der Türfahrt. */
export function buildCourses(kit: Kit, { width, courses, seed, tone, soot, fold = THICK, pitch, rust }: { width: number; courses: [number, number][]; seed: string; tone: number; soot: (x: number, y: number) => number; fold?: number; pitch: number; rust: number }): Side {
  const random = kit.rng(`lagen-${seed}`), paint = wallPaint(kit, { runs: [] }, soot, random() * 40), skin: BufferGeometry[] = [], rivets: BufferGeometry[] = [], flat = rivet(0.017, true);
  let number = 20 + Math.floor(random() * 5);
  courses.forEach(([y0, y1], row) => {
    const cuts = [0];
    for (let x = 1.1 + ((row * 0.61 + random() * 0.3) % 1.1); x < width - 0.9; x += 1.7 + random() * 0.9) cuts.push(x);
    cuts.push(width);
    cuts.slice(1).forEach((x1, i) => {
      const plate: Plate = { at: [cuts[i]! + 0.0015, x1 - 0.0015, y0, y1], layer: row % 2, rows: "" }, shape = shapeOf(plate, random), own = tone + (random() - 0.5) * 0.2, p = paint(own);
      skin.push(sheet(kit, plate, shape, { number: number++, step: [0.45, 0.45], paint: { tone: p.tone, rust: () => rust }, fold }));
      for (const [x, y] of rivetPlaces({ ...plate, rows: "lrtb", pitch })) rivets.push(plain(kit.place(flat, { at: [x, y, shape.z(x, y)] }), () => ({ wear: 0.25, dirt: 0.2, tone: own })));
    });
  });
  return { skin, rivets };
}
