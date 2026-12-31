// Zusätzliche Netze an einer Figur und Fassungen ihrer Materialien erkennt man am Namen. Wer über die Netze einer Figur geht, fragt hier.
import type { Material, Mesh } from "three/webgpu";
import { isMaterialName } from "../materials/names.ts";

/** Endungen der Netze, die figureSnow.ts und figureShade.ts anhängen: zum Vorwärmen, und der Ruß. Eine Fassung heißt am Material genauso. */
export const SNOW_TWIN = "-schnee", SHADE_TWIN = "-schatten", SHADE_SOOT = "-russ";
const EXTRA = [SNOW_TWIN, SHADE_TWIN, SHADE_SOOT];

/** Kein eigenes Netz der Figur */
export const isExtra = ({ name }: Mesh): boolean => EXTRA.some((end) => name.endsWith(end));
/** Name des Grundmaterials, auch wenn das Netz gerade Schnee oder Tusche trägt */
export function nameOf({ material }: Mesh): string {
  const { name } = material as Material, end = EXTRA.find((e) => name.endsWith(e));
  return end && !isMaterialName(name) ? name.slice(0, -end.length) : name;
}
