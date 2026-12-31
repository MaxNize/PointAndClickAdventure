// Haltung und Teile des ersten Modells. Vorlage ist die Figur `cognitio-gutta-professor`.
import { readAdopted } from "../kit/import/delivery.ts";
import type { Still } from "../kit/import/freeze.ts";
import { readFigure, type Source } from "../kit/import/read.ts";
import type { Cast } from "./cast.ts";

/** Einzeln genannt, damit der Fingerabdruck diese Dateien kennt (tools/lib/sources.mjs) */
export const FILES = [
  new URL("../cognitio-gutta-professor/quelle/cognitio-gutta-professor.glb", import.meta.url), new URL("../cognitio-gutta-professor/quelle/figur.json", import.meta.url),
  new URL("../cognitio-gutta-professor/quelle/materialien.json", import.meta.url), new URL("../cognitio-gutta-professor/quelle/steckbrief.json", import.meta.url),
  new URL("../cognitio-gutta-professor/quelle/HERKUNFT.md", import.meta.url), new URL("../cognitio-gutta-professor/anpassung.json", import.meta.url),
];
export const template = (): Promise<Source> => readFigure(readAdopted("cognitio-gutta-professor", new URL("../cognitio-gutta-professor/", import.meta.url)).delivery.glb);

/** Mitten im Sprechen, die Hand an der Brille. Die Drehungen sind der Blick zur Seite, den die Figur an dieser Stelle hat. */
export const STILL: Still = { clip: "talk", at: 0.17, turn: { chest: [0.6, 0.9, 0], neck: [1.3, 1.8, 0], head: [2.4, 3.4, 0] } };
export const CASTS: readonly Cast[] = [
  ["gesicht", 9600, 75, 0.1], ["haar", 9000, 55, -0.2], ["haut", 7600, 75, 0.1], ["auge", 900, 80, 0.15], ["strich", 900, 60, -0.35], ["lidfalte", 288, 60, -0.3], ["braue", 288, 60, -0.3], ["mund", 1400, 75, -0.1],
  ["brillenrand", 996, 50, 0.2], ["hemd", 2600, 60, 0.15], ["krawatte", 600, 60, -0.15], ["weste", 2600, 60, -0.05], ["mantel", 7600, 60, 0], ["innen", 2800, 60, -0.3], ["hose", 3400, 65, -0.05],
  ["schuh", 2600, 50, -0.15], ["sohle", 700, 40, -0.4], ["messing", 1000, 50, 0.15], ["plakette", 200, 50, 0.1], ["zeichen", 636, 50, 0.2], ["holz", 108, 50, -0.1], ["papier", 308, 50, 0.1], ["schaft", 108, 50, 0.1],
];
