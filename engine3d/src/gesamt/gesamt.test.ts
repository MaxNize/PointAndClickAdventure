// Titel und eigener Code des durchgehenden Spiels. Bilder und Stile lädt Vite, deshalb kommen die Module über seinen Server.
import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createServer } from "vite";
import { CHAINS, gameNamed, type GAMES } from "../../tools/lib/games.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import type { GameExtras } from "../world/gameExtras.ts";
import { occasionOf, type Occasions } from "../hauptspiel/loading/occasion.ts";

const server = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.ts`, logLevel: "error", appType: "custom", optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null, ws: false } });
after(() => server.close());
const load = async (file: string) => (await server.ssrLoadModule(`/${file}`)) as Record<string, unknown> & { default: GameExtras };
const games = CHAINS.gesamt.chapters as (keyof typeof GAMES)[], all = (await load(gameNamed("gesamt").extras!)).default;
const parts = await Promise.all(games.map(async (id) => [id, (await load(gameNamed(id).extras!)).default] as const));
// Alles laden, bevor der erste Test angemeldet ist: Danach schließt der Server.
const { OCCASIONS } = await load("src/gesamt/loading.ts") as unknown as { OCCASIONS: Occasions }, start = (await load("src/hauptspiel/loading/start.ts")).START;
const chapterCards = await Promise.all([1, 2, 3].map(async (n) => (await load(`src/kapitel${n}/loading.ts`))[`CHAPTER_${n}`]));

test("FA-E-92: Das durchgehende Spiel bringt jede Szene, jeden Baustein und die Eröffnung seiner Kapitel mit", () => {
  const { create, specs } = all.blocks!;
  for (const [id, { scenes = [], blocks }] of parts) {
    assert.deepEqual(scenes.filter((scene) => !all.scenes!.includes(scene)).map((s) => s.name), [], id);
    // Jedes Kapitel hat Bausteine, sonst verglichen die zwei Zeilen nichts.
    assert.deepEqual({ ...create, ...blocks!.create }, create, id);
    assert.deepEqual({ ...specs, ...blocks!.specs }, specs, id);
  }
  assert.equal(new Set(all.scenes).size, all.scenes!.length);
  assert.deepEqual([all.opening, all.MenuWord], [parts[0]![1].opening, parts[0]![1].MenuWord]);
});

test("FA-E-81: Ladebild und Karte sind die des Kapitels aus dem Stand, ohne Stand die des Prologs", () => {
  assert.equal(OCCASIONS.length, games.length);
  assert.deepEqual([occasionOf(OCCASIONS), occasionOf(OCCASIONS, 0), occasionOf([OCCASIONS[1]!], undefined)], [start, start, OCCASIONS[1]]);
  for (const n of [1, 2, 3]) assert.equal(occasionOf(OCCASIONS, n), chapterCards[n - 1]);
  assert.deepEqual([OCCASIONS[0].chapter, new Set(OCCASIONS.slice(1).map((o) => o.chapter!.name)).size], [undefined, 3]);
});

test("FA-E-81: Kein Ladebild zeigt einen Raum der Eröffnung", () => {
  const pictures = OCCASIONS.flatMap((o) => o.pictures.flatMap((p) => [p.dark, p.lit])).map((file) => /([a-z-]+)-(?:dunkel|hell)\.avif/.exec(file)?.[1]);
  assert.deepEqual([...new Set(pictures)].sort(), ["korridor", "korridor-nacht", "lehrgang", "lehrsaal", "professorenzimmer", "zimmer"]);
});
