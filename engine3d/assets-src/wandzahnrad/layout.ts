// Maße des Wandzahnrads. Ursprung: Wandberührung unter der Radmitte, auf Bodenhöhe. Meter.
import { beltPath, type Pulley } from "./belt.ts";
import type { V2 } from "../kit/index.ts";

/** Radmitte (Grundriss: 470/306 cm). */
export const AXIS: V2 = [0, 3.06];
/** 18 Zähne wie im SVG, Außenradius 48 cm. */
export const GEAR = { teeth: 18, module: 0.0488, height: 0.84, width: 0.07, z: 0.192, bore: 0.322 };
/** Ebene des Riemens, zugleich Ebene der Scheibe am Spender (`assets-src/spender/layout.ts`, Test in wandzahnrad.test.ts). */
export const BELT = { z: 0.115, width: 0.05, thickness: 0.01 };
/** Der Spender hängt 1,07 m weiter links, seine Scheibe sitzt über dem Deckel. */
export const DRIVEN = { at: [-1.07, 1.93] as V2, r: 0.054 };
export const IDLER = { at: [-0.592, 2.445] as V2, r: 0.046 };
export const DRIVER = { at: AXIS, r: 0.18 };

/** Der Riemen läuft in seiner Mitte um, also eine halbe Dicke über jeder Scheibe. */
const wheel = (at: V2, r: number, side: 1 | -1): Pulley => ({ at, r: r + BELT.thickness / 2, side });
/** Laufrichtung von vorn: im Uhrzeigersinn. Die Spannrolle drückt von außen auf das lose Trum. */
export const PATH = beltPath([wheel(DRIVER.at, DRIVER.r, 1), wheel(IDLER.at, IDLER.r, -1), wheel(DRIVEN.at, DRIVEN.r, 1)]);
/** Drehzahl im Verhältnis zum Rad, negativ = gegenläufig. */
export const RATIO = {
  driven: (DRIVER.r + BELT.thickness / 2) / (DRIVEN.r + BELT.thickness / 2),
  idler: -(DRIVER.r + BELT.thickness / 2) / (IDLER.r + BELT.thickness / 2),
};
/** Was auf dem Riemen mitläuft: zwei Verbinder und ein Flicken, Ort als Anteil der Riemenlänge in Ruhe. */
export const MARKS = { "naht-1": 0.13, "naht-2": 0.71, flicken: 0.9 } as const;
export const RPM = 5;
