// Wo die Angaben einer Figur stehen: im Vorrat aller Spiele oder in der Schicht des Kapitels, zu dem sie gehört. Der Vorrat geht ganz
// in jedes Spiel ein (src/world/worldFiles.ts). Was nur ein Kapitel braucht, stünde sonst auch in der Auslieferung des Prologs.
import fs from "node:fs";
import path from "node:path";
import { GAMES, gameNamed, stackOf } from "../lib/games.mjs";

const STOCK = "world3d/figuren";
type Layer = { /** Ordner der Angaben, ab Projektordner */ dir: string; /** Inhalt des Kapitels */ content: string; /** Inhalt der Spiele darunter */ below: readonly string[] };
const LAYERS: readonly Layer[] = Object.keys(GAMES).map(gameNamed).flatMap((game) => { const below = stackOf(game).slice(0, -1).map((g) => g.content); return below.length ? [{ dir: `${game.world}/figuren`, content: game.content, below }] : []; });

const has = (root: string, file: string) => fs.existsSync(path.join(root, file));
const idsIn = (root: string, dir: string) => (has(root, dir) ? fs.readdirSync(path.join(root, dir)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -".json".length)) : []);

/** Geliefert ist, was einen Steckbrief hat. `inhalt/` allein sagt es nicht, das darf auch eine eigene Figur haben. */
export const isDelivered = (root: string, id: string): boolean => has(root, `assets-src/${id}/quelle/steckbrief.json`);

/**
 * Angaben einer Figur, ab Projektordner. Eine vorhandene Datei bleibt, wo sie ist, auch die eines Platzhalters. Gibt es noch keine,
 * entscheidet der Inhalt: Kennt nur das Kapitel die Figur und keines der Spiele darunter, gehört sie in die Schicht.
 */
export function specFile(root: string, id: string): string {
  const own = (dir: string) => `${dir}/${id}.json`, person = (content: string) => has(root, `${content}/characters/${id}`);
  if (has(root, own(STOCK))) return own(STOCK);
  const layer = LAYERS.find(({ dir }) => has(root, own(dir))) ?? LAYERS.find(({ content, below }) => person(content) && !below.some(person));
  return own(layer?.dir ?? STOCK);
}

/** Alles, was der Schritt `figuren` vermisst: der ganze Vorrat und aus jeder Schicht die gelieferten Figuren. Platzhalter dort prüft nur der Schritt `inhalt`. */
export const checkedSpecs = (root: string): string[] => [STOCK, ...LAYERS.map(({ dir }) => dir)].flatMap((dir) => idsIn(root, dir).filter((id) => dir === STOCK || isDelivered(root, id)).map((id) => `${dir}/${id}.json`));
