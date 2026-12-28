// Wo der Boden am Fels ansteht. Mulde und Stein lesen dieselbe Linie: Die Erde ist dort aufgeworfen, der Fels darüber liegt im Schatten der Fuge.
import type { Kit } from "../kit/types.ts";

/** Oberkante der aufgeworfenen Erde am Stein (m) */
export const bank = (noise: Kit["noise"], x: number): number => -1.25 + 3.4 * (noise(x * 0.21, 3, 61) - 0.5) + 1.1 * (noise(x * 0.8, 5, 67) - 0.5);
