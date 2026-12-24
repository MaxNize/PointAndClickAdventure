// Maße des Saals aus `grundriss.json` in Metern: Fächer mit zwei Schrägwänden, Podest, Bühnenhaus. Raumfest, Ursprung wie im Grundriss.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/index.ts";

export const HEIGHT = 6.2, FRONT = 6.6, WIDTH = 9.6, SUNK = 0.08, THICK = 0.12;
/** Höhe des Podests, seine Kanten vor dem Portal und im Bühnenhaus. */
export const STAGE = { h: 0.95, front: 2.6, left: 1.9, right: 7.7, house: [2.455, 7.13] as const };
/** Portalwand: steht hinter den Portalpfeilern. Die Öffnung ist etwas größer als die des Portals (2,7 bis 6,9, Höhe 4,0). */
export const PORTAL = { z: 1.5, hole: [2.6, 7] as const, top: 4.08 };
export const STAIRS = { from: 2.6, to: 3.6, steps: 6, width: 0.75, at: [1.9, 6.95] as const };
export const DOOR = { at: 1.6103, half: 0.55, height: 2.35, /** Platz für den Rahmen aus `tuer-buehne`. */ frame: 0.7 };
export const LAMBRIS = 1.06;

/** Wand von innen gesehen: links unten `at` (x, z), `turn` dreht sie um y. Auf ihr ist x die Länge, y die Höhe, +z zeigt in den Raum. */
export type Wall = { at: readonly [number, number]; turn: number; length: number };
const SLANT = Math.hypot(1.5, 2.85), ANGLE = (Math.atan2(2.85, 1.5) * 180) / Math.PI;
export const WALLS = {
  portal: { at: [0, PORTAL.z], turn: 0, length: WIDTH },
  left: { at: [0, 4.5], turn: ANGLE, length: SLANT },
  right: { at: [8.1, 1.65], turn: -ANGLE, length: SLANT },
  leftSide: { at: [0, FRONT], turn: 90, length: 2.1 },
  rightSide: { at: [WIDTH, 4.5], turn: -90, length: 2.1 },
  front: { at: [WIDTH, FRONT], turn: 180, length: WIDTH },
} satisfies Record<string, Wall>;

export const onWall = (kit: Kit, wall: Wall, g: BufferGeometry): BufferGeometry => kit.place(g, { at: [wall.at[0], 0, wall.at[1]], rotate: [0, wall.turn, 0] });
/** Selbst bemalt: `kit.mesh` malt keine Kanten mehr darüber. */
export const own = (g: BufferGeometry): BufferGeometry => { g.userData.painted = true; return g; };
/** 1 am Ort, 0 ab Abstand r. */
export const near = (a: number, b: number, r: number): number => Math.max(0, 1 - Math.abs(a - b) / r);
/** x der linken Schrägwand auf Höhe z, die rechte liegt gespiegelt. */
export const leftWallAt = (z: number): number => Math.max(0, ((4.5 - z) / 2.85) * 1.5);
/** Mitte von Stuhl 1 bis 10. */
export const SEATS = { x: (i: number) => 2.55 + 0.5 * i, z: 4.7875, count: 10 };
