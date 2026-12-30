// Die Prüfschritte an einem Spiel neben der Demo, in einem Temp-Ordner: ein Zimmer mit einem Schalter, der das Spiel beendet.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../lib/alias.mjs";
import { lightKey } from "../licht/key.mjs";
import { copyFigures } from "../spielfiguren.mjs";
import { gameNamed } from "../lib/games.mjs";
import { allRooms, roomTriangles } from "./steps/assets.mjs";
import inhalt from "./steps/inhalt.mjs";
import licht from "./steps/licht.mjs";
import room3d from "./steps/room3d.mjs";
import schaerfe from "./steps/schaerfe.mjs";

const CONTENT = "hauptspiel/content", ZIMMER = `${CONTENT}/rooms/zimmer/room.json`, BASE = "hauptspiel/world3d/zimmer/base.json", WAY = `${CONTENT}/walkthrough.json`;
const at = { x: 900, y: 800 }, clip = { loop: true, duration: 2, views: {} };
const FILES = {
  [`${CONTENT}/game.json`]: { schemaVersion: 1, title: "Probe", startRoom: "zimmer", startSpawn: "start", player: "gast", defaults: { look: "Nichts.", useItem: "Nein.", give: "Nein.", combine: "Nein." }, text: { minMs: 100, msPerChar: 1 } },
  [ZIMMER]: { schemaVersion: 1, id: "zimmer", name: "Zimmer", walkable: { outer: [[100, 600], [1800, 600], [1800, 1000], [100, 1000]] }, depth: { far: { y: 600, scale: 1 }, near: { y: 1000, scale: 1 } }, spawns: { start: { ...at, facing: "front" } }, hotspots: { "hotspot-schalter": { name: "Schalter", walkTo: at, verbs: { look: [{ type: "say", text: "Ein Schalter." }], use: [{ type: "endGame" }] } } } },
  [WAY]: { schemaVersion: 1, steps: [{ do: "interact", target: "hotspot-schalter", verb: "use" }] },
  [BASE]: { schemaVersion: 1, id: "zimmer", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, cameras: { standard: { position: [4, 2, 9], target: [4, 1, 1], fov: 34 } }, assets: [{ id: "zimmer-huelle", at: [0, 0], grey: [{ box: [0.2, 0.2, 0.1], at: [1, 1.2, 0.05], hotspot: "hotspot-schalter" }] }], hotspots: { "hotspot-schalter": { node: "hotspot:hotspot-schalter" } } },
  // So legt der Figurenimport eine gelieferte Figur ab.
  "assets-src/gast/inhalt/character.json": { schemaVersion: 1, id: "gast", name: "Gast", height: 350, speed: 200, textColor: "#ffffff", pivots: { side: {}, front: {}, back: {} } },
  "assets-src/gast/inhalt/animations.json": { idle: clip, walk: clip, talk: clip },
};

function project(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "spiel-")), full = (file) => path.join(root, file);
  t.after(() => fs.rmSync(root, { recursive: true }));
  const write = (file, json) => { fs.mkdirSync(path.dirname(full(file)), { recursive: true }); fs.writeFileSync(full(file), JSON.stringify(json)); };
  /** Schreibt die Datei mit einer Änderung neu. */
  const edit = (file, change) => { const json = JSON.parse(fs.readFileSync(full(file), "utf8")); change(json); write(file, json); };
  const fill = () => { for (const [file, json] of Object.entries(FILES)) write(file, json); copyFigures(root, gameNamed("hauptspiel"), ["gast"]); };
  fs.mkdirSync(full("world3d"));
  return { root, full, write, edit, fill, codes: async (step) => (await step.run({ root })).errors.map((e) => /\(([a-z0-9.-]+)\)$/.exec(e)?.[1]) };
}

test("FA-E-39: ohne Ordner meldet der Schritt „inhalt“ sichtbar, dass er das Spiel überspringt", (t) => {
  assert.deepEqual(inhalt.run({ root: project(t).root }), { errors: [], warnings: [], info: "hauptspiel: übersprungen (Ordner fehlt) | kapitel1: übersprungen (Ordner fehlt) | kapitel2: übersprungen (Ordner fehlt) | kapitel3: übersprungen (Ordner fehlt)" });
});

