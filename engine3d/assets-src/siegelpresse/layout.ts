// Maße und Getriebe der Siegelpresse, ohne three. Quelle ist das SVG: x = (sx − 1370) · 6 mm, y = (760 − sy) · 6 mm.
// Bauteile, Zustände (world3d/werkstatt/presse.json) und Tests rechnen mit denselben Zahlen.
import { gearPair, type BevelSpec, type ToothSpec } from "../kit/involute.ts";
import type { V2 } from "../kit/solid.ts";

/** Gestell: Fuß, Amboss, Säulen, Querhaupt (Höhen und halbe Breiten in m). */
export const FOOT = { top: 0.396, plinth: 0.096, half: [0.64, 0.588], depth: [0.4, 0.35] } as const;
export const ANVIL = { top: 0.6, half: [0.36, 0.33], depth: [0.246, 0.232] } as const;
export const COLUMN = { x: 0.486, half: 0.078, depth: 0.1, from: 0.396, to: 2.1, slot: { half: 0.038, floor: 0.464 } } as const;
export const HEAD = { from: 2.1, to: 2.388, half: [0.648, 0.612], depth: 0.17 } as const;
/** Anschluss der Dampfleitung (rohre-werkstatt): Mitte des Flansches, Leitung von hier senkrecht nach oben. */
export const STEAM = { at: [0, 2.408, -0.125], radius: 0.085 } as const;
export const WHEEL = { at: [0, 2.238, 0.238], radius: 0.1 } as const;

/** Stempel: hängt mit einer Kugel am Ende der Spindel und kippt um sie. Aufschlag nach `stroke`. */
export const STROKE = 0.36;
export const STRIKE = 0.72;
export const RAM = { ball: 1.56, half: 0.312, depth: 0.115, shoe: 0.44, tilt: 6 } as const;
export const DIE = { radius: 0.204, bottom: STRIKE + STROKE, top: 1.212 } as const;
/** Wachs im beheizten Becken: Der Schlag drückt es um `press` ein, das Relief steigt aus ihm um `lift`. */
export const WAX = { radius: 0.108, top: STRIKE + 0.004, press: 0.004, lift: 0.012, relief: 0.007 } as const;

/** Steilgewinde: sechs Gänge, 24 cm Weg je Umdrehung, also 1,5 Umdrehungen je Hub (Steigungswinkel rund 45 Grad). */
export const THREAD = { radius: 0.042, depth: 0.0085, lead: 0.24, starts: 6 } as const;
export const SPINDLE_TURN = -(STROKE / THREAD.lead) * 360;

/** Stirnräder in der Gehäuseebene. Das Lagerrad ist das Zahnrad, das Lio einsetzt. */
export const GEAR_Z = 0.165;
export const LOOSE: ToothSpec & { width: number; bore: number } = { teeth: 12, module: 0.0205, pressure: 25, height: 0.85, width: 0.045, bore: 0.0325, flank: 3 };
export const PINION: ToothSpec & { width: number; bore: number } = { teeth: 10, module: 0.0205, pressure: 25, height: 0.85, width: 0.05, bore: 0.022, flank: 2 };
export const BEARING: V2 = [0.492, 1.644];
const plus = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
/** Antriebsritzel des Dampfmotors unter dem Lager, Abtriebsritzel links darüber auf Höhe der Welle. */
const drive = gearPair(LOOSE, PINION, { angle: -90 }), output = gearPair(LOOSE, PINION, { angle: 130.9 });
export const DRIVE = { at: plus(BEARING, drive.at), turn: drive.turn, ratio: drive.ratio };
export const OUTPUT = { at: plus(BEARING, output.at), turn: output.turn, ratio: output.ratio };
/** Kegelräder: Welle auf Spindel, 1 : 1. Das Kegelrad auf der Spindel nimmt sie über eine Passfeder mit. */
export const BEVEL: BevelSpec & { bore: number; face: number } = { teeth: 14, mate: 14, module: 0.01, bore: 0.0425, face: 0.02, flank: 2 };
export const SHAFT_Y = OUTPUT.at[1];

/** Ein Hub: Anteil der Umdrehung → Anteil des Hubs. Werte aus `presse-laeuft` in room.json, Aufschlag bei 0,28. */
export const BEAT = { rpm: 37.5, strike: 0.28, lift: 0.375, home: 0.8125 } as const;
/** Drehung aller Teile je Hub in Grad um ihre lokale Z-Achse, vom Stempel rückwärts durch das Getriebe. */
export const TURNS = (() => {
  const spindle = SPINDLE_TURN, shaft = spindle * (-BEVEL.teeth / BEVEL.mate), out = shaft, loose = out / OUTPUT.ratio;
  return { spindel: spindle, kegelrad: spindle, welle: shaft, abtrieb: out, lagerrad: loose, antrieb: loose * DRIVE.ratio };
})();
