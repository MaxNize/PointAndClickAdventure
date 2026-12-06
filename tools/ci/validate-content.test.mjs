// Tests des Gate-Schritts „Inhalte konsistent“ (NF-V-01): geprüft werden demo/ und content/ im Repo-Root.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { repoRoot } from "../check/docs/lib.mjs";
import { steps } from "./run-ci.mjs";

const ROOT = repoRoot();
const SCRIPT = path.join(ROOT, "tools", "ci", "validate-content.mjs");
const run = (root) => spawnSync(process.execPath, [SCRIPT, "--root", root], { encoding: "utf8" });

/** Repo-Root im Temp-Ordner: demo/ als Kopie, content/ nach Wunsch (Dateien oder leer), sonst fehlt er. */
function fakeRoot({ demo = true, content } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "nf-v-01-"));
  if (demo) fs.cpSync(path.join(ROOT, "demo"), path.join(root, "demo"), { recursive: true });
  if (content === "leer") {
    fs.mkdirSync(path.join(root, "content"));
    fs.writeFileSync(path.join(root, "content", ".gitkeep"), "");
  }
  if (content === "kopie") fs.cpSync(path.join(ROOT, "demo"), path.join(root, "content"), { recursive: true });
  return root;
}

test("NF-V-01: die ausgelieferten Inhalte des Repos bestehen den Validator mit 0 Fehlern", () => {
  const r = run(ROOT);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^validate demo: \d+ Dateien, 0 Fehler$/m);
});

test("NF-V-01: fehlendes oder leeres content/ meldet übersprungen und bleibt grün", () => {
  for (const [content, why] of [[undefined, "Ordner fehlt"], ["leer", "leer"]]) {
    const r = run(fakeRoot({ content }));
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(`^validate content: übersprungen [(]${why}[)]$`, "m"));
  }
});

test("NF-V-01: Fehler in demo/ stehen mit Code und Datei auf stderr, Exit-Code 1", () => {
  const root = fakeRoot();
  const file = path.join(root, "demo", "cutscenes", "intro.json");
  const cutscene = JSON.parse(fs.readFileSync(file, "utf8"));
  cutscene.steps.push({ type: "playAnimation", character: "kolben", animation: "gibt-es-nicht" });
  fs.writeFileSync(file, JSON.stringify(cutscene));
  const r = run(root);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^content\.animation-missing demo\/cutscenes\/intro\.json steps\.\d+: Figur „kolben“ hat keine Animation „gibt-es-nicht“/m);
  assert.match(r.stdout, /^validate demo: \d+ Dateien, 1 Fehler$/m);
});

test("NF-V-01: vorhandenes content/ wird geprüft, Fehler dort machen den Lauf rot", () => {
  const root = fakeRoot({ content: "kopie" });
  assert.equal(run(root).status, 0);
  fs.writeFileSync(path.join(root, "content", "game.json"), "{ kaputt");
  const r = run(root);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^content\.json-invalid content\/game\.json kein gültiges JSON/m);
});

test("NF-V-01: fehlt demo/, ist das ein Fehler und kein Überspringen", () => {
  const r = run(fakeRoot({ demo: false }));
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^content\.dir-missing demo /m);
});

test("NF-V-01: make ci führt den Validator vor den E2E-Tests aus", () => {
  const list = steps(ROOT);
  const i = list.findIndex((s) => s.rule === "ci.content_invalid");
  assert.ok(i >= 0, "Validator-Schritt fehlt");
  assert.equal(list[i].file, "tools/ci/validate-content.mjs");
  assert.ok(i < list.findIndex((s) => s.rule === "ci.e2e_failed"), "Validator läuft nach den E2E-Tests");
});
