// Licht am Morgen für Krater und Ring: Himmel aus `platz-abend-himmel/paint.ts`, die Sonne blass und kühl hinter dünnem Dunst. Sie steht, wo sie am
// Abend steht. Schatten und Abglanz sind grau statt Umbra: Kupfer war das Licht, nicht der Stein.
import { morningSky } from "../platz-abend-himmel/paint.ts";
import { lin, mix, near } from "../platz-abend-himmel/tones.ts";
import type { Daylight } from "./light.ts";

const HAZE = { sun: lin(0xbdc5cd), side: lin(0x788498) } as const;
export const DAWN: Daylight = {
  sky: morningSky, haze: (way) => mix(HAZE.side, HAZE.sun, near(way, 0.8)),
  sun: [1.5, 1.6, 1.78], shade: [0.3, 0.34, 0.42], neighbour: [0.016, 0.017, 0.021], bank: [0.1, 0.107, 0.12],
};
