// Welche Fassung einer Figur aus dem Netz kommt: die normale oder, in Stufe `ultra`, `<id>-fein.glb` (docs/vertrag/figur.md).
// Nur hier steht die Endung im Spiel. Lager, Räume und Akteure kennen weiter nur `<id>`.
import { normalOf } from "../../assets-src/kit/figur/limits.ts";
import type { LoadedAsset } from "../world/assets.ts";
import type { GraphicsSettings } from "./graphics.ts";

type Load = (url: string) => Promise<LoadedAsset>;
export type Models = GraphicsSettings["models"];

/** Adresse der normalen Fassung → Adresse der feinen, für jede Figur, die beide hat. `built`: Namen aller gebauten GLB */
const finesOf = (built: readonly string[]) => new Map(built.flatMap((id) => { const normal = normalOf(id); return normal && built.includes(normal) ? [[`/${normal}.glb`, `/${id}.glb`] as const] : []; }));

/** Gibt es überhaupt eine feine Figur? Sonst hätte die Wahl im Grafikmenü keine Wirkung. */
export const hasFineModels = (built: readonly string[]) => finesOf(built).size > 0;

/**
 * Lädt über `load`, in Stufe `ultra` die feine Fassung anstelle der normalen, nie beide. Lädt sie nicht, gilt für den Rest der
 * Sitzung die normale: Eine Meldung genügt, und das nächste Betreten wartet nicht noch einmal auf die kaputte Datei.
 */
export function chooseModels(models: Models, built: readonly string[], load: Load): Load {
  const fines: Map<string, string> = models === "ultra" ? finesOf(built) : new Map();
  return async (url) => {
    const fine = fines.get(url);
    if (!fine) return load(url);
    try { return await load(fine); } catch (e) {
      if (fines.delete(url)) console.error(`asset.load-failed: ${fine.slice(1)} lädt nicht, dafür steht die normale Fassung: ${String(e)}`);
      return load(url);
    }
  };
}
