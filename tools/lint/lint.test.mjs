// Tests der Code-Gates NF-W-02, NF-W-04, NF-W-05 (eslint.config.mjs, tools/lint/lint.mjs).
// Die Regeln werden an virtuellen Dateien geprüft, die Dateiliste an einem echten Git-Repo im Temp-Ordner.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { repoRoot } from "../check/docs/lib.mjs";
import { codeFiles, eslintFuer, lintTargets } from "./lint.mjs";

const ROOT = repoRoot();
const eslint = eslintFuer(ROOT);

async function ruleIds(file, code) {
  const [result] = await eslint.lintText(code, { filePath: path.join(ROOT, file) });
  return result.messages.map((m) => m.ruleId);
}

const CORE = "src/engine/core/x.ts";

for (const name of ["react", "react-dom", "react-dom/client", "gsap", "three", "three/webgpu"]) {
  test(`NF-W-02: Import von „${name}“ in src/engine/core ist ein Fehler`, async () => {
    assert.deepEqual(await ruleIds(CORE, `import x from "${name}";\nexport default x;\n`), ["no-restricted-imports"]);
  });
}

test("NF-W-02: Typ-Import aus react in src/engine/core ist ein Fehler", async () => {
  assert.deepEqual(await ruleIds(CORE, `import type { FC } from "react";\nexport type X = FC;\n`), ["no-restricted-imports"]);
});

for (const name of ["window", "document", "localStorage", "fetch"]) {
  test(`NF-W-02: Global „${name}“ in src/engine/core ist ein Fehler`, async () => {
    assert.deepEqual(await ruleIds(CORE, `export const x = ${name};\n`), ["no-restricted-globals"]);
  });
}

test("NF-W-02: react und window außerhalb von src/engine/core sind erlaubt", async () => {
  const code = `import { useState } from "react";\nexport const x = [useState, window];\n`;
  assert.deepEqual(await ruleIds("src/engine/render/x.tsx", code), []);
});

// Funktion mit `branches` if-Zweigen hat die Komplexität branches + 1.
const fn = (branches) =>
  `export function f(a) {\n${Array.from({ length: branches }, (_, i) => `  if (a === ${i}) return ${i};`).join("\n")}\n  return -1;\n}\n`;

test("NF-W-04: Funktion mit Komplexität 11 ist ein Fehler, mit 10 nicht", async () => {
  assert.deepEqual(await ruleIds("tools/x.mjs", fn(10)), ["complexity"]);
  assert.deepEqual(await ruleIds("tools/x.mjs", fn(9)), []);
});

test("NF-W-04: gilt auch für TypeScript im Kern", async () => {
  assert.deepEqual(await ruleIds(CORE, fn(10).replace("f(a)", "f(a: number)")), ["complexity"]);
});

test("NF-W-04: gilt auch unter engine3d/, trotz eigener ESLint-Konfiguration dort und trotz Kommentaren zu fremden Regeln", async () => {
  const kommentar = "/* eslint-disable @typescript-eslint/no-explicit-any */\n";
  assert.deepEqual(await ruleIds("engine3d/src/x.ts", kommentar + fn(10).replace("f(a)", "f(a: any)")), ["complexity"]);
  assert.deepEqual(await ruleIds("engine3d/src/x.ts", kommentar + fn(9).replace("f(a)", "f(a: any)")), []);
});

test("NF-W-04, NF-W-05: Kommentare im Code schalten keine Regel ab und heben keine Grenze", async () => {
  for (const wert of ["off", "0", '["error", 99]']) assert.deepEqual(await ruleIds("tools/x.mjs", `/* eslint complexity: ${wert} */\n${fn(10)}`), ["complexity"], wert);
  for (const wert of ["off", "0", '["error", 999]']) assert.deepEqual(await ruleIds("tools/y.mjs", `/* eslint max-lines: ${wert} */\n${lines(200)}`), ["max-lines"], wert);
  for (const aus of ["/* eslint-disable */", "/* eslint-disable complexity */", "// eslint-disable-next-line complexity"]) assert.deepEqual(await ruleIds("tools/x.mjs", `${aus}\n${fn(10)}`), ["complexity"], aus);
  assert.deepEqual(await ruleIds("tools/y.mjs", `/* eslint-disable max-lines */\n${lines(200)}`), ["max-lines"]);
});

const lines = (n) => Array.from({ length: n }, (_, i) => `export const v${i} = ${i};`).join("\n");

test("NF-W-05: Quelldatei mit 201 Zeilen ist ein Fehler, mit 200 nicht", async () => {
  assert.deepEqual(await ruleIds("src/engine/core/y.ts", lines(201)), ["max-lines"]);
  assert.deepEqual(await ruleIds("src/engine/core/y.ts", lines(200)), []);
});

test("NF-W-05: Leer- und Kommentarzeilen zählen mit", async () => {
  // 100 Code-, 50 Leer- und 51 Kommentarzeilen = 201 Zeilen.
  const code = `${lines(100)}\n${"\n".repeat(50)}${"// Kommentar\n".repeat(51)}`;
  assert.deepEqual(await ruleIds("tools/y.mjs", code), ["max-lines"]);
});

for (const file of ["src/engine/core/y.test.mjs", "tools/y.test.mjs", "e2e/y.spec.ts"]) {
  test(`NF-W-05: Testdatei ${file} mit 201 Zeilen ist erlaubt`, async () => {
    assert.deepEqual(await ruleIds(file, lines(201)), []);
  });
}

test("NF-W-05: Dateifilter nimmt nur Code-Dateien, die es gibt", () => {
  const files = ["a.ts", "b.tsx", "c.mjs", "d.js", "e.json", "f.md", "g.svg", "weg.ts"];
  assert.deepEqual(codeFiles(files, (f) => f !== "weg.ts"), ["a.ts", "b.tsx", "c.mjs", "d.js"]);
});

test("NF-W-05: Dateiliste nimmt neue Dateien mit und lässt ignorierte aus (.gitignore, .git/info/exclude)", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lint-targets-"));
  execFileSync("git", ["init", "-q"], { cwd: dir });
  const write = (f) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), ""); };
  ["versioniert.mjs", "neu.ts", "lokal/notiz.mjs", "gebaut/app.js"].forEach(write);
  fs.writeFileSync(path.join(dir, ".gitignore"), "gebaut/\n");
  fs.appendFileSync(path.join(dir, ".git", "info", "exclude"), "/lokal/\n");
  execFileSync("git", ["add", "versioniert.mjs"], { cwd: dir });
  assert.deepEqual(lintTargets(dir), ["neu.ts", "versioniert.mjs"]);
});

test("NF-W-02/04/05: das Repo hat 0 Verstöße", () => {
  const r = spawnSync(process.execPath, [path.join(ROOT, "tools/lint/lint.mjs")], { cwd: ROOT, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /ohne Befund/);
});
