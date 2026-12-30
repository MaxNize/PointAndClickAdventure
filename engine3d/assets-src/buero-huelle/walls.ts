// Wände des Büros: glatter Kalkputz über dem Getäfel, das Gangstück hinter der Tür und eine zweite, lichtdichte Haut rundum.
import type { BufferGeometry } from "three";
import { KALK, limewash } from "../kit/kalk.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { sheet } from "../werkstatt-huelle/masonry.ts";
import { plate } from "../werkstatt-huelle/timber.ts";
import { plaster, rim, uneven } from "../zimmer-huelle/plaster.ts";
import { box, DOOR, HALL, LAP, ROOM, SUNK, WINDOW } from "./measures.ts";

const { w: W, h: H, d: D } = ROOM;
export type Side = "back" | "left" | "right" | "front";
export const SIDES: readonly Side[] = ["back", "left", "right", "front"];
/** Von der Ansicht einer Wand (x nach rechts, Blick von innen) in den Raum */
export const STAND: Record<Side, { at: V3; rotate: V3 }> = {
  back: { at: [0, 0, 0], rotate: [0, 0, 0] }, right: { at: [W, 0, 0], rotate: [0, -90, 0] },
  left: { at: [0, 0, D], rotate: [0, 90, 0] }, front: { at: [W, 0, D], rotate: [0, 180, 0] },
};
export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
export const wall = (g: BufferGeometry): BufferGeometry => { g.userData.uv = "wall"; return own(g); };
export const lengthOf = (side: Side): number => (side === "back" || side === "front" ? W : D);
/** Tür und Fenster in der Ansicht ihrer Wand */
export const DOOR_AT = D - DOOR.z, door = (grow = 0): V2[] => box(DOOR_AT - DOOR.half - grow, DOOR_AT + DOOR.half + grow, -SUNK * 0.9, DOOR.height + grow);
export const window = (grow = 0): V2[] => box(WINDOW.z - WINDOW.half - grow, WINDOW.z + WINDOW.half + grow, WINDOW.low - grow, WINDOW.top + grow);
export const holesOf = (side: Side): V2[][] => (side === "left" ? [door()] : side === "right" ? [window()] : []);

/** Jedes Jahr frisch gekalkt, deshalb fast ohne Flecken. Nur hinter dem Pult ist die Wand auf Kopfhöhe stumpf, und unter der Decke liegt Ruß. */
function face(kit: Kit, side: Side): BufferGeometry[] {
  const length = lengthOf(side), seed = SIDES.indexOf(side) * 5.3 + 2, { noise } = kit;
  const made = plaster(kit, box(-LAP, length + LAP, -SUNK, H + 0.04), holesOf(side), [], side === "front" ? 0.5 : 0.22), g = uneven(kit, made.face, [length, H], seed);
  limewash(kit, g, { size: [length, H], seed, damp: 0, fresh: () => 0.45 });
  kit.paint(g, { tone: -0.55, dirt: 0.35, where: ([x, y]) => Math.max(0, (y - H + 0.75) / 0.9) * (0.55 + 0.6 * noise(x * 1.5 + seed, y, 3)) });
  if (side === "back") kit.paint(g, { tone: -0.35, wear: 0.4, where: ([x, y]) => Math.max(0, 1 - Math.hypot((x - 3) / 0.6, (y - 1.5) / 0.35)) * (0.5 + 0.5 * noise(x * 5, y * 5, 1)) });
  return [wall(g), ...made.edges.map(wall)];
}
/** Laibungen von Fenster und Tür. Am Fenster ist sie innen heller gekalkt, unten liegt die Fensterbank. */
const reveals = (kit: Kit): BufferGeometry[] => [
  kit.place(wall(kit.paint(kit.uv(kit.refine(rim(window(), [0.002, -WINDOW.frame, -WINDOW.deep]), 0.16), "wall"), { tone: KALK.wall - 0.2 })), STAND.right),
  kit.place(wall(kit.paint(kit.uv(kit.refine(rim(door(), [0.002, -DOOR.deep]), 0.25), "wall"), { tone: -0.6, dirt: 0.4 })), STAND.left),
].map(wall);
export const plastered = (kit: Kit): BufferGeometry[] => [...SIDES.flatMap((side) => face(kit, side).map((g) => wall(kit.place(g, STAND[side])))), ...reveals(kit)];

