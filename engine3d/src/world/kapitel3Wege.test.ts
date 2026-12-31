// Alle Wege durch Kapitel 3 (kapitel3/wege/*.json), ohne Browser: Jeder endet wie beschrieben. `stand-….json` beginnt mit einem festen Ausgangsstand.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { playWalkthrough } from "../../../tools/content/demoPlay.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { playWay, readWays, unknownNames } from "../../tools/lib/ways.mjs";
import { fitState } from "../app/saving/fit.ts";
import { readRecord } from "../app/saving/record.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), WAYS = readWays(path.join(ROOT, "kapitel3/wege")), TIME = /^zeit\.(s5ferien|s[56]w\d+)$/;
type State = Parameters<NonNullable<Parameters<typeof playWay>[2]>>[0];
const wayNamed = (name: string) => WAYS.find((w) => w.name === name)!.way;

test("FA-E-52: Kapitel 3 lädt als vierte Ebene ohne Fehler, der Lösungsweg erreicht das Ende", () => {
  assert.deepEqual([game.errors, game.issues], [[], []]);
  const { failure, errors } = playWalkthrough(game.files as never, game.files["content/walkthrough.json"] as never);
  assert.deepEqual([failure ?? null, errors], [null, []]);
});

test("FA-E-86: Jeder Weg durch Kapitel 3 endet wie beschrieben", async (t) => {
  assert.ok(WAYS.length >= 9);
  for (const { name, way } of WAYS) await t.test(name, () => {
    const { failure, errors } = playWay(game, way);
    assert.deepEqual([failure ?? null, errors, unknownNames(game, way)], [null, [], []]);
  });
});

test("FA-E-86: Auf jedem Weg durch Kapitel 3 gilt nach jedem Schritt genau eine Zeit, und zwar eine des Kapitels", () => {
  const out: string[] = [];
  for (const { name, way } of WAYS) playWay(game, way, ({ flags }, step) => {
    const times = flags.filter((f) => f.startsWith("zeit."));
    if (times.length !== 1 || !TIME.test(times[0]!)) out.push(`${name}, Schritt ${step + 1}: ${times.join(", ") || "keine"}`);
  });
  assert.deepEqual(out, []);
});

test("FA-E-86: Jeder Zeitsprung in Kapitel 3 zeigt erst die Einblendung und tauscht danach Figuren und Licht", () => {
  const jumps = Object.entries(game.files).filter(([file]) => /cutscenes\/zeit-s[56]w/.test(file)).map(([file, json]) => [file, (json as { steps: { type: string }[] }).steps[0]!.type]);
  assert.ok(jumps.length >= 7);
  assert.deepEqual(jumps.filter(([, type]) => type !== "wait"), []);
});

test("FA-E-86: Die zweite Antwort am Schluss ist nur in den Ständen „knapp-zu“ und „dunkel“ gesperrt", () => {
  const open = (name: string) => {
    const way = wayNamed(name), steps = way.steps!;
    return playWay(game, { ...way, steps: [...steps.slice(0, steps.findLastIndex(({ option }) => option === "alles") + 1), { do: "choose", option: "b" }, { do: "choose", option: "wie" }], expect: { flags: ["k3.wahl.b"], ended: true } }).failure === undefined;
  };
  assert.deepEqual(["stand-hell", "stand-gemischt", "stand-knapp-zu", "stand-dunkel"].map(open), [true, true, false, false]);
});

test("FA-E-52: Jeder Raum, in dem ein Weg durch Kapitel 3 steht, gehört dem Kapitel oder hat eine Ergänzung", () => {
  const seen = new Set<string>(), own = new Set(fs.readdirSync(path.join(ROOT, "kapitel3/content/rooms")));
  for (const { way } of WAYS) playWay(game, way, ({ room }) => void seen.add(room));
  assert.deepEqual([...seen].filter((id) => !own.has(id)), []);
  assert.equal(seen.size, 9);
});

test("FA-E-57: Kapitel 3 lässt sich an jeder ruhigen Stelle speichern, laden und bis zum selben Ende fortsetzen", () => {
  const way = wayNamed("kapitel-mit-splittern"), states: State[] = [];
  playWay(game, way, (state) => void states.push(state));
  const end = states.at(-1)!;
  let count = 0;
  for (const [i, { room, player: { x, y, facing }, flags, inventory }] of states.entries()) {
    const steps = way.steps!.slice(i);
    if (!steps.length || steps[0]!.do === "choose") continue;
    const state = { schemaVersion: 1, room, player: { x, y, facing }, flags, inventory: Object.entries(inventory).map(([item, count]) => ({ item, count })) };
    const text = JSON.stringify({ format: 1, game: "kapitel3", run: "k3v9x0q2ma", figure: "vita", savedAt: "2026-12-29T20:14:05.000Z", build: "c2828de4", playedMs: 1, sinceLoadMs: 1, label: { chapter: "Kapitel 3", place: room }, state });
    const read = readRecord(text, "kapitel3");
    assert.ok(read.ok, `Schritt ${i}`);
    const fitted = fitState(game.content, read.record.state);
    assert.deepEqual(fitted.ok ? fitted.lost : fitted.error, [], `Schritt ${i}`);
    assert.ok(fitted.ok);
    const from: Partial<typeof fitted.state> = { ...fitted.state };
    delete from.schemaVersion;
    let last: State | undefined;
    const { failure } = playWay(game, { schemaVersion: 1, from, steps, expect: way.expect }, (now) => { last = now; });
    assert.deepEqual([failure ?? null, last], [null, end], `Schritt ${i}`);
    count++;
  }
  assert.ok(count >= 25, `nur ${count} Stellen`);
});

test("FA-E-57: Ein Spielstand eines anderen Kapitels lädt nicht in Kapitel 3 und umgekehrt", () => {
  const text = (id: string) => JSON.stringify({ format: 1, game: id, run: "k3v9x0q2ma", figure: "vita", savedAt: "2026-12-29T20:14:05.000Z", build: "c2828de4", playedMs: 1, sinceLoadMs: 1, label: { chapter: id, place: "Zimmer" }, state: { schemaVersion: 1, room: "zimmer", player: { x: 470, y: 350, facing: "right" }, inventory: [], flags: [] } });
  const code = (saved: string, into: string) => { const read = readRecord(text(saved), into); return read.ok ? "ok" : read.error.code; };
  for (const id of Object.keys(GAMES)) assert.deepEqual([code(id, "kapitel3"), code("kapitel3", id)], id === "kapitel3" ? ["ok", "ok"] : ["stand.other-game", "stand.other-game"], id);
});
