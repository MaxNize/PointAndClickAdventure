// Eine kleine Schicht über dem echten Hauptspiel, von der Platte geladen wie jedes Spiel (tools/lib/games.mjs, `over`). Dazu der
// Anfang von Kapitel 1. Was in seinen Räumen klingt, steht in kapitel1Signale.test.ts.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test, { type TestContext } from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { snapshotState } from "@engine/core/runtime/state.ts";
import { evalCondition } from "@engine/core/state/conditions.ts";
import { DEFAULTS, playWalkthrough, settle } from "../../../tools/content/demoPlay.mjs";
import { readContent } from "../../../tools/content/readContent.mjs";
import { ROOT } from "../../tools/lib/alias.mjs";
import { GAMES } from "../../tools/lib/games.mjs";
import { lightKey } from "../../tools/licht/key.mjs";
import { loadGame } from "./loadGame.ts";
import { checkGrey } from "./greyChecks.ts";
import { checkRoom } from "./roomChecks.ts";

const PROLOG = GAMES.hauptspiel, SINCE = "probe.begonnen", GAME = "content/game.json", WAY = "content/walkthrough.json";
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, PROLOG.content, file), "utf8")) as object;
const say = (text: string) => ({ type: "say", text });

/** Eigener Raum, dazu das Zimmer mit einer Waage unter dem Fenster */
function probe(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "schicht-")), write = (file: string, json: unknown) => { const full = path.join(root, file); fs.mkdirSync(path.dirname(full), { recursive: true }); fs.writeFileSync(full, JSON.stringify(json)); };
  t.after(() => fs.rmSync(root, { recursive: true }));
  write("schicht.json", { schemaVersion: 1, since: SINCE, start: { flags: ["prolog.ende"], inventory: [{ item: "bindeleim", count: 1 }] } });
  write("content/game.json", { ...read("game.json"), startRoom: "probe-flur" });
  write("content/rooms/probe-flur/room.json", { ...read("rooms/zimmer/room.json"), id: "probe-flur", hotspots: {}, characters: [], parts: {}, onEnter: [{ type: "setFlag", flag: "probe.waage" }] });
  write("content/rooms/zimmer/room.json", {
    schemaVersion: 1, id: "zimmer", parts: { waage: { visibleIf: { flag: "probe.waage" } } },
    hotspots: { "hotspot-tuer-korridor": { verbs: { look: [say("Nicht jetzt.")] }, exit: { else: [say("Nicht jetzt.")] } }, "hotspot-waage": { name: "Waage", walkTo: { x: 850, y: 285 }, verbs: { look: [say("Eine Waage.")] } } },
  });
  write("world3d/probe-flur/base.json", { schemaVersion: 1, id: "probe-flur", frame: { position: [90, 0, 0], rotationY: 0, height: 3 }, assets: [{ id: "probe-kiste", grey: [{ box: [1, 1, 1], at: [0, 0.5, 0] }] }], cameras: { standard: { position: [3, 2, 8], target: [3, 1, 0], fov: 34 } } });
  write("world3d/zimmer/beigabe.json", { schemaVersion: 1, assets: [{ id: "probe-waage", at: [850, 150], grey: [{ box: [0.36, 0.75, 0.36], at: [0, 0.375, 0], hotspot: "hotspot-waage", part: "waage" }] }], hotspots: { "hotspot-waage": { node: "hotspot:hotspot-waage" } },
    motions: { "probe-kippt": { type: "pose", node: "pivot:probe-balken", a: {}, b: { rz: 9 }, hz: 1, damping: 0.3 } }, parts: { waage: { drives: [{ do: "show", node: "part:probe-waage" }, { do: "pose", motion: "probe-kippt" }] } } });
  return { write, dirs: { content: path.join(root, "content"), world: path.join(root, "world3d"), over: "hauptspiel" } };
}

