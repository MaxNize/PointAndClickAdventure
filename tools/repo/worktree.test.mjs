// Tests für tools/repo/worktree.mjs (EP-14). Sie arbeiten nur in temporären Repos mit einem
// lokalen Bare-Repo als origin, nie im echten Repo, und brauchen kein Netz.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defaultType, plan, slugify } from "./worktree.mjs";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "worktree.mjs");
const CATALOG_PATH = "docs/voranalyse/03-anforderungen.md";
const CATALOG = [
  "| ID | Bereich | Nutzerrolle | Anforderung | Akzeptanzkriterium |",
  "|---|---|---|---|---|",
  "| FA-E-07 | Laufen | Spieler | Das System muss laufen. | x |",
  "| FA-E-09 | Klick außerhalb | Spieler | Das System muss klicken. | x |",
  "| EP-14 | Isolation | Agent | Das System muss isolieren. | x |",
  "| FA-E-13 | Aufnehmen | Spieler | gestrichen | – |",
].join("\n");

// Umgebung ohne Einfluss des echten Repos und der persönlichen Git-Konfiguration.
function cleanEnv(home) {
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("GIT_")) delete env[key];
  const global = path.join(home, "gitconfig");
  fs.writeFileSync(global, "[user]\n\tname = Test\n\temail = test@example.invalid\n[init]\n\tdefaultBranch = main\n");
  return { ...env, GIT_CONFIG_GLOBAL: global, GIT_CONFIG_NOSYSTEM: "1", GIT_CEILING_DIRECTORIES: path.dirname(home) };
}

