// Die Regel zur Dreiecksgrenze und was gezählt wird, ohne Browser. Die Zählung selbst prüft src/render/countTriangles.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { loadGame } from "../../src/world/loadGame.ts";
import { ROOT } from "../lib/alias.mjs";
import { gameDirs } from "../lib/games.mjs";
import { WALKTHROUGH_FILE } from "../../../tools/content/demoPlay.mjs";
import { stateName, statesOf, viewsOf } from "./scenePlaces.mjs";
import { checkSights } from "./steps/szenengrenze.mjs";
import { judge, LIMITS, summary, worstPerRoom } from "./sceneRules.mjs";

const items = [6, 5, 4, 3, 2, 1].map((n) => ({ name: `posten-${n}`, triangles: n * 1000 }));
const sight = (total, more = {}) => ({ room: "saal", state: "Stand 1", view: "standard", total, figures: 0, shadows: 0, items, ...more });

test("FA-E-45: Genau an der Grenze kein Fehler, ein Dreieck darüber room3d.triangles mit den fünf größten Posten", () => {
  const limits = { error: 2_000_000, hint: 1_500_000 };
  assert.ok(LIMITS.hint < LIMITS.error);
  assert.deepEqual(judge("demo", [sight(LIMITS.error)]).errors, []);
  assert.equal(judge("demo", [sight(LIMITS.error + 1)]).errors.length, 1);
  assert.deepEqual(judge("demo", [sight(limits.error + 1)], limits), {
    errors: ["demo, saal, standard, Stand 1: 2.000.001 Dreiecke im Blickfeld, erlaubt sind 2.000.000. Am meisten: posten-6 6.000, posten-5 5.000, posten-4 4.000, posten-3 3.000, posten-2 2.000 (room3d.triangles)"], hints: [],
  });
});

test("FA-E-45: Über der Hinweisgrenze steht nur ein Hinweis, genau dort noch keiner", () => {
  assert.deepEqual(judge("demo", [sight(LIMITS.hint)]), { errors: [], hints: [] });
  const { errors, hints } = judge("demo", [sight(LIMITS.hint + 1)]);
  assert.deepEqual([errors, hints.length], [[], 1]);
  assert.match(hints[0], /^demo, saal, standard, Stand 1: [\d.]+1 Dreiecke, ab [\d.]+ wird es eng/);
});

test("FA-E-45: Der Schritt meldet eine Zählung, die nicht zum gezeichneten Bild passt, und einen Rundgang ohne Blicke", () => {
  const run = (sights) => checkSights("demo", { sights, errors: [], fine: {} }).errors;
  assert.deepEqual(run([sight(1000, { drawn: 1000 }), sight(1000, { drawn: 1010 })]), []);
  assert.match(run([sight(1000, { drawn: 1000 }), sight(1000, { drawn: 1100 })]).join(), /an 1 von 2 Blicken nicht mit dem Bild überein, zuerst saal, standard: gezählt 1000, gezeichnet 1100/);
  assert.match(run([]).join(), /Die Gegenprobe mit der Grenze 1 fällt nicht auf/);
});

test("FA-E-45: Je Raum zählt der Blick mit den meisten Dreiecken, jeder Raum für sich", () => {
  const all = [sight(3), sight(2_500_000, { view: "links" }), sight(2_400_000), sight(7, { room: "zimmer" })];
  assert.deepEqual(worstPerRoom(all).map((s) => [s.room, s.total]), [["saal", 2_500_000], ["zimmer", 7]]);
  assert.equal(judge("demo", all).errors.length, 1);
  assert.equal(judge("demo", all, { error: 1, hint: 1 }).errors.length, 2);
});

test("FA-E-45: Die Zeile je Raum nennt Figuren, Schatten und feine Figuren getrennt", () => {
  const s = sight(1_234_000, { figures: 200_000, shadows: 90_000 });
  assert.equal(summary(s), "saal 1,23 Mio. (Figuren 0,20 Mio., Schatten zusätzlich 0,09 Mio.)");
  assert.match(summary(s, 1_500_000), /, mit feinen Figuren 1,50 Mio\.\)$/);
});

