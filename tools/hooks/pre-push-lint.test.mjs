// Tests der lokalen Prüfung (EP-05): der echte pre-push-Hook aus .githooks/ bei einem echten `git push`
// aus einem Git-Repo im Temp-Ordner. Das Repo bekommt eine Kopie des Lints und die node_modules dieses Repos.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { repoRoot } from "../check/docs/lib.mjs";

const ROOT = repoRoot();
const HOOKS = path.join(ROOT, ".githooks");
const LINT_FILES = [".gitignore", "eslint.config.mjs", "tools/lint/lint.mjs", "tools/lint/ausnahmen.mjs", "tools/check/docs/lib.mjs"];

// Repo mit Lint und einem leeren Bare-Repo als Ziel des Pushs. `git` nutzt die Hooks dieses Repos.
// node_modules ist eine Verknüpfung auf die dieses Repos und wird nach dem Test entfernt.
function tempRepo(t) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "pre-push-lint-"));
  const dir = path.join(base, "repo");
  for (const f of LINT_FILES) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(ROOT, f), path.join(dir, f));
  }
  const link = path.join(dir, "node_modules");
  fs.symlinkSync(path.join(ROOT, "node_modules"), link, "junction");
  t.after(() => fs.unlinkSync(link)); // nur die Verknüpfung, nie das Ziel
  const git = (...args) => spawnSync("git", [
    "-c", `core.hooksPath=${HOOKS}`, "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: dir, encoding: "utf8" });
  spawnSync("git", ["init", "-q", "--bare", path.join(base, "ziel.git")]);
  git("init", "-q", "-b", "main");
  git("remote", "add", "origin", path.join(base, "ziel.git"));
  git.write = (file, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, file)), { recursive: true });
    fs.writeFileSync(path.join(dir, file), text);
  };
  git.commitAll = () => git("add", "-A").status || git("commit", "-q", "-m", "test: Stand").status;
  git.remoteHas = (ref) => spawnSync("git", ["rev-parse", "--verify", "-q", ref], { cwd: path.join(base, "ziel.git") }).status === 0;
  return git;
}

test("EP-05: pre-push-Hook bricht bei Lint-Fehler ab, der Push kommt nicht an", (t) => {
  const git = tempRepo(t);
  git.write("src/engine/core/kaputt.ts", `import React from "react";\nexport const x = React;\n`);
  assert.equal(git.commitAll(), 0);
  const r = git("push", "-q", "origin", "main");
  assert.notEqual(r.status, 0, "Push hätte abgebrochen werden müssen");
  assert.match(r.stderr, /no-restricted-imports/);
  assert.match(r.stderr, /^hook\.lint_failed tools\/lint\/lint\.mjs /m);
  assert.equal(git.remoteHas("refs/heads/main"), false, "Ziel darf den Stand nicht haben");
});

test("EP-05: pre-push-Hook lässt den Push ohne Lint-Befund durch", (t) => {
  const git = tempRepo(t);
  git.write("src/engine/core/sauber.ts", "export const x = 1;\n");
  assert.equal(git.commitAll(), 0);
  const r = git("push", "-q", "origin", "main");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(git.remoteHas("refs/heads/main"), true);
});

test("EP-05: Lint läuft nach der Sprint-Zuordnung (EP-24), die damit auch bei Lint-Fehlern startet", () => {
  const scripts = fs.readdirSync(path.join(HOOKS, "pre-push.d")).sort();
  assert.ok(scripts.indexOf("10-sprint-zuordnung") < scripts.indexOf("20-lint"), scripts.join(", "));
});

test("EP-05: Lint-Schritt des Hooks braucht auf diesem Repo höchstens 60 s", () => {
  const start = Date.now();
  const r = spawnSync(process.execPath, [path.join(ROOT, "tools/lint/lint.mjs")], { cwd: ROOT, encoding: "utf8" });
  const ms = Date.now() - start;
  assert.equal(r.status, 0, r.stderr);
  assert.ok(ms <= 60_000, `Lint brauchte ${ms} ms`);
});
