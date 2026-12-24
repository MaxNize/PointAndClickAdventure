// Der Fingerabdruck an kleinen Programmen: Jede Art, eine Datei einzubinden, zählt, und jede Änderung daran fällt auf.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { ALIAS, packageDir } from "./alias.mjs";
import { openSources } from "./sources.mjs";

const WAYS = {
  "a.ts": 'import { b } from "./b.ts";\nimport "./seite.mjs";', "b.ts": 'export { c } from "./c.ts";', "c.ts": 'export * from "./d.ts";', "d.ts": 'import list from "./liste.json" with { type: "json" };',
  "seite.mjs": 'const { e } = await import("./e.ts"); import text from "./text.txt?raw";', "e.ts": 'const NAMES = ["spaet.ts"]; for (const n of NAMES) await import(new URL(n, import.meta.url).href);',
  "spaet.ts": 'JSON.parse(readFileSync(new URL("./daten.json", import.meta.url), "utf8")); readFileSync(new URL(`./muster.bin`, import.meta.url));',
  "liste.json": "[1]", "text.txt": "Hallo", "daten.json": "{}", "muster.bin": "0101",
};
const inFolder = (files, run) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quellen-")), put = (name, text) => fs.writeFileSync(path.join(dir, name), text);
  for (const [name, text] of Object.entries(files)) put(name, text);
  try { run(dir, put); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};
const look = (dir, extra) => { const sources = openSources(), found = sources.collect([path.join(dir, "a.ts")], extra); return { names: [...found.files.keys()].map((f) => path.basename(f)).sort(), found, print: sources.fingerprint(found) }; };

test("FA-E-32: eine Änderung an jeder eingebundenen Datei ändert den Fingerabdruck, sonst käme ein veraltetes Ergebnis durch", () => inFolder(WAYS, (dir, put) => {
  assert.deepEqual(look(dir).names, Object.keys(WAYS).sort());
  for (const [name, text] of Object.entries(WAYS)) {
    const before = look(dir).print;
    put(name, `${text}\n`);
    assert.notEqual(look(dir).print, before, name);
    put(name, text);
    assert.equal(look(dir).print, before, name);
  }
}));

test("FA-E-32: ohne Einbindung zählt eine Datei nicht, auch reine Typen nicht, denn Node streicht sie", () => {
  const files = { "a.ts": 'import type { T } from "./typen.ts";\nexport type { U } from "./typen.ts";\nimport { type V, wert } from "./wert.ts";', "typen.ts": "", "wert.ts": "", "fremd.ts": "" };
  inFolder(files, (dir) => assert.deepEqual(look(dir).names, ["a.ts", "wert.ts"]));
});

test("FA-E-32: eine gelöschte und eine neue Datei ändern den Fingerabdruck", () => inFolder({ "a.ts": 'import "./b.ts"; const n = "neu.json";', "b.ts": "" }, (dir, put) => {
  const extra = [path.join(dir, "daneben.json")], before = look(dir, extra).print;
  put("neu.json", "{}");
  const added = look(dir, extra).print;
  put("daneben.json", "");
  const beside = look(dir, extra).print;
  fs.rmSync(path.join(dir, "b.ts"));
  assert.equal(new Set([before, added, beside, look(dir, extra).print]).size, 4);
}));

test("FA-E-32: Pakete zählen mit ihrem Namen, Kürzel wie zur Laufzeit", () => inFolder({ "a.ts": 'import * as THREE from "three/webgpu"; import "@dimforge/rapier3d-compat"; import fs from "node:fs"; import "@world/welt.json";' }, (dir) => {
  const { found, print } = look(dir), less = { ...found, packages: new Set(["three"]) };
  assert.deepEqual([...found.packages], ["three", "@dimforge/rapier3d-compat"]);
  assert.ok(found.files.has(path.join(ALIAS["@world"], "welt.json")));
  assert.notEqual(openSources().fingerprint(less), print);
}));

test("FA-E-32: eine andere Fassung eines Pakets ändert den Fingerabdruck", (t) => {
  const found = { files: new Map(), packages: new Set(["three"]) }, before = openSources().fingerprint(found), file = path.join(packageDir("three"), "package.json"), real = fs.readFileSync;
  t.mock.method(fs, "readFileSync", (f, ...rest) => (f === file ? JSON.stringify({ version: "0.0.1" }) : real(f, ...rest)));
  assert.notEqual(openSources().fingerprint(found), before);
});
