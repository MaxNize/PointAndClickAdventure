// Maße der Dampfmaschine mit Räderwerk, ohne three. Das große Rad ist zugleich Schwungrad: Der Kolben treibt es über
// Kreuzkopf und Pleuel, eine Gegenkurbel am selben Zapfen steuert den Schieber. Bauteile, world3d/maschinenraum/dampfmaschine.json
// und Tests rechnen mit denselben Zahlen. Ursprung: Raum (3,45 / 0,45), das Rad dreht von vorn gesehen im Uhrzeigersinn.
import { gearPair, type ToothSpec } from "../kit/involute.ts";
import type { V2 } from "../kit/solid.ts";

const RAD = Math.PI / 180;

export const BIG: ToothSpec & { width: number; bore: number } = { teeth: 32, module: 0.0369, shift: -0.064, width: 0.09, bore: 0.042, flank: 1 };
export const SMALL: ToothSpec & { width: number; bore: number } = { teeth: 16, module: 0.0369, shift: 0.064, width: 0.09, bore: 0.03, flank: 2 };
export const SHAFT: V2 = [0, 2.16];
export const PAIR = gearPair(BIG, SMALL, { angle: 61.7 });
export const SHAFT2: V2 = [SHAFT[0] + PAIR.at[0], SHAFT[1] + PAIR.at[1]];
/** Ebenen von hinten nach vorn: Ständer, Räder, Führung, Zylinder, Pleuel, Gegenkurbel, Schieberstange. */
export const Z = { back: -0.24, column: -0.095, gear: -0.02, guide: 0.042, cylinder: 0.085, valve: 0.11, rod: 0.13, crank: 0.16, link: 0.188 } as const;

/** Ein Gestänge: Zapfen auf einem Kreis um die Welle, Stange der Länge `length` hinab zu einem Punkt, der bei `x` gleitet. */
export type Link = { radius: number; angle: number; length: number; x: number };
export const CRANK: Link = { radius: 0.2, angle: 150, length: 0.66, x: 0 };
/** Eilt der Kurbel im Drehsinn um 90 Grad voraus: Der Schieber öffnet, wenn der Kolben umkehrt. */
export const ECCENTRIC: Link = { radius: 0.07, angle: 60, length: 0.8, x: -0.18 };

/** Zapfen nach `turns` Umdrehungen. */
export const pinAt = ({ radius, angle }: Link, turns: number): V2 => { const a = (angle - turns * 360) * RAD; return [SHAFT[0] + Math.cos(a) * radius, SHAFT[1] + Math.sin(a) * radius]; };
/** Höhe des Gleitpunkts und Neigung der Stange in Grad. */
export function slide(link: Link, turns: number): { y: number; tilt: number } {
  const [px, py] = pinAt(link, turns), s = (px - link.x) / link.length;
  return { y: py - link.length * Math.sqrt(1 - s * s), tilt: -Math.asin(s) / RAD };
}

/** Zylinder: Kolbenmitte liegt `rod` unter dem Kreuzkopf. Bei jeder Lage bleiben mindestens 8 mm zum Deckel. */
export const CYLINDER = { bore: 0.08, radius: 0.105, from: 0.6, to: 1.18, inner: [0.65, 1.13], piston: 0.06, rod: 0.61 } as const;
export const GUIDE = { from: 1.19, to: 1.8, half: 0.06 } as const;
export const CHEST = { x: [-0.265, -0.1], y: [0.72, 1.06], z: [-0.01, 0.18] } as const;
/** Dampfleitung vom Kessel: beginnt mit der zweiten Hälfte des Flansches bei Raum x = 2,4 (kessel/layout.ts, STEAM). */
export const STEAM = { from: -1.05, y: 0.96, z: 0.05, radius: 0.055, valve: -0.62 } as const;

const STEPS = 48, round = (v: number, d: number) => { const r = Math.round(v * 10 ** d) / 10 ** d; return r === 0 ? 0 : r; };
/** `cycle.keys` einer Größe, als Abweichung von der Ruhelage. 48 Punkte halten den Zapfen auf 0,5 mm genau. */
export const keys = (value: (turns: number) => number, digits: number): [number, number][] =>
  Array.from({ length: STEPS + 1 }, (_, i) => [round(i / STEPS, 5), i === STEPS ? 0 : round(value(i / STEPS) - value(0), digits)]);
/** Alle Bewegungen, die aus dem Gestänge folgen. `writeKeys.ts` schreibt sie nach dampfmaschine.json. */
export const CYCLES = {
  kolben: { node: "pivot:kolben", channel: "y", keys: keys((t) => slide(CRANK, t).y, 5) },
  pleuel: { node: "pivot:pleuel", channel: "rz", keys: keys((t) => slide(CRANK, t).tilt, 3) },
  schieber: { node: "pivot:schieber", channel: "y", keys: keys((t) => slide(ECCENTRIC, t).y, 5) },
  schieberstange: { node: "pivot:schieberstange", channel: "rz", keys: keys((t) => slide(ECCENTRIC, t).tilt, 3) },
} as const;