test("FA-E-52: Demo und Hauptspiel laden genau die Dateien ihrer Ordner", () => {
  for (const { content, world } of [GAMES.demo, PROLOG]) {
    const game = loadGame({ content, world }), files = fs.readdirSync(path.join(ROOT, world), { recursive: true }).map((f) => `world3d/${String(f).replaceAll("\\", "/")}`).filter((f) => f.endsWith(".json")).sort();
    assert.deepEqual([Object.keys(game.world.ownFiles).sort(), [...game.own].sort(), game.world.extras.size], [files, [...game.worlds.keys()].sort(), 0]);
    for (const [file, json] of Object.entries(readContent(path.join(ROOT, content)).files)) if (!file.endsWith("animations.json")) assert.deepEqual(game.files[file], json, file);
  }
  assert.deepEqual([GAMES.demo.over, PROLOG.over], [undefined, undefined], "sie sind keine Schicht");
});

test("FA-E-69: Endet das Grundspiel mit einem Zähler, lädt die Schicht samt dessen Stand ohne Fehler", (t) => {
  const { write, dirs } = probe(t);
  write("schicht.json", { schemaVersion: 1, since: SINCE, start: { flags: ["prolog.ende", "counter.probe.1"], inventory: [] } });
  assert.deepEqual(loadGame(dirs).errors, []);
});

test("FA-E-52: Eine Schicht über dem Hauptspiel lädt ohne Fehler, seine Räume bleiben seine", (t) => {
  const { dirs } = probe(t), game = loadGame(dirs), prolog = loadGame(PROLOG);
  assert.deepEqual([game.errors, game.issues, game.world.issues], [[], [], []]);
  assert.deepEqual([[...game.own], [...game.worlds.keys()].sort()], [["probe-flur"], [...prolog.worlds.keys(), "probe-flur"].sort()]);
  assert.deepEqual([...game.world.extras.keys()], ["zimmer"]);
  // Räume ohne Ergänzung sind Datei für Datei dieselben, auch der Vorrat.
  for (const [file, json] of Object.entries(prolog.world.files)) if (file !== "world3d/zimmer/base.json") assert.deepEqual(game.world.files[file], json, file);
  for (const [file, json] of Object.entries(prolog.files)) if (![GAME, WAY].includes(file) && !file.startsWith("content/rooms/zimmer/")) assert.deepEqual(game.files[file], json, file);
  const composed = game.rooms.get("zimmer")!, { def } = game.content.rooms.get("zimmer")!;
  assert.deepEqual([...checkRoom(composed, def), ...checkGrey(composed, def)].filter((i) => i.level === "error"), []);
});

test("FA-E-52: Der Prolog spielt sich unter einer Schicht bis zum selben Endstand", (t) => {
  const { dirs } = probe(t), plain = loadGame(PROLOG).files, { files } = loadGame(dirs);
  const [alone, under] = [plain, { ...files, [GAME]: plain[GAME] }].map((all) => playWalkthrough(all, plain[WAY]));
  assert.deepEqual([under!.failure, under!.errors, under!.ended], [undefined, [], true]);
  assert.deepEqual(under!.state, alone!.state);
});

test("FA-E-53: Beigaben stehen im Raum und ändern den Lichtschlüssel nicht", (t) => {
  const before = lightKey("zimmer", { world: PROLOG.world }), { dirs, write } = probe(t), ids = () => loadGame(dirs).worlds.get("zimmer")!.assets.map((a) => a.id);
  assert.ok(ids().includes("probe-waage"));
  assert.ok(loadGame(dirs).worlds.get("zimmer")!.motions["probe-kippt"], "auch ihre Bewegungen kommen an");
  assert.ok(!loadGame(PROLOG).worlds.get("zimmer")!.assets.some((a) => a.id === "probe-waage"));
  assert.equal(lightKey("zimmer", { world: PROLOG.world }), before);
  // Gegenprobe: Im Ordner des Prologs wäre dieselbe Datei Teil des Schlüssels.
  fs.cpSync(path.join(ROOT, PROLOG.world, "zimmer"), path.join(dirs.world, "../kopie/zimmer"), { recursive: true });
  const copy = () => lightKey("zimmer", { world: path.join(dirs.world, "../kopie") });
  assert.equal(copy(), before);
  write("kopie/zimmer/beigabe.json", { schemaVersion: 1 });
  assert.notEqual(copy(), before);
});

