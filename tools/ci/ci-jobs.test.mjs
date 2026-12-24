// EP-01, EP-02: Die Jobs in .github/workflows/ci.yml führen zusammen jeden Schritt von `make ci` und jede Testdatei genau
// einmal aus, und `ci-status` ist nur grün, wenn alle anderen Jobs erfolgreich waren.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { nichtGruen, status } from "./ci-status.mjs";
import { steps } from "./run-ci.mjs";
import { anteilVon, stepsOf } from "./teile.mjs";
import { repoRoot, trackedFiles } from "../check/docs/lib.mjs";

const ROOT = repoRoot();
const yml = fs.readFileSync(path.join(ROOT, ".github/workflows/ci.yml"), "utf8").replaceAll("\r\n", "\n");
const jobs = Object.fromEntries([...yml.slice(yml.indexOf("\njobs:\n")).matchAll(/^ {2}([\w-]+):\n((?:(?: {4}.*| {2}#.*)?\n)*)/gm)].map((m) => [m[1], m[2]]));
const list = steps(ROOT);

// Aufrufe des Gate-Laufs je Job, Matrix aufgelöst: { teil, anteil }.
function aufrufe(text) {
  const runs = [...text.matchAll(/run: (?:make ci\b.*)$/gm)].map((m) => m[0]);
  if (!runs.length) return [];
  assert.equal(runs.length, 1, "ein Gate-Lauf je Job");
  const fest = /^run: make ci-teil TEIL=([\w-]+)$/.exec(runs[0]);
  if (fest) return [{ teil: fest[1] }];
  assert.equal(runs[0], "run: make ci-teil TEIL=${{ matrix.teil }} ANTEIL=${{ matrix.anteil }}");
  const matrix = [...text.matchAll(/^ +- \{ teil: ([\w-]+), anteil: ('')?([\d/]*) \}$/gm)].map((m) => ({ teil: m[1], anteil: m[3] || undefined }));
  assert.ok(matrix.length, "Matrix fehlt");
  return matrix;
}
const alle = Object.values(jobs).flatMap(aufrufe);

test("EP-01: jeder Schritt gehört zu einem Teil, und die Jobs decken jeden Schritt genau einmal ab", () => {
  assert.ok(list.every((s) => s.teil), "Schritt ohne Teil");
  const key = (s) => `${s.id} ${s.file} ${s.cmd.join(" ")}`;
  const ganz = alle.filter((a) => !a.anteil).flatMap((a) => stepsOf(list, a.teil)).map(key);
  const geteilt = [...new Set(alle.filter((a) => a.anteil).map((a) => a.teil))].flatMap((teil) => stepsOf(list, teil)).map(key);
  assert.deepEqual([...ganz, ...geteilt].sort(), list.map(key).sort());
});

test("EP-01: von jedem aufgeteilten Teil laufen alle Anteile 1/m bis m/m genau einmal", () => {
  const teile = Map.groupBy(alle.filter((a) => a.anteil), (a) => a.teil);
  assert.ok(teile.size >= 3, "E2E, Assets und Tests der 3D-Engine sind aufgeteilt");
  for (const [teil, laeufe] of teile) {
    const m = laeufe.length;
    assert.deepEqual(laeufe.map((a) => a.anteil).sort(), Array.from({ length: m }, (_, i) => `${i + 1}/${m}`).sort(), teil);
    assert.doesNotThrow(() => laeufe.forEach((a) => stepsOf(list, teil, a.anteil)));
  }
});

test("EP-01: Anteile einer Liste ergeben zusammen genau die Liste, ein neuer Eintrag verschiebt keinen anderen", () => {
  const files = trackedFiles(ROOT);
  const teile = [1, 2, 3, 4].map((n) => anteilVon(files, `${n}/4`));
  assert.deepEqual(teile.flat().sort(), [...files].sort());
  const mehr = [1, 2, 3, 4].map((n) => anteilVon([...files, "neu.test.ts"], `${n}/4`).filter((f) => f !== "neu.test.ts"));
  assert.deepEqual(mehr, teile);
});

test("EP-01: unbekannter Teil, leerer Teil und unmöglicher Anteil sind Fehler, kein stilles Grün", () => {
  for (const [teil, anteil] of [["quatsch"], [""], ["gates", "1/2"], ["e2e-spiel", "0/2"], ["e2e-spiel", "3/2"], ["e2e-spiel", "x"]]) assert.throws(() => stepsOf(list, teil, anteil), `${teil} ${anteil}`);
  assert.equal(stepsOf(list, undefined).length, list.length);
});

test("EP-01: die E2E-Teile enthalten zusammen jeden Test der Playwright-Konfiguration genau einmal", () => {
  const cli = path.join(ROOT, "node_modules/@playwright/test/cli.js");
  const tests = (args) => {
    const r = spawnSync(process.execPath, [cli, "test", "--list", ...args], { cwd: ROOT, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    return r.stdout.split("\n").filter((l) => /^\s+\[/.test(l)).map((l) => l.trim());
  };
  const geteilt = alle.filter((a) => a.teil.startsWith("e2e")).flatMap((a) => stepsOf(list, a.teil, a.anteil)).flatMap((s) => tests(s.cmd.slice(3)));
  const ganz = tests([]);
  assert.ok(ganz.length > 100);
  assert.deepEqual(geteilt.sort(), ganz.sort());
});

test("EP-01: gebaute Assets kommen nur bei genau gleichen Quellen aus dem Zwischenspeicher", () => {
  assert.doesNotMatch(yml, /^\s*restore-keys:/m, "eine GLB aus alten Quellen gälte als frisch");
  const quellen = /key: glb-.*hashFiles\((.+)\)/.exec(jobs["engine3d-assets"])?.[1].split(", ") ?? [];
  for (const f of ["engine3d/assets-src/**", "engine3d/tools/assets/**", "engine3d/tools/lib/**", "engine3d/src/materials/names.ts", "engine3d/src/world/ik.ts", "package-lock.json"]) assert.ok(quellen.includes(`'${f}'`), f);
});

test("EP-02: ci-status wartet auf jeden anderen Job und läuft immer", () => {
  const needs = /^ {4}needs: \[(.+)\]$/m.exec(jobs["ci-status"])?.[1].split(", ") ?? [];
  assert.deepEqual(needs.sort(), Object.keys(jobs).filter((j) => j !== "ci-status").sort());
  assert.match(jobs["ci-status"], /^ {4}if: always\(\)$/m);
  assert.match(jobs["ci-status"], /JOBS: \$\{\{ toJSON\(needs\) \}\}\n +run: node tools\/ci\/ci-status\.mjs/);
});

test("EP-02: kein Job lässt sich überspringen oder darf scheitern", () => {
  assert.doesNotMatch(yml, /continue-on-error/);
  for (const [name, text] of Object.entries(jobs)) if (name !== "ci-status") assert.doesNotMatch(text, /^ {4}if:/m, name);
  // Bedingungen an Schritten nur für das Weitergeben der Assets, nie am Gate-Lauf.
  for (const m of yml.matchAll(/^ {8}if: (.*)$/gm)) assert.match(m[1], /^hashFiles\('engine3d\/(package\.json|assets-out\/\*\.glb)'\) != ''$/);
});

test("EP-02: ci-status ist rot bei allem außer success", () => {
  assert.equal(status(JSON.stringify({ a: { result: "success" }, b: { result: "success" } })), 0);
  for (const result of ["failure", "cancelled", "skipped", undefined]) {
    const needs = { a: { result: "success" }, b: { result } };
    assert.equal(status(JSON.stringify(needs)), 1, String(result));
    assert.equal(nichtGruen(needs).length, 1);
  }
  for (const leer of ["{}", "", undefined, "kein json"]) assert.equal(status(leer), 1, String(leer));
});
