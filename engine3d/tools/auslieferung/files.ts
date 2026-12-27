// Was von einem Spiel online geht (FA-E-61): Seite, Modelle und Licht, die es laden kann, aus seinen Daten berechnet. Die Regel für
// die Modelle ist dieselbe wie zur Laufzeit (src/app/gameModels.ts), sonst stünde online ein Graukasten.
import fs from "node:fs";
import path from "node:path";
import { firstModels, modelsOf, namedModels } from "../../src/app/gameModels.ts";
import { ownLights } from "../../src/app/roomLight.ts";
import { lightRooms } from "../../src/features/light/rooms.ts";
import { loadGame } from "../../src/world/loadGame.ts";
import { listBuilt, listLights } from "../lib/builtAssets.mjs";
import type { Game } from "../lib/games.mjs";
// @ts-expect-error reines JavaScript ohne Typen
import { isPointer } from "../lib/lightFiles.mjs";

export type Delivered = {
  /** Namen der GLB */ models: string[];
  /** Je Raum mit gebackenem Licht die veralteten Assets, wie in `virtual:built-assets` */ lights: Record<string, readonly string[]>;
  /** Was davon vor dem Titel lädt */ first: { models: string[]; lights: string[] };
};
export const lightFiles = (room: string): string[] => ["json", "bin"].map((kind) => `licht/${room}.${kind}`);
/** Pfade ab dem Ordner der Assets, genau diese Dateien kommen neben die Seite */
export const pathsOf = (models: readonly string[], rooms: readonly string[]): string[] => [...models.map((id) => `${id}.glb`), ...rooms.flatMap(lightFiles)];

/** Bei Spielen mit Figurenwahl nennt erst der Code des Spiels die Figuren und ihre Dateien, und der braucht einen Browser. */
const WITH_CHOICE: readonly string[] = ["demo"];

function readGame(game: Game, root: string) {
  if (WITH_CHOICE.includes(game.id)) throw new Error(`pages.game-unsupported: „${game.id}“ hat eine Figurenwahl, die Auslieferung kennt nur Spiele mit einer Spielfigur`);
  const loaded = loadGame(game, root), wrong = [...loaded.errors.map((e) => `${e.code} ${e.file}: ${e.message}`), ...loaded.issues.filter((i) => i.level === "error").map((i) => `${i.code} ${i.file}: ${i.message}`)];
  if (wrong.length) throw new Error(`pages.content-invalid: Der Inhalt von „${game.id}“ hat Fehler:\n${wrong.join("\n")}`);
  return loaded;
}

const hasSource = (root: string, id: string) => fs.existsSync(path.join(root, "assets-src", id, "index.ts"));

/** Alles, was fehlt, auf einmal: Mit einem Graukasten oder ohne Licht geht nichts online. */
function gapsIn(dir: string, root: string, named: Iterable<string>, built: readonly string[], rooms: readonly string[], lit: readonly string[]): string[] {
  // Ohne Quelle gibt es ein Modell mit Absicht nicht, dann zeichnet der Code des Spiels den Ort selbst, z. B. den Vorplatz.
  const models = [...named].filter((id) => !built.includes(id) && hasSource(root, id));
  const bins = rooms.map((r) => `licht/${r}.bin`), missing = bins.filter((f) => !fs.existsSync(path.join(dir, f)));
  return [
    ...models.map((id) => `${id}.glb ist nicht gebaut. Zuerst: npm run assets`),
    ...lit.filter((r) => !rooms.includes(r)).map((r) => `licht/${r}.json fehlt. Zuerst: npm run licht`),
    ...missing.map((f) => `${f} fehlt. Zuerst: git lfs pull`),
    ...bins.filter((f) => !missing.includes(f) && isPointer(path.join(dir, f))).map((f) => `${f} ist nur der Verweis von Git LFS. Zuerst: git lfs pull`),
  ];
}

/** Dieselben Pfade, bevor gebaut und das Licht aus Git LFS geholt ist: Es zählt, wofür es eine Quelle gibt. */
export function plannedFiles(game: Game, { root, dir }: { root: string; dir: string }): string[] {
  const { content, worlds, rooms } = readGame(game, root), sources = fs.readdirSync(path.join(root, "assets-src")).filter((id) => hasSource(root, id));
  const lit = lightRooms(rooms).map((l) => l.room).filter((room) => fs.existsSync(path.join(dir, `licht/${room}.json`)));
  return pathsOf(modelsOf({ content, worlds }, [content.game!.player], sources), lit);
}

/** @param dir Ordner der gebauten Assets, @param root engine3d */
export function deliveredFiles(game: Game, { root, dir }: { root: string; dir: string }): Delivered {
  const { content, worlds, rooms } = readGame(game, root), { player, startRoom } = content.game!, rooms3d = { content, worlds };
  const built = listBuilt(dir, path.join(root, "assets-src")), lit = lightRooms(rooms), lights = ownLights(listLights(dir), lit);
  const gaps = gapsIn(dir, root, namedModels(rooms3d, [player]), built, Object.keys(lights), lit.map((l) => l.room));
  if (gaps.length) throw new Error(`pages.files-missing: Für „${game.id}“ fehlen Dateien:\n${gaps.join("\n")}`);
  return { models: modelsOf(rooms3d, [player], built), lights, first: { models: firstModels(rooms3d, startRoom, [player], built), lights: startRoom in lights ? [startRoom] : [] } };
}
