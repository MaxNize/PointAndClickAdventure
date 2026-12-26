// Maße und Getriebe des Planetenwerks. Alles dreht um eine gemeinsame Achse, sie ist die lokale Z-Achse des Werks: +Z zeigt nach oben
// zum Fenster, −Z herab zur Klasse. Sechs Ringe liegen in dünnen Schichten übereinander, jeder hängt mit seinem Rad an einer eigenen
// Hülse. Eine Welle daneben trägt sechs Räder in umgekehrter Größe und dreht jeden Ring in seinem Tempo.
import { gearPair, tooth, type ToothSpec } from "../kit/involute.ts";

/** Neigung der Ringe zur Klasse hin und seitlich, in Grad */
export const TILT = { front: 28, side: 9 } as const;
/** Höhe des Balkens über dem Ursprung, Lage des Gelenks, Abstand vom Gelenk zur Mitte der Ringe */
export const HANG = { beam: 1.355, z: -0.2, joint: 0.5, arm: 0.58 } as const;
/** Zwischen diesen Platinen läuft das Räderwerk, außen halten es drei Pfeiler */
export const PLATE = { low: 0.122, high: 0.345, r: 0.42, pillars: [60, 180, 300] } as const;
/** Fester Teilkreis außen und die vier Bögen, die ihn tragen */
export const SCALE = { r: 1.462, half: 0.052, ribs: [-10, 80, 170, 260] } as const;
export const SUN = { r: 0.252, z: -0.37 } as const;

export type Ring = {
  name: string;
  /** Halbmesser des Rings, Höhe seiner Schicht */
  r: number; z: number;
  /** Lage der Kugel in Ruhe, in Grad, ihr Halbmesser, und ob sie über (1) oder unter (−1) den Ringen sitzt */
  at: number; ball: number; side: 1 | -1;
  /** Zähne am Ring und an der Welle, Höhe des Rads */
  teeth: number; drive: number; gear: number;
};
const SUM = 64;
const ring = (name: string, r: number, layer: number, at: number, ball: number, side: 1 | -1, teeth: number): Ring =>
  ({ name, r, z: (layer - 2.5) * 0.022, at, ball, side, teeth, drive: SUM - teeth, gear: 0.305 - layer * 0.03 });
/**
 * Von der untersten Schicht zur obersten. Was unten hängt, sitzt an den unteren Ringen, was oben steht, an den oberen: So läuft keine
 * Kugel gegen eine Speiche. `frei` ist die leere Halterung.
 */
export const RINGS: readonly Ring[] = [
  ring("eisen", 0.42, 0, 205, 0.126, -1, 32),
  ring("frei", 0.77, 1, 40, 0.12, -1, 42),
  ring("silber", 1.09, 2, -14, 0.154, -1, 49),
  ring("blei", 1.268, 3, 186, 0.168, 1, 52),
  ring("zinn", 0.92, 4, 228, 0.142, 1, 46),
  ring("kupfer", 0.6, 5, -62, 0.14, 1, 37),
];
/** So weit steht der Reif einer Halterung über die Kugel hinaus */
export const HOOP = 0.018;
/** Höhe der Kugelmitte über den Ringen */
export const lift = ({ ball, side }: Ring): number => side * (ball + 0.066);

export const spec = (teeth: number): ToothSpec => ({ teeth, module: 0.009, pressure: 25, height: 0.85, flank: 1 });
/** Lage der Welle und Übersetzung jedes Rings. Alle Paare haben zusammen gleich viele Zähne, also denselben Achsabstand. */
export const meshOf = ({ teeth, drive }: Ring) => gearPair(spec(drive), spec(teeth), { angle: 180 });
export const SHAFT = meshOf(RINGS[0]!).distance;
export const reach = (teeth: number): number => tooth(spec(teeth)).tip;

/** Windfang: Er bremst das Werk und läuft als Einziger flink. */
export const FAN = { wheel: { teeth: 60, module: 0.004, pressure: 25, height: 0.85, flank: 1 }, pinion: { teeth: 12, module: 0.004, pressure: 25, height: 0.85, flank: 2 }, angle: 90, z: 0.376, r: 0.13 } as const;
export const fanPair = () => gearPair(FAN.wheel, FAN.pinion, { angle: FAN.angle });