test("FA-E-87: Ein neu gesetztes Signal ändert den Lichtschlüssel nicht, davor gilt es wie im Prolog", (t) => {
  const { dirs, write } = probe(t), key = () => lightKey("zimmer", { world: PROLOG.world }), before = key(), evening = () => loadGame(dirs).worlds.get("zimmer")!.signals.abend!;
  const old = evening();
  write("world3d/zimmer/effekte.json", { schemaVersion: 1, inheritedSignals: { abend: { when: { flag: "probe.waage" } } } });
  const game = loadGame(dirs), { when, drives } = evening(), on = (...flags: string[]) => evalCondition(when, { flags: new Set(flags), inventory: new Map() });
  assert.deepEqual([game.errors, game.issues, game.world.issues, drives], [[], [], [], old.drives]);
  assert.deepEqual([on(), on("tag.abend"), on(SINCE, "tag.abend"), on(SINCE, "probe.waage")], [false, true, false, true]);
  assert.equal(key(), before);
});

test("FA-E-52: Ohne schicht.json lädt nur die Schicht, mit Fehler", (t) => {
  const { dirs } = probe(t);
  fs.rmSync(path.join(dirs.content, "../schicht.json"));
  assert.ok(loadGame(dirs).errors.some((e) => e.code === "layer.invalid" && e.file === "schicht.json"));
});

test("FA-E-52: Der Prolog spielt sich auch unter Kapitel 1 bis zum selben Endstand", () => {
  const plain = loadGame(PROLOG).files, { files } = loadGame(GAMES.kapitel1);
  const [alone, under] = [plain, { ...files, [GAME]: plain[GAME] }].map((all) => playWalkthrough(all, plain[WAY]));
  assert.deepEqual([under!.failure, under!.errors, under!.ended], [undefined, [], true]);
  assert.deepEqual(under!.state, alone!.state);
});

test("FA-E-54: Kapitel 1 beginnt mit dem Endstand des Prologs", () => {
  const plain = loadGame(PROLOG).files, { flags, inventory } = playWalkthrough(plain, plain[WAY]).state!, { content, layer } = loadGame(GAMES.kapitel1), { since, start } = layer!;
  assert.deepEqual([[...start.flags].sort(), Object.fromEntries(start.inventory.map((i) => [i.item, i.count]))], [[...flags].sort(), inventory], "schicht.json nennt genau den Endstand");
  // Und das Kapitel setzt ihn auch: In dem Augenblick, in dem sein Flag dazukommt, gilt nichts anderes.
  const runtime = createRuntime(content, { room: content.game!.startRoom, spawn: content.game!.startSpawn }), begun: Array<ReturnType<typeof snapshotState>> = [];
  runtime.events.on("flagChanged", ({ flag }) => { if (flag === since) begun.push(snapshotState(runtime.state)); });
  runtime.start();
  assert.deepEqual(begun.map((s) => [[...s.flags].sort(), s.inventory]), [[[...flags, since].sort(), inventory]]);
});