test("FA-E-39: ein Spiel nur aus JSON besteht Inhalt, Räume und Licht", async (t) => {
  const { root, fill } = project(t);
  fill();
  assert.deepEqual(inhalt.run({ root }), { errors: [], warnings: [], info: "hauptspiel: 1 Räume, 1 Figuren, Lösungsweg mit 1 Schritten | kapitel1: übersprungen (Ordner fehlt) | kapitel2: übersprungen (Ordner fehlt) | kapitel3: übersprungen (Ordner fehlt)" });
  const { errors, info } = room3d.run({ root });
  assert.deepEqual([errors, info], [[], "0 Räume, 0 Dateien, hauptspiel: 1 Räume, 1 Dateien, 0 Asset-Berichte"]);
  assert.deepEqual((await licht.run({ root })).errors, []);
});

test("FA-E-39: Fehler im Inhalt nennen Spiel, Datei und Code", async (t) => {
  const { root, fill, edit, codes } = project(t);
  fill();
  edit(ZIMMER, (r) => { r.hotspots["hotspot-schalter"].verbs.use = [{ type: "changeRoom", room: "keller", spawn: "start" }]; });
  assert.deepEqual(await codes(inhalt), ["content.ref-missing"]);
  assert.match(inhalt.run({ root }).errors[0], /^hauptspiel: content\/rooms\/zimmer\/room\.json: /);
});

test("FA-E-39: ein Lösungsweg, der nicht zum Ende führt, ist ein Fehler, ein fehlender eine Warnung", async (t) => {
  const { root, full, fill, edit, codes } = project(t);
  fill();
  edit(WAY, (w) => { w.steps[0].verb = "look"; });
  assert.deepEqual(await codes(inhalt), ["walkthrough.unsolvable"]);
  fs.rmSync(full(WAY));
  const { errors, warnings } = inhalt.run({ root });
  assert.deepEqual([errors, warnings.length], [[], 1]);
  assert.match(warnings[0], /^hauptspiel: content\/walkthrough\.json fehlt noch.*\(walkthrough\.missing\)$/);
});

test("FA-E-39: der Schritt „room3d“ prüft auch das andere Spiel und meldet dieselbe Raum-ID in beiden", async (t) => {
  const { root, fill, edit, write, codes } = project(t);
  fill();
  edit(BASE, (b) => { b.hotspots = {}; });
  assert.deepEqual(await codes(room3d), ["room3d.hotspot-missing"]);
  assert.match(room3d.run({ root }).errors[0], /^hauptspiel: world3d\/zimmer\/base\.json/);
  write(BASE, FILES[BASE]);
  write("world3d/zimmer/base.json", FILES[BASE]);
  write("content3d/rooms/zimmer/room.json", FILES[ZIMMER]);
  assert.deepEqual(await codes(room3d), ["game.room-duplicate"]);
});

test("FA-E-39: ein Raumordner ohne base.json oder mit unbekanntem Namen ist ein Fehler", async (t) => {
  const { root, full, fill, write, codes } = project(t);
  fill();
  write("hauptspiel/world3d/zimmr/kessel.json", { schemaVersion: 1 });
  assert.deepEqual(await codes(room3d), ["room3d.base-missing"]);
  assert.match(room3d.run({ root }).errors[0], /„zimmr“ fehlt base\.json.*Meintest du „zimmer“/);
  write("hauptspiel/world3d/zimmr/base.json", { ...FILES[BASE], id: "zimmr" });
  assert.deepEqual(await codes(room3d), ["room3d.room-unknown"]);
  fs.rmSync(full("hauptspiel/world3d"), { recursive: true });
  assert.deepEqual(await codes(room3d), ["room3d.base-missing"]);
});

