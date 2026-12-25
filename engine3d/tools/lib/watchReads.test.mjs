import assert from "node:assert/strict";
import fs, { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { ROOT } from "./alias.mjs";
import { strangers, watchReads } from "./watchReads.mjs";

const at = (name) => path.join(ROOT, name);

test("FA-E-32: jede Art, eine Datei zu lesen oder zu laden, wird gesehen, danach ist node:fs wie vorher", async () => {
  const before = fs.readFileSync, watch = watchReads();
  let seen;
  try {
    fs.readFileSync(at("package.json"));
    readFileSync(at("vite.config.ts"));
    await readFile(new URL("../../README.md", import.meta.url));
    fs.existsSync(at("gibt-es-nicht.json"));
    fs.readdirSync(at("world3d"));
    await import("./builtAssets.mjs");
  } finally { seen = watch.stop(); }
  for (const name of ["package.json", "vite.config.ts", "README.md", "gibt-es-nicht.json", "world3d", "tools/lib/builtAssets.mjs"]) assert.ok(seen.includes(at(name)), name);
  assert.equal(fs.readFileSync, before);
  assert.equal(readFileSync, before);
});

test("FA-E-32: gemeldet wird, was im Fingerabdruck fehlt, außer Paketen und Fragen nach fehlenden Dateien im eigenen Ordner", () => {
  const known = new Map([[at("package.json"), ""]]), home = at("assets-src/uhr"), seen = ["package.json", "README.md", "../node_modules/three/package.json", "assets-src/uhr/anpassung.json", "assets-src/uhr/uhr.test.ts", "assets-src/uhren.json"].map(at);
  assert.deepEqual(strangers(seen, known, home), ["README.md", "assets-src/uhr/uhr.test.ts", "assets-src/uhren.json"].map(at));
  assert.deepEqual(strangers(seen, known, at("assets-src/uhr-fein"), home), strangers(seen, known, home), "FA-DEV-29: auch im Ordner der normalen Fassung");
});
