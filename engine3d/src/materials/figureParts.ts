// Welches Grundmaterial eine Figur trägt und was es im Dunkeln braucht (library.ts baut die Oberfläche darauf).
import { FigureMaterial } from "./figureMaterial.ts";
import { FIGURE_COLORS, type MaterialName } from "./names.ts";
import type { HallLook } from "./recipes-halls.ts";
import { RoomMaterial } from "./roomMaterial.ts";
import type { F } from "./surface.ts";

const FIGURE = new Set<string>(FIGURE_COLORS);
/** Farbig wie bei Vita: eigene Antwort auf das Licht (figureMaterial.ts) */
export const isColored = (name: MaterialName): boolean => FIGURE.has(name);

/** Material einer Figur mit ihren Antworten im Dunkeln: neuer Stoff und die bisherige */
export function figureMaterial(name: MaterialName, params: { dark: object }, { weave, ao }: HallLook, own: F): RoomMaterial | FigureMaterial | undefined {
  const m = isColored(name) ? Object.assign(new FigureMaterial(), { darkNode: params.dark as F }) : name === "figur" || name === "figur-hell" ? new RoomMaterial() : undefined;
  return m && Object.assign(m, { nightAo: ao ?? own }, weave ? { weave } : {});
}
