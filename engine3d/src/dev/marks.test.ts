import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test, { after } from "node:test";
import type { StateSnapshot } from "@engine/core/runtime/state.ts";
import type { SavedState } from "@engine/core/schema/state.ts";
import { createServer } from "vite";
import { ROOT } from "../../tools/lib/alias.mjs";
import { gameNamed } from "../../tools/lib/games.mjs";
import { playWay, readWays } from "../../tools/lib/ways.mjs";
import { readGameOptions } from "../app/options.ts";
import { createSession } from "../app/saving/session.ts";
import { memoryStorage } from "../app/saving/testing.ts";
import { createTitleGate } from "../ui/title/gate.ts";
import { loadGame } from "../world/loadGame.ts";
import { searchFor, takeGiven } from "./given.ts";
import { marksOf, timeLabel, type NamedWay, type Way } from "./marks.ts";

const GAMES = ["demo", "hauptspiel", "kapitel1"] as const;
/** So viele Marken gibt es mindestens. Fällt eine Zahl, bricht ein Weg früher ab als bisher. */
const LEAST = { demo: 10, hauptspiel: 9, kapitel1: 60 };

function read(id: (typeof GAMES)[number]) {
  const game = gameNamed(id), loaded = loadGame(game), dir = path.join(ROOT, id, "wege");
  const solution = JSON.parse(fs.readFileSync(path.join(ROOT, game.content, "walkthrough.json"), "utf8")) as Way;
  const others = (fs.existsSync(dir) ? readWays(dir) as { name: string; way: Way }[] : []).filter(({ way }) => way.marks);
  const ways: NamedWay[] = [{ id: "", title: game.title, way: solution }, ...others.map(({ name, way }) => ({ id: name, title: way.marks!, way }))];
  return { ...loaded, ways, marks: marksOf(loaded.content, ways) };
}
const games = Object.fromEntries(GAMES.map((id) => [id, read(id)])) as Record<(typeof GAMES)[number], ReturnType<typeof read>>;
const plain = (room: string, { x, y, facing }: { x: number; y: number; facing: string }, flags: readonly string[], inventory: Record<string, number>) => ({ room, x, y, facing, flags: [...flags].sort(), inventory });
const ofMark = ({ room, player, flags, inventory }: SavedState) => plain(room, player, flags, Object.fromEntries(inventory.map(({ item, count }) => [item, count])));
const ofWay = ({ room, player, flags, inventory }: StateSnapshot) => plain(room, player, flags, inventory);

test("FA-DEV-30: Der Stand jeder Marke ist der Stand des Wegs an dieser Stelle", () => {
  for (const id of GAMES) {
    const game = games[id];
    for (const { title, way } of game.ways) {
      const states: StateSnapshot[] = [];
      const { failure } = playWay(game, { expect: { ended: true }, ...way }, (state: StateSnapshot) => { states.push(state); });
      assert.equal(failure, undefined, `${id}: ${title}`);
      const marks = game.marks.filter((m) => m.group === title);
      assert.ok(marks.length > 0, title);
      for (const mark of marks) assert.deepEqual(ofMark(mark.state), ofWay(states[mark.step]!), `${id}: ${mark.id}`);
    }
    assert.ok(game.marks.length >= LEAST[id], `${id}: ${game.marks.length}`);
    assert.equal(new Set(game.marks.map((m) => m.id)).size, game.marks.length);
  }
});

test("FA-DEV-30: Eine Marke nennt Zeit, Ort und Szene zum Lesen", () => {
  const marks = games.kapitel1.marks, named = (id: string) => marks.find((m) => m.id === id)?.label;
  assert.equal(named("r02-beginn"), "Semester 1, Woche 2, abends · Lehrsaal · nach r02-beginn");
  assert.equal(named("lehrsaal"), "Semester 1, Woche 1 · Lehrsaal");
  assert.ok(named("semester2-a-gerettet.zimmer"));
  assert.deepEqual([timeLabel(["zeit.s1w20-morgen"]), timeLabel(["zeit.spaeter", "x.y"]), timeLabel([])], ["Semester 1, Woche 20 (morgen)", "zeit.spaeter", ""]);
});

