import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { nameOf, openSources, readersIn } from "../lib/sources.mjs";
import { createStore } from "../lib/store.mjs";
import { remembered } from "./remember.mjs";
import { figureFiles } from "./steps/figuren.mjs";

/** Code der Prüfung, der Dateien lesen kann. Grenzen und Regeln stehen als Text im Code, das Übrige kommt aus `figureFiles` oder läuft nur von Hand. */
const READERS = ["assets-src/kit/import/delivery.ts", "tools/check/cloth.ts", "tools/check/figureRules.ts", "tools/check/silhouette.ts", "tools/check/skirt.ts", "tools/check/steps/figuren.mjs", "tools/check/stockFiles.mjs", "tools/check/train.ts", "tools/figuren/indexFile.ts", "tools/figuren/specFile.ts",
  "tools/check/remember.mjs", "tools/lib/alias.mjs", "tools/lib/games.mjs", "tools/lib/sources.mjs", "tools/lib/store.mjs", "tools/lib/watchReads.mjs"].sort();
const STEP = path.join(import.meta.dirname, "steps/figuren.mjs");

/** Kleine Prüfung mit eigenem Code und einer Datei. `check()` sagt, ob gerechnet wurde und was herauskam. */
async function inFolder(run) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gemerkt-")), at = (name) => path.join(dir, name), put = (name, text, age = 60) => { fs.writeFileSync(at(name), text); const then = new Date(performance.timeOrigin - age * 1000); fs.utimesSync(at(name), then, then); };
  put("pruefung.mjs", 'import "./regel.mjs";'); put("regel.mjs", "1"); put("figur.glb", "eins");
  const store = createStore(at("vorrat"));
  const check = async (result = { errors: [], warnings: [], info: "gut" }, { memory = store, reads = [] } = {}) => {
    let runs = 0;
    const found = await remembered({ kind: "figuren", id: "lio", code: [at("pruefung.mjs")], data: [at("figur.glb"), at("fehlt.json")], sources: openSources(), store: memory }, async () => { runs++; for (const name of reads) fs.readFileSync(at(name)); return result; });
    return { runs, ...found };
  };
  try { await run({ check, put, at }); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

test("FA-E-35: ein grünes Ergebnis wird gemerkt, samt Warnungen, und jede Änderung an Datei, Code oder Import rechnet neu", () => inFolder(async ({ check, put }) => {
  const green = { errors: [], warnings: ["Fuß rutscht"], info: "gut" };
  assert.deepEqual(await check(green), { runs: 1, ...green });
  assert.deepEqual(await check(), { runs: 0, ...green, unchanged: true });
  for (const [name, text] of [["figur.glb", "zwei"], ["pruefung.mjs", 'import "./regel.mjs"; 2;'], ["regel.mjs", "2"], ["fehlt.json", "{}"]]) {
    put(name, text);
    assert.equal((await check()).runs, 1, name);
    assert.equal((await check()).runs, 0, name);
  }
}));

test("FA-E-35: Rot wird nie gemerkt, und ohne Vorrat (CI) wird immer gerechnet", () => inFolder(async ({ check }) => {
  const red = { errors: ["steckt im Boden"], warnings: [], info: "" };
  for (let i = 0; i < 2; i++) assert.deepEqual(await check(red), { runs: 1, ...red });
  await check();
  assert.equal((await check(undefined, { memory: null })).runs, 1);
}));

test("FA-E-35: liest die Prüfung eine Datei, die ihr Fingerabdruck nicht kennt, ist das ein Fehler", () => inFolder(async ({ check, put }) => {
  put("grenzen.json", "{}");
  for (let i = 0; i < 2; i++) assert.match((await check(undefined, { reads: ["figur.glb", "grenzen.json"] })).errors.join(), /liest \S*grenzen\.json\. Ihr Fingerabdruck kennt das nicht/);
}));

test("FA-E-35: wer am Code der Prüfung schreibt, während sie läuft, bekommt kein Ergebnis des alten Codes unter dem neuen Fingerabdruck", () => inFolder(async ({ check, put }) => {
  put("regel.mjs", "neu", -60);
  for (let i = 0; i < 2; i++) assert.equal((await check()).runs, 1);
}));

test("FA-E-35: der Fingerabdruck einer Figur umfasst Grenzen, Regeln und alle ihre Dateien", () => {
  const found = openSources().collect([STEP]).files, code = [...found.keys()].map(nameOf), files = figureFiles("", "domus-lignum-hausmeister");
  for (const name of ["tools/check/figureLimits.json", "tools/check/clothRules.json", "tools/check/figure.ts", "tools/check/train.ts", "tools/check/figurePair.ts", "assets-src/kit/figur/limits.ts", "src/world/springs.ts", "src/world/ik.ts", "assets-src/kit/import/delivery.ts"]) assert.ok(code.includes(name), name);
  assert.deepEqual(Object.keys(files).sort(), ["animations", "byHand", "delivered", "drawing", "fineGlb", "fineSource", "glb", "profile", "spec"]);
  // Beim Laden gelesene Dateien sieht `remembered` nicht. Kommt hier eine Zeile dazu: Die Datei muss als Text im Code stehen oder in figureFiles.
  assert.deepEqual(readersIn(found).sort(), READERS);
});
