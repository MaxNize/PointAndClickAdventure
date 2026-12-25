// Stoffe der neuen dunklen Figur aus world3d/figurenlook/stoffe.json. Vor den Figuren aufrufen.
import { fabricLookSchema, setFabricLook } from "../materials/fabrics.ts";
import { NIGHT_ON, setNightLook } from "../materials/night.ts";
import type { NightLook } from "./nightLook.ts";
import { readFabricLook } from "./worldFiles.ts";

export { NIGHT_ON };
/** Stellt das Aussehen aller dunklen Figuren ein: Stufen und Stoffe. */
export function setLooks({ stages, wave }: NightLook): void { applyFabricLook(); setNightLook(stages, wave); }

export function applyFabricLook(): void {
  const look = fabricLookSchema.parse(readFabricLook());
  setFabricLook(look);
  // Zum Abstimmen im Browser: Werte ändern, ohne neu zu laden
  if (import.meta.env.DEV) Object.assign(globalThis, { __stoffe: { look, set: setFabricLook } });
}
