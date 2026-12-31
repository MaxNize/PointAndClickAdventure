// Haltung und Teile des zweiten Modells. Vorlage ist der Körper, den die Figur `assentior-atramentum` heute trägt (kit/import/placeholder.ts).
// Bekommt sie ein eigenes Modell, gehört hier dessen Lieferung hin.
import { readAdopted } from "../kit/import/delivery.ts";
import type { Still } from "../kit/import/freeze.ts";
import { PERSON_FILES } from "../kit/import/placeholder.ts";
import { readFigure, type Source } from "../kit/import/read.ts";
import type { V3 } from "../kit/solid.ts";
import type { Cast } from "../platz-abend-figur-1/cast.ts";

/** Der Fingerabdruck kennt sie über placeholder.ts */
export const FILES = PERSON_FILES;
export const template = (): Promise<Source> => readFigure(readAdopted("unbekannte-person", new URL("../unbekannte-person/", import.meta.url)).delivery.glb);

/** Ein Finger, der sich in drei Gliedern leicht schließt: Grad je Glied zur Handfläche */
const curl = (finger: string, first: number, then: number): Record<string, V3> => ({ [`${finger}_r_0`]: [0, -first, 0], [`${finger}_r_1`]: [0, -then, 0], [`${finger}_r_2`]: [0, -then, 0] });
/** Er steht ruhig wie die Figur, nur der rechte Arm ist nach vorn gestreckt, die Hand offen und halb geschlossen, als hielte sie etwas. */
export const STILL: Still = {
  clip: "idle", at: 0.36,
  turn: {
    chest: [0.5, 0, 0], neck: [1.2, -0.1, 0], head: [2.2, -0.3, 0],
    upperarm_r: [-52, 0, 0], forearm_r: [-10, 0, 0], hand_r: [12, 0, 0],
    ...curl("index", 8, 10), ...curl("middle", 12, 12), ...curl("ring", 16, 14), ...curl("pinky", 20, 14),
  },
};
export const CASTS: readonly Cast[] = [
  ["gesicht", 9600, 75, 0.1], ["haar", 7000, 55, -0.2], ["haut", 8400, 75, 0.1], ["material", 516, 60, 0.25], ["mantel", 9000, 60, 0], ["innen", 3000, 60, -0.3], ["hose", 3600, 65, -0.05], ["schuh", 2600, 50, -0.15], ["sohle", 700, 40, -0.4],
];
