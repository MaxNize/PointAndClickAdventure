// Stoffe der neuen dunklen Figur aus world3d/figurenlook/stoffe.json. Vor den Figuren aufrufen, nicht aus Modulen, die Tests ohne Browser laden.
import { fabricLookSchema, setFabricLook } from "../materials/fabrics.ts";
import { readFabricLook } from "./worldFiles.ts";

export function applyFabricLook(): void {
  const look = fabricLookSchema.parse(readFabricLook());
  setFabricLook(look);
  // Zum Abstimmen im Browser: Werte ändern, ohne neu zu laden
  if (import.meta.env.DEV) Object.assign(globalThis, { __stoffe: { look, set: setFabricLook } });
}
