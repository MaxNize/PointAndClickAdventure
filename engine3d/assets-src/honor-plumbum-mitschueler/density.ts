// Honors Dreiecke: Verteilung je Teil. Die Grenze folgt aus seiner Rolle. Das Kürzen selbst: kit/figur/density.ts.
import type { Plan } from "../kit/figur/density.ts";

/** Dreiecke je Teil */
const SHARE: Readonly<Record<string, number>> = { gesicht: 4400 };

export const PLAN: Plan = {
  figure: "Honor", role: "neben", share: { normal: SHARE, fein: {} },
  poses: [{ clip: "idle", at: 0.3 }, { clip: "walk", at: 0.1 }, { clip: "walk", at: 0.6 }, { clip: "winken", at: 0.5 }, { clip: "punkte-zaehlen", at: 0.5 }, { clip: "reach", at: 0.5 }],
};
