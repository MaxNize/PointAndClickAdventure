import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test, type TestContext } from "node:test";
import step from "../check/steps/licht.mjs";
import { lightKey } from "./key.mjs";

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

test("FA-E-34: eine fehlende Lichtdatei meldet der Prüfschritt", async (t) => {
  const { root, reported } = project(t);
  fs.rmSync(path.join(root, "assets-out/licht/keller.bin"));
  assert.deepEqual(await reported(), ["keller"]);
});
