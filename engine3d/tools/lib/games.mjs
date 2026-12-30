// Die Spiele der 3D-Engine und die Ordner ihrer Daten, ab engine3d/. Einzige Quelle: Vite, Node und die Prüfschritte fragen hier.
// Ein neues Spiel braucht nur eine Zeile. Assets (assets-src) und der Vorrat aus src/world/stock.ts gehören allen Spielen.
import fs from "node:fs";
import path from "node:path";

/** `content`: Inhalt für den Spielkern, `world`: 3D-Daten der Räume, `extras`: eigener Code des Spiels (src/world/gameExtras.ts), z. B. seine Eröffnung. Ohne ihn besteht ein Spiel nur aus Daten. `blocks`: eigene Bausteine der Szenen, reine Daten für die Prüfung (src/world/blockSpec.ts). `page`: Titel im Browser-Tab, sonst „<title> in 3D“. `chapter`: Kapitelname im Spielstand und unter „Fortsetzen“, sonst `title`. `icon`: Symbol im Browser-Tab als SVG, sonst keines. `help`: Überschrift der Hilfe, sonst „Hilfe“. `draft`: vorläufig, läuft nur im Entwicklungs-Server. Ein Build davon bricht ab (`refuseDraft`). `over`: Spiel, über dem dieses als Schicht liegt (docs/vertrag/schicht.md). */
export const GAMES = {
  demo: { content: "content3d", world: "world3d", title: "Das Kabinett der Kunststücke", help: "Besucherordnung", extras: "src/demo/index.ts" },
  hauptspiel: { content: "hauptspiel/content", world: "hauptspiel/world3d", title: "Memento Auri", page: "Memento Auri", chapter: "Prolog", icon: "src/hauptspiel/brand/zeichen.svg", help: "Hausordnung", extras: "src/hauptspiel/index.ts", blocks: "src/hauptspiel/blocks.ts" },
  kapitel1: { content: "kapitel1/content", world: "kapitel1/world3d", title: "Kapitel 1", icon: "src/hauptspiel/brand/zeichen.svg", help: "Hausordnung", over: "hauptspiel", extras: "src/kapitel1/index.ts", blocks: "src/hauptspiel/blocks.ts", draft: true },
  kapitel2: { content: "kapitel2/content", world: "kapitel2/world3d", title: "Kapitel 2", icon: "src/hauptspiel/brand/zeichen.svg", help: "Hausordnung", over: "kapitel1", extras: "src/kapitel2/index.ts", blocks: "src/hauptspiel/blocks.ts", draft: true },
  kapitel3: { content: "kapitel3/content", world: "kapitel3/world3d", title: "Kapitel 3", icon: "src/hauptspiel/brand/zeichen.svg", help: "Hausordnung", over: "kapitel2", extras: "src/kapitel3/index.ts", blocks: "src/hauptspiel/blocks.ts", draft: true },
};

/** Durchgehende Spiele: Ordner und Schichten wie beim letzten der `chapters`, aber sie beginnen beim ersten (docs/vertrag/kapitelwechsel.md).
 *  Eine eigene Liste: Jede Prüfung über `GAMES` sähe das letzte Kapitel sonst doppelt. */
export const CHAINS = {
  gesamt: { chapters: ["hauptspiel", "kapitel1", "kapitel2", "kapitel3"], title: "Memento Auri", page: "Memento Auri", icon: "src/hauptspiel/brand/zeichen.svg", help: "Hausordnung", extras: "src/hauptspiel/index.ts", draft: true },
};

/** Ein durchgehendes Spiel. `chapters` muss genau der Stapel des letzten Kapitels sein, sonst fehlte eines oder begänne zur falschen Zeit. */
export function chainNamed(id, chains = CHAINS) {
  const { chapters, ...own } = chains[id], last = chapters.at(-1), stack = Object.hasOwn(GAMES, last) ? stackOf(gameNamed(last)).map((g) => g.id) : [];
  if (!stack.length || stack.join() !== chapters.join()) throw new Error(`game.chain-broken: „${id}“ nennt die Kapitel ${chapters.join(", ")}, „${last}“ liegt aber auf ${stack.slice(0, -1).join(", ") || "keinem Spiel"}. Gleich „chapters“ in CHAINS mit „over“ in GAMES ab`);
  return { ...GAMES[last], ...own, id, chapters };
}

