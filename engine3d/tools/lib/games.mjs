// Die Spiele der 3D-Engine und die Ordner ihrer Daten, ab engine3d/. Einzige Quelle: Vite, Node und die Prüfschritte fragen hier.
// Ein neues Spiel braucht nur eine Zeile. Assets (assets-src) und der Vorrat aus src/world/stock.ts gehören allen Spielen.
import fs from "node:fs";
import path from "node:path";

/** `content`: Inhalt für den Spielkern, `world`: 3D-Daten der Räume, `extras`: eigener Code des Spiels (src/world/gameExtras.ts), z. B. seine Eröffnung. Ohne ihn besteht ein Spiel nur aus Daten. `blocks`: eigene Bausteine der Szenen, reine Daten für die Prüfung (src/world/blockSpec.ts). `page`: Titel im Browser-Tab, sonst „<title> in 3D“. `help`: Überschrift der Hilfe, sonst „Hilfe“. `draft`: vorläufig, läuft nur im Entwicklungs-Server. Ein Build davon bricht ab (`refuseDraft`). */
export const GAMES = {
  demo: { content: "content3d", world: "world3d", title: "Das Kabinett der Kunststücke", help: "Besucherordnung", extras: "src/demo/index.ts" },
  hauptspiel: { content: "hauptspiel/content", world: "hauptspiel/world3d", title: "Prolog", page: "Akademie der Alchemie", help: "Hausordnung", extras: "src/hauptspiel/index.ts", blocks: "src/hauptspiel/blocks.ts" },
  kapitel1: { content: "kapitel1/content", world: "kapitel1/world3d", title: "Kapitel 1", help: "Hausordnung", draft: true },
};

export function gameNamed(id) {
  if (!Object.hasOwn(GAMES, id)) throw new Error(`game.unknown: Spiel „${id}“ gibt es nicht. Es gibt: ${Object.keys(GAMES).join(", ")}`);
  return { id, ...GAMES[id] };
}

/** Das Spiel aus `GAME`, Vorgabe ist die Demo. `CONTENT_DIR` und `WORLD_DIR` gehen vor, damit Tests ein eigenes Spiel laden können. Zu fremdem Inhalt passt der Code des Spiels nicht, er entfällt. */
export function gameOf(env) {
  const game = gameNamed(env.GAME || "demo");
  const { extras, blocks, ...data } = { ...game, content: env.CONTENT_DIR || game.content, world: env.WORLD_DIR || game.world };
  return extras && data.content === game.content && data.world === game.world ? { ...data, extras, ...(blocks && { blocks }) } : data;
}

/** Was die Oberfläche vom Spiel nennt: `title` auf dem Titelbild, `page` im Browser-Tab, `help` über der Hilfe */
export const namesOf = ({ id, title, page = `${title} in 3D`, help = "Hilfe" }) => ({ id, title, page, help });

/** Ein vorläufiges Spiel kommt nie in eine ausgelieferte Seite. Ruft vite.config.ts vor jedem Build. */
export function refuseDraft({ id, draft }) {
  if (draft) throw new Error(`game.draft: „${id}“ ist vorläufig und wird nicht gebaut. Zum Spielen: npm run spiel -- ${id}`);
}

const exists = (root, { content, world }) => [content, world].some((dir) => fs.existsSync(path.join(root, dir)));

/** Alle Spiele, die es unter `root` gibt. Die Demo zählt immer dazu: Fehlt ihr Ordner, soll eine Prüfung das melden statt still nichts zu prüfen. */
export const gameDirs = (root) => Object.keys(GAMES).map(gameNamed).filter((g) => g.id === "demo" || exists(root, g));

/** Meldungen zu Räumen, die es in zwei Spielen gibt. @param {Iterable<[string, Iterable<string>]>} games Spiel und seine Raum-IDs */
export function roomClashes(games) {
  const owner = new Map(), errors = [];
  for (const [game, rooms] of games) for (const room of rooms) {
    if (owner.has(room)) errors.push(`${game}: Raum „${room}“ gibt es schon im Spiel „${owner.get(room)}“. Nimm eine andere ID, sonst teilen sich beide das gebackene Licht assets-out/licht/${room} (game.room-duplicate)`);
    else owner.set(room, game);
  }
  return errors;
}