test("FA-E-45: Gezählt wird jeder Raum aller Spiele, in jedem Stand des Lösungswegs und aus jeder Kamera seiner Dateien", () => {
  const games = gameDirs(ROOT);
  assert.deepEqual(games.map((g) => g.id), ["demo", "hauptspiel", "kapitel1", "kapitel2", "kapitel3"]);
  for (const game of games) {
    const loaded = loadGame(game), states = statesOf(loaded);
    assert.deepEqual([...states.keys()].sort(), [...loaded.content.rooms.keys()].sort(), game.id);
    // Räume des Grundspiels einer Schicht zählen mit ihm (sceneTour.mjs).
    for (const [room, list] of [...states].filter(([id]) => loaded.own.has(id))) {
      const world = loaded.worlds.get(room), names = viewsOf(world, loaded.content.rooms.get(room).def).map((v) => v.name);
      assert.ok(list.length > 1, `${room}: der Lösungsweg kommt vorbei`);
      assert.ok(names[0].startsWith("standard"), room);
      for (const camera of Object.keys(world.cameras)) assert.ok(camera === "standard" || names.includes(`cameras.${camera}`), `${room}: ${camera}`);
      assert.equal(new Set(names).size, names.length, `${room}: Jede Ansicht hat ihren Namen`);
      for (const scene of Object.keys(world.scenes ?? {})) assert.ok(names.some((n) => n.startsWith(`scenes.${scene}.`)) || !JSON.stringify(world.scenes[scene]).includes('"target"'), `${room}: ${scene}`);
    }
  }
});

test("FA-E-45: Der Saal zählt bei jedem Stand der Sonne, von der Prüfung bis zur Dämmerung", () => {
  const flags = statesOf(loadGame(gameDirs(ROOT).find((g) => g.id === "hauptspiel"))).get("pruefungssaal").map((s) => s.flags);
  for (const flag of ["pruefung.begonnen", "pruefung.kupfer.getrennt", "pruefung.bestanden"]) {
    assert.ok(flags.some((f) => f.includes(flag)), flag);
    assert.ok(flags.some((f) => !f.includes(flag)), `ohne ${flag}`);
  }
});

test("FA-E-52: In einer Schicht zählt kein Stand vor ihrem Flag, Räume abseits des Lösungswegs haben ihren Anfang", () => {
  const loaded = loadGame(gameDirs(ROOT).find((g) => g.id === "kapitel1")), { since, start } = loaded.layer, states = statesOf(loaded);
  assert.deepEqual([...states].filter(([, list]) => list.some((s) => !s.flags.includes(since))).map(([room]) => room), []);
  assert.deepEqual(states.get("vorplatz"), [{ flags: [...start.flags, since], items: start.inventory.map((i) => i.item) }]);
});

test("FA-E-65: Wartet der Lösungsweg auf eine Sanduhr, zählt auch der Stand nach ihrem Ablauf", () => {
  const loaded = loadGame(gameDirs(ROOT).find((g) => g.id === "demo")), start = [{ do: "exit", target: "hotspot-tuer-werkstatt" }, { do: "interact", target: "hotspot-schild-dinge", verb: "use" }];
  const flagsAfter = (...more) => statesOf({ ...loaded, files: { [WALKTHROUGH_FILE]: { schemaVersion: 1, steps: [...start, ...more] } } }).get("werkstatt").at(-1).flags.filter((f) => f === "clock.schild.10");
  assert.deepEqual([flagsAfter(), flagsAfter({ do: "wait", ms: 11_000 })], [[], ["clock.schild.10"]]);
});

test("FA-E-45: Ein Stand heißt nach dem, was sich gegenüber dem davor geändert hat", () => {
  const states = [{ flags: [], items: [] }, { flags: ["a", "b", "c", "d"], items: ["box"] }, { flags: ["a", "b", "c", "d", "e"], items: [] }];
  assert.deepEqual(states.map((_, i) => stateName(states, i)), ["Stand 1 (Anfang)", "Stand 2 (a, b, c und 2 weitere)", "Stand 3 (e, ohne box)"]);
});

test("FA-E-45: Eine Fahrt zählt an ihren Punkten und dazwischen", () => {
  const look = (x) => ({ position: [x, 1, 5], target: [x, 1, 0], fov: 30 }), def = { walkable: { outer: [[0, 0], [100, 100]] } };
  const views = viewsOf({ cameras: {}, scenes: { gang: { shots: [{ path: [look(0), look(4)] }] } } }, def).filter((v) => v.name.startsWith("scenes"));
  assert.deepEqual(views.map((v) => [v.name, v.position[0]]), [["scenes.gang.shots.0.path.0", 0], ["scenes.gang.shots.0.path.0.5", 2], ["scenes.gang.shots.0.path.1", 4]]);
});

test("FA-E-45: Die Doku nennt dieselben Zahlen wie die Prüfung", () => {
  const text = fs.readFileSync(path.join(ROOT, "docs/vertrag/leistung.md"), "utf8"), millions = (n) => `${(n / 1e6).toLocaleString("de-DE", { minimumFractionDigits: 1 })} Mio.`;
  for (const n of Object.values(LIMITS)) assert.ok(text.includes(millions(n)), millions(n));
});