test("FA-E-54: Danach ist es Tag, der Splitter liegt einmal im Inventar, auch wenn ihn ein alter Prolog nicht gab", () => {
  const { content, layer } = loadGame(GAMES.kapitel1), { flags, inventory } = layer!.start, begin = (from?: { items: string[] }) => {
    const runtime = createRuntime(content, { room: content.game!.startRoom, spawn: content.game!.startSpawn });
    // Aus dem Prolog kommt man mit dessen Stand und dem Flag der Schicht.
    if (from) runtime.runEffects([...[...flags, layer!.since].map((flag) => ({ type: "setFlag" as const, flag })), ...from.items.map((item) => ({ type: "addItem" as const, item }))]);
    runtime.start();
    assert.ok(settle(runtime, DEFAULTS));
    return snapshotState(runtime.state);
  };
  const over = ["prolog.ende", "tag.abend", "zimmer.lampe-aus"], { flags: now, inventory: bag } = begin();
  assert.deepEqual([...now].sort(), [...flags.filter((f) => !over.includes(f)), layer!.since, "lehrgang.betreten", "zeit.s1w1"].sort());
  assert.deepEqual(bag, Object.fromEntries(inventory.map((i) => [i.item, i.count])));
  assert.deepEqual([["splitter"], []].map((items) => begin({ items }).inventory), [{ splitter: 1 }, { splitter: 1 }], "mit Splitter und aus einem alten Spielstand ohne");
});

test("FA-E-52: Jeder Raum des Prologs, in den Kapitel 1 führt, hat eine Ergänzung", () => {
  // Ohne sie gälten dort weiter die Einträge des Prologs, auch sein `onEnter`: Er gäbe einen verbrauchten Splitter zurück.
  const { content, own, world } = loadGame(GAMES.kapitel1), extended = readContent(path.join(ROOT, GAMES.kapitel1.content)).files, reached = new Set(own);
  for (const id of reached) for (const { exit } of Object.values(content.rooms.get(id)!.def.hotspots ?? {})) if (exit) reached.add(exit.room);
  for (const id of reached) for (const to of Object.keys(content.rooms.has(id) ? ((world.files[`world3d/${id}/base.json`] as { passages?: object }).passages ?? {}) : {})) reached.add(to);
  assert.deepEqual([...reached].filter((id) => !(`content/rooms/${id}/room.json` in extended)), []);
});

test("FA-E-52: Aus jedem Raum des Prologs, den Kapitel 1 ergänzt, führt am Tag ein Ausgang hinaus", () => {
  // Hotspots, die eine Ergänzung nicht nennt, verschwinden mit dem Flag, auch Türen.
  const { content, own, layer } = loadGame(GAMES.kapitel1), files = Object.keys(readContent(path.join(ROOT, GAMES.kapitel1.content)).files), state = { flags: new Set([layer!.since]), inventory: new Map<string, number>() };
  const extended = files.flatMap((file) => /^content\/rooms\/([^/]+)\/room\.json$/.exec(file)?.[1] ?? []).filter((id) => !own.has(id));
  assert.ok(extended.length >= 3, "Zimmer, Korridor, Prüfungssaal");
  const open = (id: string) => Object.values(content.rooms.get(id)!.def.hotspots ?? {}).filter(({ exit, visibleIf }) => exit && [visibleIf, exit.if].every((c) => c === undefined || evalCondition(c, state)));
  assert.deepEqual(extended.filter((id) => open(id).length === 0), []);
});

test("FA-E-54: Aus dem Prolog muss das Flag vor dem Raumwechsel gesetzt sein, sonst liegt sein Endstand doppelt im Inventar", () => {
  const { content, layer } = loadGame(GAMES.kapitel1), { since, start } = layer!, { startRoom, startSpawn } = content.game!;
  const bag = (before: string[]) => {
    const runtime = createRuntime(content, { room: "zimmer", spawn: Object.keys(content.rooms.get("zimmer")!.def.spawns)[0]! });
    runtime.runEffects([...[...start.flags, ...before].map((flag) => ({ type: "setFlag" as const, flag })), ...start.inventory.flatMap(({ item, count }) => Array.from({ length: count }, () => ({ type: "addItem" as const, item })))]);
    runtime.runEffects([{ type: "changeRoom", room: startRoom, spawn: startSpawn }]);
    assert.ok(settle(runtime, DEFAULTS));
    return snapshotState(runtime.state).inventory;
  };
  const times = (n: number) => Object.fromEntries(start.inventory.map(({ item, count }) => [item, n * count]));
  assert.deepEqual([bag([since]), bag([])], [times(1), times(2)]);
});