/** Gang hinter der Tür: Wände, Decke, Boden, alle Flächen nach innen. `x` zählt von der Rückseite der Wand nach links. */
export function hall(kit: Kit): { walls: BufferGeometry[]; floor: BufferGeometry[] } {
  const { from, to, deep, h } = HALL, long = to - from, mid = (from + to) / 2, near = -DOOR.deep, far = near - deep, dim = (g: BufferGeometry) => wall(kit.paint(kit.uv(kit.refine(g, 0.45), "wall"), { tone: -0.35, dirt: 0.35 }));
  const back = kit.place(sheet(kit, box(from, to, -SUNK, h + 0.02), [box(DOOR.z - DOOR.half, DOOR.z + DOOR.half, -SUNK * 0.9, DOOR.height)], 0.5), { at: [near, 0, 0], rotate: [0, -90, 0] });
  return {
    walls: [
      kit.place(plate(kit, long, h + SUNK), { at: [far, (h - SUNK) / 2, mid], rotate: [0, 90, 0] }), back,
      kit.place(plate(kit, deep, h + SUNK), { at: [near - deep / 2, (h - SUNK) / 2, from] }), kit.place(plate(kit, deep, h + SUNK), { at: [near - deep / 2, (h - SUNK) / 2, to], rotate: [0, 180, 0] }),
      kit.place(plate(kit, deep, long), { at: [near - deep / 2, h, mid], rotate: [90, 0, 0] }),
    ].map(dim),
    // Steinplatten quer zum Gang, bündig mit den Dielen: Eine Schwelle verdeckte den Spalt unter der Tür
    floor: Array.from({ length: Math.ceil(long / 0.46) }, (_, i) => own(kit.paint(kit.place(kit.refine(kit.bevelBox(deep + 0.08, 0.04, 0.454, { bevel: 0, rim: 0 }), 0.4), { at: [near - deep / 2 + 0.04, -0.0205, from + (i + 0.5) * 0.46] }), { tone: -0.5 + kit.noise(i * 3.1, 2, 4) * 0.5, dirt: 0.4 }))),
  };
}

/** Zweite Haut hinter Wänden, Decke und Boden, dicht für Sonne und Ganglicht. Hinter der Fensterwand liegt sie doppelt: Eine allein ließe schräges Licht neben der Laibung durch. */
export function skin(kit: Kit): BufferGeometry[] {
  const holed = (side: Side, holes: V2[][], z: number) => kit.place(kit.place(sheet(kit, box(-1, lengthOf(side) + 1, -0.2, H + 0.4), holes, 6), { at: [0, 0, z] }), STAND[side]);
  const flat = (w: number, h: number, at: V3, rotate: V3 = [0, 0, 0]) => kit.place(plate(kit, w, h), { at, rotate });
  return [
    holed("right", [window(0.006)], -0.03), holed("right", [window(0.03)], -WINDOW.deep + 0.02), holed("left", [door(0.006)], -0.03), holed("left", [door(0.02)], -DOOR.deep + 0.03),
    holed("back", [], -0.06), holed("back", [], -0.12), holed("front", [], -0.05),
    flat(W + 0.9, D + 0.9, [W / 2, -0.12, D / 2], [-90, 0, 0]), flat(W + 0.9, D + 0.9, [W / 2, H + 0.1, D / 2], [90, 0, 0]), flat(W + 0.9, D + 0.9, [W / 2, H + 0.14, D / 2], [90, 0, 0]),
    flat(HALL.to - HALL.from + 0.4, HALL.h + 0.5, [-DOOR.deep - HALL.deep - 0.05, HALL.h / 2, (HALL.from + HALL.to) / 2], [0, 90, 0]), flat(HALL.deep + 0.2, HALL.to - HALL.from + 0.4, [-DOOR.deep - HALL.deep / 2, HALL.h + 0.05, (HALL.from + HALL.to) / 2], [90, 0, 0]),
    flat(HALL.deep + 0.2, HALL.h + 0.5, [-DOOR.deep - HALL.deep / 2, HALL.h / 2, HALL.from - 0.04]), flat(HALL.deep + 0.2, HALL.h + 0.5, [-DOOR.deep - HALL.deep / 2, HALL.h / 2, HALL.to + 0.04], [0, 180, 0]),
    // Zwischen Vorderwand und Ende des Gangs. Schatten wirft nur, was der Sonne den Rücken zeigt, die Haut der linken Wand tut das nicht.
    flat(HALL.to - D + 0.2, HALL.h + 0.5, [-DOOR.deep + 0.02, HALL.h / 2, (HALL.to + D) / 2 + 0.02], [0, -90, 0]),
  ].map((g) => own(kit.paint(g, { tone: -1, dirt: 1 })));
}
