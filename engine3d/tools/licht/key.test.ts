import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import step from "../check/steps/licht.mjs";
import { DRAFT_RAYS, lightKey } from "./key.mjs";

const ROOMS = { keller: ["fass", "lampe"], turm: ["glocke", "lampe"] };

/** Kleines Projekt mit zwei Räumen, deren Licht gerade gerechnet wurde. Das Asset `lampe` steht in beiden. */
function project(t: TestContext) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "licht-"));
  t.after(() => fs.rmSync(root, { recursive: true }));
  const write = (file: string, content: unknown) => { fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); fs.writeFileSync(path.join(root, file), typeof content === "string" ? content : JSON.stringify(content)); };
  for (const f of ["src/render/baked/lightFile.ts", "src/render/baked/codec.ts", "src/features/light/values.ts", "tools/licht/bake.ts"]) write(f, "");
  for (const [room, assets] of Object.entries(ROOMS)) {
    for (const id of assets) write(`assets-out/${id}.glb`, id);
    write(`world3d/${room}/base.json`, { assets: assets.map((id) => ({ id })) });
    write(`world3d/${room}/lights.json`, { lights: { kerze: { intensity: 1 } } });
    write(`world3d/${room}/sounds.json`, { sounds: { tropfen: { gain: 1 } } });
  }
  for (const room of Object.keys(ROOMS)) { write(`assets-out/licht/${room}.bin`, "zahlen"); write(`assets-out/licht/${room}.json`, { stand: lightKey(room, { root }) }); }
  return { root, write, /** Räume, die der Prüfschritt meldet */ reported: async () => (await step.run({ root })).errors.map((e) => e.split(":")[0]) };
}

test("FA-E-34: Lichtdateien, die zu ihrem Raum gehören, meldet der Prüfschritt nicht", async (t) => {
  assert.deepEqual(await project(t).reported(), []);
});

test("FA-E-34: nach Änderung einer Lampe meldet der Prüfschritt genau diesen Raum", async (t) => {
  const { write, reported } = project(t);
  write("world3d/turm/lights.json", { lights: { kerze: { intensity: 2 } } });
  assert.deepEqual(await reported(), ["turm"]);
});

test("FA-E-34: Rolle und Farbwelt einer Lampe ändern den Schlüssel nicht, ihre Farbe und jedes andere Feld schon", async (t) => {
  const { root, write, reported } = project(t), key = () => lightKey("turm", { root }), look = { ambient: { sky: "#94809c", ground: "#5e4a78", intensity: 0.7 } };
  const file = (lamp: object, more: object = {}) => write("world3d/turm/lights.json", { look: { ...look, ...more }, lights: { kerze: { intensity: 1, color: "#ffa050", ...lamp }, mond: { intensity: 2 } } });
  file({});
  const before = key();
  file({ role: "lampe" }, { palette: "vorlage" });
  assert.equal(key(), before);
  for (const change of [{ color: "#c6dcff" }, { layer: "tag" }, { intensity: 1.1 }]) { file({ role: "lampe", ...change }, { palette: "vorlage" }); assert.notEqual(key(), before, JSON.stringify(change)); }
  file({}, { ambient: { ...look.ambient, sky: "#4448c0" } });
  assert.notEqual(key(), before, "das Grundlicht");
  // Räume ohne die neuen Felder haben denselben Schlüssel wie vorher (feste Zahl im letzten Test).
  write("world3d/keller/lights.json", { look: { palette: "vorlage" }, lights: { kerze: { intensity: 1, role: "lampe" } } });
  const own = lightKey("keller", { root });
  write("world3d/keller/lights.json", { look: {}, lights: { kerze: { intensity: 1 } } });
  assert.equal(lightKey("keller", { root }), own);
  assert.deepEqual(await reported(), ["keller", "turm"], "beide haben gegenüber dem Anfang ein „look“ bekommen");
});

test("FA-E-34: nach Änderung einer GLB-Datei meldet der Prüfschritt genau die Räume, in denen das Asset steht", async (t) => {
  const { write, reported } = project(t);
  write("assets-out/fass.glb", "neues Fass");
  assert.deepEqual(await reported(), ["keller"]);
  write("assets-out/lampe.glb", "neue Lampe");
  assert.deepEqual(await reported(), ["keller", "turm"]);
});

test("FA-E-34: nach Änderung eines Klangs meldet der Prüfschritt keinen Raum", async (t) => {
  const { write, reported } = project(t);
  write("world3d/keller/sounds.json", { sounds: { tropfen: { gain: 0.2 } } });
  assert.deepEqual(await reported(), []);
});

