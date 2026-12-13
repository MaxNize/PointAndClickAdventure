// Hilfswert gegen Fußrutschen (FA-DEV-22): Schrittweite = Strecke, die die Figur während eines Durchlaufs ihrer
// Laufanimation zurücklegt. Der Kern bewegt mit `speed` × Tiefenskalierung (movement.ts `advance`), die Animation dauert
// `duration` Sekunden. Passt die Schrittweite nicht zum Schritt in der Grafik, rutschen die Füße. Ohne DOM.
import type { CharacterEntry } from "../../../../../../core/content/load.ts";
import { depthScale } from "../../../../../../core/scene/depth.ts";
import type { Room } from "../../../../../../core/schema/index.ts";

/** Name der Laufanimation (Pflicht-Animation laut Asset-Vertrag, Zustand `walk` aus dem Kern). */
export const WALK = "walk";

export type Step = {
  speed: number;
  /** Tiefenskalierung am Fußpunkt */
  scale: number;
  /** Dauer eines Durchlaufs der Laufanimation in Sekunden */
  duration: number;
  /** Raumeinheiten je Durchlauf auf der Bühne: speed × scale × duration */
  length: number;
  /** Dasselbe in Einheiten der Figur (Skalierung 1): speed × duration */
  unscaled: number;
};

/** Schrittweite der Figur bei Fußpunkt-y `y` in `room`. `undefined` ohne Laufanimation. */
export function stepOf(entry: CharacterEntry, depth: Room["depth"], y: number): Step | undefined {
  const walk = entry.animations?.[WALK];
  if (!walk) return undefined;
  const { speed } = entry.def;
  const scale = depthScale(y, depth);
  return { speed, scale, duration: walk.duration, length: speed * scale * walk.duration, unscaled: speed * walk.duration };
}