export function gameNamed(id) {
  if (Object.hasOwn(CHAINS, id)) return chainNamed(id);
  if (!Object.hasOwn(GAMES, id)) throw new Error(`game.unknown: Spiel „${id}“ gibt es nicht. Es gibt: ${[...Object.keys(GAMES), ...Object.keys(CHAINS)].join(", ")}`);
  return { id, ...GAMES[id] };
}

/** So viele Spiele liegen höchstens übereinander, das unterste mitgezählt. Der Browser hat genau so viele Ordnerpaare (alias.mjs). */
const MOST_LEVELS = 4;

/** Alle Spiele, aus denen dieses besteht: das unterste zuerst, es selbst zuletzt. Ohne `over` ist es nur das Spiel selbst. */
export function stackOf(game, games = GAMES) {
  const stack = [game], names = () => stack.map((g) => `„${g.id ?? "dieses Spiel"}“`).reverse().join(" über ");
  for (let { over } = game; over !== undefined; { over } = stack[0]) {
    if (stack.some((g) => g.id === over)) throw new Error(`game.layer-loop: ${names()} über „${over}“ liegt im Kreis. Das unterste Spiel hat kein „over“`);
    if (stack.length === MOST_LEVELS) throw new Error(`game.layer-depth: ${names()} über „${over}“ sind mehr als ${MOST_LEVELS} Spiele übereinander`);
    stack.unshift(games === GAMES ? gameNamed(over) : { id: over, ...games[over] });
  }
  return stack;
}

/** Ordner und `schicht.json` jeder Ebene, die unterste zuerst. `file` nennt eine Meldung: im Spiel selbst ab dessen Ordner, darunter ab `root`. Ohne `text` fehlt die Datei. */
export function levelsOf(game, root) {
  const read = (file) => (fs.existsSync(file) ? { text: fs.readFileSync(file, "utf8") } : {});
  return stackOf(game).map(({ content, world }, i, { length }) => {
    const file = path.posix.join(content, "../schicht.json");
    return { content, world, ...(i > 0 && { layer: { file: i === length - 1 ? "schicht.json" : file, ...read(path.resolve(root, content, "../schicht.json")) } }) };
  });
}

/** Das Spiel aus `GAME`, Vorgabe ist die Demo. `CONTENT_DIR` und `WORLD_DIR` gehen vor, damit Tests ein eigenes Spiel laden können. Zu fremdem Inhalt passt der Code des Spiels nicht, er entfällt. Auch die Schicht (`over`) und die Kapitel gehören nur zu den eigenen Ordnern. */
export function gameOf(env) {
  const game = gameNamed(env.GAME || "demo");
  const content = env.CONTENT_DIR || game.content, world = env.WORLD_DIR || game.world;
  if (content === game.content && world === game.world) return game;
  const own = ["extras", "blocks", "over", "chapters"];
  return { ...Object.fromEntries(Object.entries(game).filter(([key]) => !own.includes(key))), content, world };
}

/** Kennung und Name jedes Kapitels, das erste zuerst */
export const chapterNames = (chapters) => chapters.map(gameNamed).map(({ id, title, chapter = title }) => ({ id, name: chapter }));

/** Was die Oberfläche vom Spiel nennt: `title` auf dem Titelbild, `page` im Browser-Tab, `help` über der Hilfe, `chapter` im Spielstand, `chapters` nur bei einem durchgehenden Spiel */
export const namesOf = ({ id, title, page = `${title} in 3D`, help = "Hilfe", chapter = title, chapters }) => ({ id, title, page, help, chapter, ...(chapters && { chapters: chapterNames(chapters) }) });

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
