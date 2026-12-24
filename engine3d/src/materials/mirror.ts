// Was sich im Bildraum spiegelt (render/mirror.ts) und wie glatt es ist, je Material. Der Glanz folgt der Rauheit des
// Rezepts, damit Schmutz, Patina und abgeriebene Stellen von selbst matt bleiben. Alles andere spiegelt nur die ruhende
// Aufnahme des Raums.
import { float, smoothstep } from "three/tsl";
import { mirrorCode } from "../render/mirror.ts";
import type { MaterialName } from "./names.ts";
import { type F } from "./surface.ts";

type Input = { rough: F; metal: F; /** `mirror` des Rezepts: Öl. Fehlt mit `muster=aus`. */ oil?: F | undefined; wear: F };
/** Glanz 0 bis 1 */
const GLOSS: Partial<Record<MaterialName, (from: Input) => F>> = {
  // Öl fast wie ein Spiegel, das Holz nur ein weicher Schein, auf der abgetretenen Bahn etwas mehr
  dielen: ({ oil, wear }) => (smoothstep(0.08, 0.6, wear) as F).mul(0.12).add(0.28).max((oil ?? float(0)).mul(0.92)) as F,
  fliese: ({ rough }) => rough.oneMinus().mul(1.3) as F,
  messing: ({ rough }) => rough.oneMinus() as F,
  gold: ({ rough }) => rough.oneMinus() as F,
  kupfer: ({ rough }) => rough.oneMinus() as F,
};
export const MIRRORS = Object.keys(GLOSS) as MaterialName[];

/** Wert für A der Normale oder `undefined`, wenn das Material im Bildraum nicht spiegelt. */
export const mirrorMask = (name: MaterialName, from: Input): F | undefined => { const gloss = GLOSS[name]?.(from); return gloss && mirrorCode(gloss, from.metal); };
