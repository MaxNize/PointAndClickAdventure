// `npm run spiel:figuren -- hauptspiel vita …` kopiert Name, Größe, Tempo und Clips einer Figur in den Inhalt eines Spiels. Ohne
// Figuren zieht es alle nach, die das Spiel schon hat. Der Prüfschritt „inhalt“ meldet, wenn Kopie und Quelle auseinanderlaufen.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { ROOT } from "./lib/alias.mjs";
import { gameNamed } from "./lib/games.mjs";

const FILES = ["character.json", "animations.json"];
/** Zeilenenden sind auf jedem Rechner anders. */
const read = (file) => (fs.existsSync(file) ? fs.readFileSync(file, "utf8").replaceAll("\r\n", "\n") : undefined);

/** Ordner mit den Daten einer Figur: bei gelieferten neben dem Asset, bei denen der Demo in deren Inhalt (Vita). `undefined`: Das Spiel pflegt sie selbst. */
export const sourceOf = (root, id) => [`assets-src/${id}/inhalt`, `content3d/characters/${id}`].find((dir) => fs.existsSync(path.join(root, dir)));

/** Figuren im Inhalt des Spiels */
export function figuresOf(root, { content }) {
  const dir = path.join(root, content, "characters");
  return fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort() : [];
}

/** Dateien, die nicht mehr ihrer Quelle entsprechen, als [{ id, file, source, text }]. `text` ist der Inhalt der Quelle. */
export const staleFiles = (root, game, ids = figuresOf(root, game)) => ids.flatMap((id) => {
  const source = sourceOf(root, id);
  if (!source) return [];
  return FILES.map((file) => ({ id, file, source, text: read(path.join(root, source, file)) })).filter(({ file, text }) => text === undefined || text !== read(path.join(root, game.content, "characters", id, file)));
});

/** Wo man ändert: Bei einer gelieferten Figur (mit Steckbrief) schreibt der Import die Quelle, Handarbeit dort ginge verloren. */
const adviceFor = (root, id, source) => (fs.existsSync(path.join(root, `assets-src/${id}/quelle/steckbrief.json`))
  ? `Ändern nur in assets-src/${id}/anpassung.json, danach npm run figur -- assets-src/${id}. Kopie nachziehen`
  : `Ändern nur in ${source}. Kopie nachziehen`);

/** Meldungen für den Prüfschritt */
export const staleErrors = (root, game) => staleFiles(root, game).map(({ id, file, source }) =>
  `characters/${id}/${file} weicht von ${source}/${file} ab. ${adviceFor(root, id, source)}: npm run spiel:figuren -- ${game.id} (game.figure-stale)`);

/** Kopiert und gibt die geschriebenen Dateien zurück. */
export function copyFigures(root, game, ids) {
  if (game.id === "demo") throw new Error("game.derived: Der Inhalt der Demo entsteht mit „npm run content3d“, Figuren kopiert man nur in andere Spiele");
  const unknown = ids.filter((id) => !sourceOf(root, id));
  if (unknown.length) throw new Error(`game.figure-unknown: Für ${unknown.join(", ")} gibt es weder assets-src/<id>/inhalt/ noch content3d/characters/<id>/`);
  const stale = staleFiles(root, game, ids.length ? ids : undefined), gap = stale.find((s) => s.text === undefined);
  if (gap) throw new Error(`game.figure-unknown: ${gap.source}/${gap.file} fehlt`);
  return stale.map(({ id, file, text }) => {
    const target = path.join(root, game.content, "characters", id, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, text);
    return `${game.content}/characters/${id}/${file}`;
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [name, ...ids] = process.argv.slice(2);
  try {
    if (!name) throw new Error("Aufruf: npm run spiel:figuren -- <spiel> [figur …]");
    const written = copyFigures(ROOT, gameNamed(name), ids);
    console.log(written.length ? written.join("\n") : "alles aktuell");
  } catch (e) { console.error(`FEHLER ${e.message}`); process.exitCode = 1; }
}