test("FA-E-39, FA-E-35: eigene Figuren und Nachtbilder eines Spiels müssen zum selben Schema passen wie der Vorrat", async (t) => {
  const { root, fill, write, codes } = project(t), vita = JSON.parse(fs.readFileSync(path.join(ROOT, "world3d/figuren/vita.json"), "utf8")), FIGURE = "hauptspiel/world3d/figuren/vita.json";
  fill();
  // Der Vorrat selbst zählt hier nicht, ihn prüft der Schritt `figuren`.
  write("world3d/figuren/vita.json", { id: "vita" });
  write(FIGURE, vita);
  assert.deepEqual(await codes(inhalt), []);
  write(FIGURE, { ...vita, hoehe: 2 });
  assert.deepEqual(await codes(inhalt), ["room3d.invalid"]);
  assert.match(inhalt.run({ root }).errors[0], /^hauptspiel: world3d\/figuren\/vita\.json/);
  write(FIGURE, { ...vita, id: "vitta" });
  assert.deepEqual(await codes(inhalt), ["room3d.id-mismatch"]);
  write(FIGURE, vita);
  write("hauptspiel/world3d/figurenlook/stufen.json", {});
  write("hauptspiel/world3d/figurenlook/stufe.json", {});
  assert.ok((await codes(inhalt)).includes("figure.look-unknown"));
  assert.ok((await codes(inhalt)).length > 1);
  write("hauptspiel/world3d/effekte/stimmung.json", {});
  assert.deepEqual(await codes(room3d), ["effects.file-unknown"]);
});

test("FA-E-39, FA-E-32: die Dreiecke je Raum nennen auch Räume des anderen Spiels", (t) => {
  const { root, fill } = project(t);
  fill();
  assert.deepEqual(roomTriangles(allRooms(root), new Map([["zimmer-huelle", 120]])), ["zimmer 120"]);
});

test("FA-E-39, FA-E-34: der Schritt „licht“ prüft auch Räume des anderen Spiels", async (t) => {
  const { root, fill, write, codes } = project(t);
  fill();
  for (const file of ["src/render/baked/lightFile.ts", "src/render/baked/codec.ts", "src/features/light/values.ts", "tools/licht/bake.ts"]) write(file, "");
  write("hauptspiel/world3d/zimmer/lights.json", { lights: {} });
  assert.deepEqual(await codes(licht), ["light.missing"]);
  write("assets-out/licht/zimmer.bin", "");
  write("assets-out/licht/zimmer.json", { stand: lightKey("zimmer", { root, world: "hauptspiel/world3d" }) });
  assert.deepEqual(await codes(licht), []);
  write("hauptspiel/world3d/zimmer/lights.json", { lights: { kerze: {} } });
  assert.deepEqual(await codes(licht), ["light.stale"]);
});

test("FA-E-31, FA-E-34: ein LFS-Verweis statt der Lichtdatei ist auf dem Rechner ein Fehler, in der CI nur eine Angabe", async (t) => {
  const { root, full, fill, write } = project(t);
  fill();
  write("hauptspiel/world3d/zimmer/lights.json", { schemaVersion: 1 });
  for (const file of ["src/render/baked/lightFile.ts", "src/render/baked/codec.ts", "src/features/light/values.ts", "tools/licht/bake.ts"]) write(file, "");
  write("assets-out/licht/zimmer.json", { stand: lightKey("zimmer", { root, world: "hauptspiel/world3d" }) });
  fs.writeFileSync(full("assets-out/licht/zimmer.bin"), `version https://git-lfs.github.com/spec/v1\noid sha256:${"a".repeat(64)}\nsize 5000\n`);
  const { errors } = await licht.run({ root, ci: false });
  assert.equal(errors.length, 1);
  assert.match(errors[0], /git lfs checkout assets-out\/licht\/zimmer\.bin.*\(light\.pointer\)$/);
  assert.deepEqual(await licht.run({ root, ci: true }), { errors: [], info: "1 von 1 Räumen aktuell, 1 davon nur als Verweis von Git LFS" });
  fs.writeFileSync(full("assets-out/licht/zimmer.bin"), "Licht");
  assert.deepEqual(await licht.run({ root, ci: false }), { errors: [], info: "1 von 1 Räumen aktuell" });
});