test("FA-E-91: der Schlüssel ändert sich mit den Zielen unter „dissolves“, nicht mit Dauer oder Stoff, und ohne Ziel gar nicht", (t) => {
  const { root, write } = project(t), key = (dissolves?: object) => { write("world3d/keller/effekte.json", { schemaVersion: 1, ...(dissolves && { dissolves }) }); return lightKey("keller", { root }); };
  const before = lightKey("keller", { root }), fass = { asset: "fass", to: "staub", from: "oben", sec: 4 }, one = key({ a: fass });
  assert.deepEqual([key(), key({}), key({ a: { actor: "testfigur", to: "staub", from: "oben", sec: 4 } })], [before, before, before]);
  assert.notEqual(one, before);
  assert.equal(key({ b: { ...fass, sec: 9, to: "schlamm" } }), one);
  const lid = { node: "part:deckel", to: "staub", from: "oben", sec: 4 };
  assert.notEqual(key({ a: fass, b: lid }), one);
  assert.equal(key({ a: { actor: "testfigur", leaves: "fass", to: "staub", from: "oben", sec: 4 } }), one, "Was zurückbleibt, zählt wie ein Ziel");
  assert.equal(key({ a: lid, b: fass }), key({ a: fass, b: lid }), "Reihenfolge");
});

test("FA-E-34: base.json zählt als Ganzes: ein neues `fov` der Standardkamera macht das Licht veraltet, cameras.json nicht", async (t) => {
  const { root, write } = project(t), errors = async () => (await step.run({ root })).errors;
  write("world3d/keller/cameras.json", { cameras: { nah: { fov: 20 } } });
  assert.deepEqual(await errors(), []);
  write("world3d/keller/base.json", { assets: ROOMS.keller.map((id) => ({ id })), cameras: { standard: { fov: 30 } } });
  assert.match((await errors()).join(), /^keller: [^,]*\(light\.stale\)$/);
});

test("FA-E-34: emitters.json und Dateien nach Themen zählen zum Licht", async (t) => {
  const { write, reported } = project(t);
  write("world3d/keller/emitters.json", { emitters: {} });
  write("world3d/turm/presse.json", { motions: {} });
  assert.deepEqual(await reported(), ["keller", "turm"]);
});

test("FA-E-34: eine fehlende Lichtdatei meldet der Prüfschritt", async (t) => {
  const { root, reported } = project(t);
  fs.rmSync(path.join(root, "assets-out/licht/keller.bin"));
  assert.deepEqual(await reported(), ["keller"]);
});

test("FA-E-34: fehlend, Entwurf und veraltet haben je einen eigenen Code", async (t) => {
  const { root, write } = project(t), run = () => step.run({ root });
  write("assets-out/licht/keller.json", { stand: lightKey("keller", { root, rays: DRAFT_RAYS }) });
  fs.rmSync(path.join(root, "assets-out/licht/turm.json"));
  assert.deepEqual((await run()).errors, ["keller: Lichtdatei ist ein Entwurf. Neu rechnen mit: npm run licht -- keller (light.draft)", "turm: Lichtdatei fehlt oder ist nicht lesbar. Neu rechnen mit: npm run licht -- turm (light.missing)"]);
  write("assets-out/licht/keller.json", { stand: "alt" });
  assert.match((await run()).errors[0], /^keller: Lichtdatei ist veraltet\. .*\(light\.stale\)$/);
});

test("FA-E-34: eine sehr große Lichtdatei ist ein Hinweis, kein Fehler", async (t) => {
  const { root } = project(t);
  fs.truncateSync(path.join(root, "assets-out/licht/turm.bin"), 12e6);
  const { errors, info } = await step.run({ root });
  assert.deepEqual(errors, []);
  assert.match(info, /über dem Richtwert von 10 MB: turm 12\.0 MB \(light\.large\)$/);
});

test("FA-E-39, FA-E-34: der Schlüssel hängt nicht am Ordner des Spiels, die Lichtdateien der Demo bleiben gültig", (t) => {
  const { root } = project(t), before = lightKey("keller", { root });
  // Festgehalten vor der Spielwahl. Ändert sich diese Zahl, sind die Lichtdateien aller Räume veraltet und müssen neu gerechnet werden.
  assert.equal(before, "bfcfe76a293591c6");
  fs.mkdirSync(path.join(root, "hauptspiel"));
  fs.renameSync(path.join(root, "world3d"), path.join(root, "hauptspiel/world3d"));
  assert.equal(lightKey("keller", { root, world: "hauptspiel/world3d" }), before);
});
