// Browser-Adapter: alle world3d-Dateien des gewählten Spiels samt Vorrat (stock.ts), von Vite beim Bauen eingesammelt. Neue
// Fragmente brauchen keine Codeänderung. `@world` zeigt auf den Ordner des Spiels (tools/lib/games.mjs).
import type { ContentFiles } from "@engine/core/content/load.ts";
import { extraIssues } from "./extraChecks.ts";
import type { Issue } from "./issues.ts";
import { parseLayer } from "./layer.ts";
import type { LayerInfo } from "./layerSignals.ts";
import { joinWorlds } from "./layerWorld.ts";
import type { ExtraOrigins } from "./room3d.ts";
import { withStock } from "./stock.ts";

/** Schlüssel von Vite, z. B. `/hauptspiel/world3d/zimmer/base.json` → `world3d/zimmer/base.json` */
function normalize(key: string, dir: string): string {
  const at = key.indexOf(dir);
  return at >= 0 ? `world3d/${key.slice(at + dir.length)}` : key.slice(1);
}
const named = (modules: Record<string, unknown>, dir = __WORLD_DIR__) => Object.fromEntries(Object.entries(modules).map(([key, json]) => [normalize(key, dir), json]));

const own = named(import.meta.glob("@world/*/*.json", { eager: true, import: "default" }));
/** Was unter dem Spiel liegen kann, das unterste zuerst, wie in app/gameFiles.ts */
const below = [
  import.meta.glob("@groundWorld/*/*.json", { eager: true, import: "default" }),
  import.meta.glob("@bottomWorld/*/*.json", { eager: true, import: "default" }),
  import.meta.glob("@baseWorld/*/*.json", { eager: true, import: "default" }),
];
/** Ordner wie in den Meldungen von Node: ohne die Schrägstriche von Vite, bei der obersten Ebene keiner */
const infos = (__LEVELS__ ?? []).slice(1).map(({ world, layer }, i, { length }): LayerInfo => ({ since: parseLayer(layer?.text).layer?.since, world: i === length - 1 ? undefined : world.slice(1, -1) }));
/** Nur bei einer Schicht: alle Ebenen als ein Spiel, die unterste zuerst. Der Vorrat kommt danach dazu, wie in Node (tools/world3d/readWorld.mjs). */
const joined = __LEVELS__ ? joinWorlds([...below.slice(1 - __LEVELS__.length).map((modules, i) => named(modules, __LEVELS__![i]!.world)), own], infos) : undefined;

export const readWorldFiles = (): Record<string, unknown> => withStock(
  named(import.meta.glob("/world3d/{figuren,figurenlook,effekte}/*.json", { eager: true, import: "default" })), joined?.files ?? own);

/** Was aus den Beigaben einer Schicht kommt und welche Signale sie neu setzt, für `composeRooms` */
export const extraOrigins: ExtraOrigins = joined?.origins ?? new Map();

/** Was an den 3D-Dateien einer Schicht nicht stimmt. `content`: ihre Inhaltsdateien allein. Was in den Modellen einer Beigabe steckt, prüft nur `npm run check -- room3d`. */
export const layerIssues = (content: ContentFiles): Issue[] =>
  joined ? [...joined.issues, ...extraIssues(own, content)] : [];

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