test("FA-DEV-30: Die Seite beginnt an jeder Marke mit genau diesem Stand", async () => {
  for (const id of GAMES) {
    const { content, marks } = games[id], game = { id, title: id, chapter: id };
    for (const mark of marks) {
      const search = searchFor("?gfx=a%3Ab&room=foyer&flags=x.y&title=0&ui=0", { szene: mark.id }), options = readGameOptions(search.replace(/gfx=[^&]*&/, ""));
      assert.equal(search, `?gfx=a%3Ab&szene=${mark.id}`);
      const given = await takeGiven({ game, build: "test", figure: "", tab: memoryStorage(), search, replace: () => {}, marks: async () => marks });
      const session = createSession({ game, build: "test", players: ["vita"], options, contentOf: () => content, storage: memoryStorage(), tab: memoryStorage(), gate: createTitleGate(0), reload: () => {}, given });
      assert.deepEqual([session.state, session.start.chosen], [mark.state, true], mark.id);
      assert.ok(session.offer && "resume" in session.offer && session.offer.place);
    }
  }
});

test("FA-DEV-30: Eine unbekannte Szene meldet `state.unknown` und nennt in der Konsole alle", async (t) => {
  const warn = t.mock.method(console, "warn", () => {}), { marks } = games.demo, given = await takeGiven({ game: { id: "demo", title: "" }, build: "", figure: "", tab: undefined, replace: () => {}, search: "?szene=quatsch", marks: async () => marks });
  assert.ok(given && !given.ok);
  assert.equal(given.error.code, "state.unknown");
  assert.match(String(warn.mock.calls[0]!.arguments[0]), /foyer, hubert-rundgang/);
  assert.equal(await takeGiven({ game: { id: "demo", title: "" }, build: "", figure: "", tab: undefined, replace: () => {}, search: "?gfx=x", marks: () => { throw new Error("nicht nötig"); } }), undefined);
});

test("FA-DEV-30: Ein Weg, der hängen bleibt, liefert die Marken bis dorthin", () => {
  const { content, ways } = games.demo, [first] = ways, steps = [...first!.way.steps.slice(0, 11), { do: "exit", target: "gibt-es-nicht" }, ...first!.way.steps.slice(11)];
  assert.deepEqual(marksOf(content, [{ ...first!, way: { steps } }]).map((m) => m.id), games.demo.marks.filter((m) => m.step <= 11).map((m) => m.id));
  assert.deepEqual(marksOf(content, [{ ...first!, way: { from: { room: "weg" }, steps } }]), []);
});

test("FA-E-65: Wartet ein Weg auf eine Sanduhr, gelten die Marken danach mit dem Stand nach dem Ablauf", () => {
  const { content, ways } = games.demo, act = { do: "interact", target: "hotspot-schild-dinge", verb: "use" }, out = { do: "exit", target: "hotspot-tuer-foyer" };
  const flags = (...more: { do: string }[]) => marksOf(content, [{ ...ways[0]!, way: { steps: [{ do: "exit", target: "hotspot-tuer-werkstatt" } as { do: string }, act, ...more, out] } }]).at(-1)!.state;
  const after = flags({ do: "wait", ms: 11_000 } as { do: string }), before = flags();
  assert.deepEqual([before, after].map((s) => [s.room, s.flags.includes("clock.schild.10")]), [["foyer", false], ["foyer", true]]);
});

const server = await createServer({ root: ROOT, configFile: `${ROOT}vite.config.ts`, logLevel: "error", appType: "custom", optimizeDeps: { noDiscovery: true }, server: { middlewareMode: true, hmr: false, watch: null, ws: false } });
after(() => server.close());
test("FA-DEV-30: Im Browser kommt der Lösungsweg des gewählten Spiels an", async () => {
  const { readWays: inBrowser } = await server.ssrLoadModule("/src/dev/wayFiles.ts") as { readWays(): Promise<NamedWay[]> };
  assert.deepEqual((await inBrowser()).map(({ id, way }) => [id, way.steps.length]), [["", games.demo.ways[0]!.way.steps.length]]);
});
