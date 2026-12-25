// Browser-Adapter: alle world3d-Dateien des gewählten Spiels samt Vorrat (stock.ts), von Vite beim Bauen eingesammelt. Neue
// Fragmente brauchen keine Codeänderung. `@world` zeigt auf den Ordner des Spiels (tools/lib/games.mjs).
import { withStock } from "./stock.ts";

/** Schlüssel von Vite, z. B. `/hauptspiel/world3d/zimmer/base.json` → `world3d/zimmer/base.json` */
function normalize(key: string): string {
  const at = key.indexOf(__WORLD_DIR__);
  return at >= 0 ? `world3d/${key.slice(at + __WORLD_DIR__.length)}` : key.slice(1);
}
const named = (modules: Record<string, unknown>) => Object.fromEntries(Object.entries(modules).map(([key, json]) => [normalize(key), json]));

export const readWorldFiles = (): Record<string, unknown> => withStock(
  named(import.meta.glob("/world3d/{figuren,figurenlook,effekte}/*.json", { eager: true, import: "default" })),
  named(import.meta.glob("@world/*/*.json", { eager: true, import: "default" })));

const inFolder = (folder: string) => Object.entries(readWorldFiles()).filter(([file]) => file.startsWith(`world3d/${folder}/`));

/** Aussehen der dunklen Figuren je Stufe */
export const readNightLook = (): unknown => readWorldFiles()["world3d/figurenlook/stufen.json"];

/** Stoffe der neuen dunklen Figur (materials/fabrics.ts) */
export const readFabricLook = (): unknown => readWorldFiles()["world3d/figurenlook/stoffe.json"];

/** Angaben je Figur aus world3d/figuren, Schlüssel ist die Figur. */
export const readFigureFiles = (): Record<string, unknown> =>
  Object.fromEntries(inFolder("figuren").map(([file, json]) => [file.slice(file.lastIndexOf("/") + 1, -5), json]));

/** Bildstimmungen und Stoffe für das ganze Spiel, Schlüssel wie bei `readWorldFiles` */
export const readEffectFiles = (): Record<string, unknown> => Object.fromEntries(inFolder("effekte"));