test("FA-E-39, FA-E-32: der Schritt „schaerfe“ misst auch Räume des anderen Spiels", (t) => {
  const { root, full, fill } = project(t), surfaces = () => Number(/^(\d+) Flächen/.exec(schaerfe.run({ root }).info)[1]);
  fill();
  assert.equal(surfaces(), 0);
  fs.mkdirSync(full("assets-out"));
  fs.copyFileSync(path.join(ROOT, "assets-out/werkbank.glb"), full("assets-out/zimmer-huelle.glb"));
  assert.ok(surfaces() > 0);
});

test("FA-E-39, FA-E-35: Figuren im Spiel müssen ihrer Quelle entsprechen, der Kopierschritt zieht sie nach", async (t) => {
  const { root, full, fill, edit, write, codes } = project(t), game = gameNamed("hauptspiel"), copy = `${CONTENT}/characters/gast/character.json`;
  fill();
  edit("assets-src/gast/inhalt/character.json", (c) => { c.speed = 180; });
  assert.deepEqual(await codes(inhalt), ["game.figure-stale"]);
  assert.match(inhalt.run({ root }).errors[0], /Ändern nur in assets-src\/gast\/inhalt\. .*npm run spiel:figuren -- hauptspiel/);
  // FA-E-35: Bei einer gelieferten Figur überschreibt der Import `inhalt/`, der Rat nennt deshalb anpassung.json
  write("assets-src/gast/quelle/steckbrief.json", {});
  assert.match(inhalt.run({ root }).errors[0], /Ändern nur in assets-src\/gast\/anpassung\.json, danach npm run figur -- assets-src\/gast\. .*npm run spiel:figuren -- hauptspiel/);
  fs.rmSync(full("assets-src/gast/quelle"), { recursive: true });
  assert.deepEqual(copyFigures(root, game, []), [copy]);
  assert.deepEqual([await codes(inhalt), copyFigures(root, game, [])], [[], []]);
  // Zeilenenden sind kein Unterschied, eine fehlende Datei schon.
  fs.writeFileSync(full("assets-src/gast/inhalt/character.json"), "{\n}");
  fs.writeFileSync(full(copy), "{\r\n}");
  assert.deepEqual(copyFigures(root, game, []), []);
  fs.rmSync(full(`${CONTENT}/characters/gast/animations.json`));
  assert.deepEqual(copyFigures(root, game, []), [`${CONTENT}/characters/gast/animations.json`]);
  // Ohne Quelle pflegt das Spiel seine Figur selbst.
  write(`${CONTENT}/characters/eigene/character.json`, {});
  assert.deepEqual(copyFigures(root, game, []), []);
});

test("FA-E-39: Vita kommt aus dem Inhalt der Demo, solange sie keine gelieferte Figur ist", (t) => {
  const { root, full, write } = project(t), game = gameNamed("hauptspiel"), read = () => fs.readFileSync(full(`${CONTENT}/characters/vita/character.json`), "utf8");
  for (const file of ["character.json", "animations.json"]) write(`content3d/characters/vita/${file}`, { aus: "Demo" });
  assert.equal(copyFigures(root, game, ["vita"]).length, 2);
  assert.equal(read(), '{"aus":"Demo"}');
  for (const file of ["character.json", "animations.json"]) write(`assets-src/vita/inhalt/${file}`, { aus: "Lieferung" });
  assert.equal(copyFigures(root, game, []).length, 2);
  assert.equal(read(), '{"aus":"Lieferung"}');
});

test("FA-E-39: Kopieren bricht bei unbekannter Figur, unvollständiger Quelle und in die Demo ab", (t) => {
  const { root, write } = project(t), game = gameNamed("hauptspiel");
  assert.throws(() => copyFigures(root, game, ["niemand"]), /game\.figure-unknown: Für niemand/);
  write("assets-src/halb/inhalt/character.json", {});
  assert.throws(() => copyFigures(root, game, ["halb"]), /game\.figure-unknown: assets-src\/halb\/inhalt\/animations\.json fehlt/);
  assert.throws(() => copyFigures(root, gameNamed("demo"), ["halb"]), /game\.derived/);
});
