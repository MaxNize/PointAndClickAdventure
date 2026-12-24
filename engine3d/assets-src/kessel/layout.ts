// Maße des Kessels, ohne three. Höhen nach dem SVG: y = (850 − sy) · 5,25 mm, der Scheitel der Kuppel liegt bei 2,47 m,
// die Pfeife endet bei 2,70 m. Vorn ist +Z, das Asset steht im Raum um 20 Grad gedreht (base.json).
import type { V2, V3 } from "../kit/solid.ts";

/** Trommel. Sie steht 12 cm hinter der Mitte, damit die offenen Türen nicht in den Laufweg ragen. */
export const DRUM = { radius: 0.8, z: -0.12, from: 0.1, to: 1.76, top: 2.47 } as const;
export const BANDS = [1.06, 1.76] as const;
/** Feuergeschirr: gerade Platte vor der Trommel mit Feuerloch und Aschenloch. */
export const FRONT = { z: 0.7, back: 0.48, half: 0.49, from: 0.025, spring: 0.84, top: 1.0 } as const;
export const MOUTH = { half: 0.42, sill: 0.275, spring: 0.74, top: 0.925 } as const;
export const BRICK = 0.05;
/** Schamott hinter der Platte, innen 0,90 m breit. Bis zur Platte sind es 0,98 m Tiefe, vorn endet er unter dem Mantel. */
export const FURNACE = { half: 0.45, floor: 0.26, spring: 0.98, top: 1.2, front: 0.49, back: -0.28 } as const;
export const GRATE = 0.32;
/** Mitte des Glutbetts, auf den Kohlen. */
export const FIRE: V3 = [0, 0.405, 0.2];
export const VALVE: V3 = [-0.56, 2.27, 0.1];
export const WHISTLE: V3 = [0, 2.42, 0.2];
export const BEACON: V3 = [0.6, 2.2, 0.15];
export const GAUGE = { at: [0, 1.41, 0.765] as V3, radius: 0.155 } as const;
export const GLASS = { angle: 41, y: 1.41 } as const;
export const FLUE = { radius: 0.1, x: 0.29, z: -0.24 } as const;
/** Abgang zum Zahnradwerk in Raumkoordinaten: Leitung entlang +x bei z = 0,5, Flanschfuge bei x = 2,4. */
export const STEAM = { y: 0.96, z: 0.5, joint: 2.4, radius: 0.055 } as const;

const TURN = (20 * Math.PI) / 180, ORIGIN = [1.5, 1.15] as const;
/** Raumpunkt in Koordinaten des Assets. */
export const local = (x: number, y: number, z: number): V3 => {
  const [dx, dz] = [x - ORIGIN[0], z - ORIGIN[1]];
  return [dx * Math.cos(TURN) - dz * Math.sin(TURN), y, dx * Math.sin(TURN) + dz * Math.cos(TURN)];
};
export const toRoom = ([x, y, z]: V3): V3 => [ORIGIN[0] + x * Math.cos(TURN) + z * Math.sin(TURN), y, ORIGIN[1] - x * Math.sin(TURN) + z * Math.cos(TURN)];

/** Kuppel als Bogen wie im SVG: Punkt [Radius, Höhe] beim Anteil t von der Schulter (0) zum Scheitel (1). */
export const dome = (t: number): V2 => [DRUM.radius * (1 - t * t), DRUM.to + (DRUM.top - DRUM.to) * (1 - (1 - t) ** 2)];
/** Höhe der Kuppel über dem Punkt x, z. */
export const domeAt = (x: number, z: number): number => dome(Math.sqrt(Math.max(0, 1 - Math.hypot(x, z - DRUM.z) / DRUM.radius)))[1];

/** Umriss mit flachem Bogen oben: unten links beginnend gegen den Uhrzeigersinn. */
export function arch(half: number, from: number, spring: number, top: number, n = 12): V2[] {
  const rise = top - spring, r = (half * half + rise * rise) / (2 * rise), a = Math.asin(half / r);
  return [[-half, from], [half, from], ...Array.from({ length: n + 1 }, (_, i): V2 => { const w = a - (2 * a * i) / n; return [Math.sin(w) * r, top - r + Math.cos(w) * r]; })];
}
