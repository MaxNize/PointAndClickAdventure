// Maße des Regals im Labor. Sie gelten auch für die Gläser darin, den Zettel davor und die Prüfungen.
import type { Rack } from "../kit/rack.ts";

/** Oberkanten der Böden, auf dem untersten stehen die Gläser */
export const LEVELS = [0.255, 0.69, 1.06, 1.42, 1.7] as const;
export const SHELF: Rack = { w: 1.6, h: 2.1, d: 0.4, seed: "kellerregal", levels: LEVELS, sag: [0.004, 0.01, 0.012, 0.007, 0.004], tone: -0.25 };
/** Ort im Raum: Regal, Gläser und Zettel haben eigene Ursprünge (x, z) */
export const AT = { regal: [2.1, 0.3], glaeser: [2.1, 0.425], zettel: [2.5, 0.3] } as const;
/** Lücke in der Bücherreihe: Boden, von x bis x */
export const GAP = { level: 2, from: -0.13, to: 0.27 } as const;