function sh(cwd, env, cmd, args) {
  const r = spawnSync(cmd, args, { cwd, env, encoding: "utf8" });
  assert.equal(r.status, 0, `${cmd} ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

// Legt <tmp>/origin.git (bare) und <tmp>/repo (Klon mit Katalog auf main) an.
function fixture() {
  const tmp = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), "ep-14-worktree-")));
  const env = cleanEnv(tmp);
  const origin = path.join(tmp, "origin.git");
  const repo = path.join(tmp, "repo");
  sh(tmp, env, "git", ["init", "--bare", "-b", "main", origin]);
  sh(tmp, env, "git", ["init", "-b", "main", repo]);
  fs.mkdirSync(path.join(repo, path.dirname(CATALOG_PATH)), { recursive: true });
  fs.writeFileSync(path.join(repo, CATALOG_PATH), CATALOG);
  sh(repo, env, "git", ["add", "."]);
  sh(repo, env, "git", ["commit", "-m", "init"]);
  sh(repo, env, "git", ["remote", "add", "origin", origin]);
  sh(repo, env, "git", ["push", "-u", "origin", "main"]);
  return { tmp, env, origin, repo, worktrees: path.join(tmp, "worktrees") };
}

function run(cwd, env, args) {
  return spawnSync(process.execPath, [SCRIPT, ...args], { cwd, env, encoding: "utf8" });
}

function withFixture(fn) {
  return () => {
    const f = fixture();
    try { fn(f); } finally { fs.rmSync(f.tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
  };
}

const branchOf = (dir, env) => sh(dir, env, "git", ["branch", "--show-current"]);

test("EP-14: Kurzname aus dem Bereich, Umlaute umschrieben", () => {
  assert.equal(slugify("Klick außerhalb"), "klick-ausserhalb");
  assert.equal(slugify("Zustand laden/speichern"), "zustand-laden-speichern");
  assert.equal(defaultType("EP-14"), "ci");
  assert.equal(defaultType("FA-E-07"), "feat");
});

test("EP-14: plan leitet Branch und Pfad aus STORY allein ab", () => {
  const p = plan(CATALOG, { story: "fa-e-09" }, "/w");
  assert.equal(p.branch, "feat/fa-e-09-klick-ausserhalb");
  assert.equal(p.dir, path.join("/w", "klick-ausserhalb"));
  assert.equal(plan(CATALOG, { story: "EP-14", name: "", type: "" }, "/w").branch, "ci/ep-14-isolation");
  assert.equal(plan(CATALOG, { story: "FA-E-07", name: "lauf-2", type: "fix" }, "/w").branch, "fix/fa-e-07-lauf-2");
});

test("EP-14: fehlende, unbekannte und gestrichene Story sowie falsche Eingaben ergeben einen Fehlercode", () => {
  const rule = (opts) => plan(CATALOG, opts, "/w").error?.rule;
  assert.equal(rule({}), "worktree.story_missing");
  assert.equal(rule({ story: "  " }), "worktree.story_missing");
  assert.equal(rule({ story: "FA-E-99" }), "worktree.story_unknown");
  assert.equal(rule({ story: "FA-E-13" }), "worktree.story_unknown");
  assert.equal(rule({ story: "FA-E-07", name: "Mit Leerzeichen" }), "worktree.name_invalid");
  assert.equal(rule({ story: "FA-E-07", name: "../raus" }), "worktree.name_invalid");
  assert.equal(rule({ story: "FA-E-07", type: "feature" }), "worktree.type_invalid");
});

test("EP-14: make worktree STORY=<id> legt Worktree und Branch auf origin/main an", withFixture((f) => {
  const r = run(f.repo, f.env, ["create", "--story", "EP-14", "--name", "", "--type", ""]);
  assert.equal(r.status, 0, r.stderr);
  const dir = path.join(f.worktrees, "isolation");
  assert.ok(fs.existsSync(path.join(dir, CATALOG_PATH)), "Worktree fehlt");
  assert.equal(branchOf(dir, f.env), "ci/ep-14-isolation");
  assert.equal(sh(dir, f.env, "git", ["rev-parse", "HEAD"]), sh(f.repo, f.env, "git", ["rev-parse", "origin/main"]));
  const upstream = spawnSync("git", ["rev-parse", "--abbrev-ref", "@{upstream}"], { cwd: dir, env: f.env, encoding: "utf8" });
  assert.notEqual(upstream.status, 0, "Branch darf nicht origin/main verfolgen");
  assert.match(r.stdout, /make deps/);
}));

test("EP-14: neuer Stand auf origin wird vorher geholt, Aufruf aus einem Worktree landet am selben Ort", withFixture((f) => {
  const other = path.join(f.tmp, "other");
  sh(f.tmp, f.env, "git", ["clone", f.origin, other]);
  const text = fs.readFileSync(path.join(other, CATALOG_PATH), "utf8") + "\n| FA-E-08 | Wegsuche | Spieler | Das System muss suchen. | x |";
  fs.writeFileSync(path.join(other, CATALOG_PATH), text);
  sh(other, f.env, "git", ["commit", "-am", "neu"]);
  sh(other, f.env, "git", ["push", "origin", "main"]);
  assert.equal(run(f.repo, f.env, ["create", "--story", "FA-E-07"]).status, 0);
  const r = run(path.join(f.worktrees, "laufen"), f.env, ["create", "--story", "FA-E-08"]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(branchOf(path.join(f.worktrees, "wegsuche"), f.env), "feat/fa-e-08-wegsuche");
}));

test("EP-14: Story aus einer Teildatei des Katalogs auf origin/main, Aufruf aus einem Unterordner", withFixture((f) => {
  const file = path.join(f.repo, "docs/voranalyse/anforderungen/engine.md");
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, "| FA-E-51 | Sitzen | Spieler | Das System muss sitzen. | x |\n");
  sh(f.repo, f.env, "git", ["add", "."]);
  sh(f.repo, f.env, "git", ["commit", "-m", "teil"]);
  sh(f.repo, f.env, "git", ["push", "origin", "main"]);
  const r = run(path.join(f.repo, "docs", "voranalyse"), f.env, ["create", "--story", "FA-E-51"]);
  assert.equal(r.status, 0, r.stderr);
  assert.equal(branchOf(path.join(f.worktrees, "sitzen"), f.env), "feat/fa-e-51-sitzen");
}));

test("EP-14: ohne Katalog auf origin/main Fehlercode und kein Worktree", withFixture((f) => {
  sh(f.repo, f.env, "git", ["rm", "-q", CATALOG_PATH]);
  sh(f.repo, f.env, "git", ["commit", "-q", "--allow-empty", "-m", "ohne Katalog"]);
  sh(f.repo, f.env, "git", ["push", "-q", "origin", "main"]);
  const r = run(f.repo, f.env, ["create", "--story", "FA-E-07"]);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /^worktree\.catalog_missing /m);
  assert.equal(fs.existsSync(f.worktrees), false);
}));

test("EP-14: vorhandener Branch oder Worktree bricht mit Fehlercode ab", withFixture((f) => {
  assert.equal(run(f.repo, f.env, ["create", "--story", "FA-E-07"]).status, 0);
  const again = run(f.repo, f.env, ["create", "--story", "FA-E-07"]);
  assert.equal(again.status, 1);
  assert.match(again.stderr, /^worktree\.path_exists /m);
  sh(f.repo, f.env, "git", ["branch", "feat/fa-e-09-klick-ausserhalb", "main"]);
  const branch = run(f.repo, f.env, ["create", "--story", "FA-E-09"]);
  assert.equal(branch.status, 1);
  assert.match(branch.stderr, /^worktree\.branch_exists feat\/fa-e-09-klick-ausserhalb /m);
  sh(f.repo, f.env, "git", ["push", "origin", "main:refs/heads/ci/ep-14-isolation"]);
  sh(f.repo, f.env, "git", ["fetch", "origin"]);
  assert.match(run(f.repo, f.env, ["create", "--story", "EP-14"]).stderr, /^worktree\.branch_exists /m);
}));

test("EP-14: fehlende oder unbekannte STORY über die CLI ergibt Exit-Code 1", withFixture((f) => {
  const missing = run(f.repo, f.env, ["create", "--story", ""]);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /^worktree\.story_missing /m);
  const unknown = run(f.repo, f.env, ["create", "--story", "FA-E-99"]);
  assert.equal(unknown.status, 1);
  assert.match(unknown.stderr, /^worktree\.story_unknown /m);
  assert.equal(fs.existsSync(f.worktrees), false);
}));

test("EP-14: Start im Hauptverzeichnis ergibt Exit-Code 1, im Worktree 0", withFixture((f) => {
  const main = run(f.repo, f.env, ["check"]);
  assert.equal(main.status, 1);
  assert.match(main.stderr, /^worktree\.main_dir /m);
  assert.equal(run(path.join(f.repo, "docs"), f.env, ["check"]).status, 1, "auch im Unterordner");
  assert.equal(run(f.repo, f.env, ["create", "--story", "FA-E-07"]).status, 0);
  const linked = run(path.join(f.worktrees, "laufen"), f.env, ["check"]);
  assert.equal(linked.status, 0, linked.stderr);
}));

test("EP-14: außerhalb eines Repos und mit falschem Befehl Exit-Code 1", withFixture((f) => {
  const outside = run(f.tmp, f.env, ["check"]);
  assert.equal(outside.status, 1);
  assert.match(outside.stderr, /^worktree\.no_repo /m);
  assert.match(run(f.repo, f.env, ["löschen"]).stderr, /^worktree\.usage /m);
}));
