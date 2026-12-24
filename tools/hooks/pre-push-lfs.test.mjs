// EP-01: Der pre-push-Hook lädt Dateien aus Git LFS mit hoch. core.hooksPath zeigt auf .githooks/, der eigene Hook von
// Git LFS läuft deshalb nicht. Ohne den Aufruf lägen auf dem Server nur Zeiger (FA-E-34 braucht die Lichtdateien).
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { repoRoot } from "../check/docs/lib.mjs";

const lfs = spawnSync("git", ["lfs", "version"], { stdio: "ignore" }).status === 0;
const ohne = !lfs && "Git LFS fehlt (lokal übersprungen, in der CI vorhanden)";
if (process.env.CI) test("EP-01: Git LFS ist in der CI vorhanden", () => assert.ok(lfs));

/** Repo mit dem echten pre-push-Hook, aber eigenem Skriptordner, und einem leeren Bare-Repo als Ziel. */
function tempRepo() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "pre-push-lfs-")), dir = path.join(base, "repo"), ziel = path.join(base, "ziel.git");
  fs.mkdirSync(path.join(dir, "hooks/pre-push.d"), { recursive: true });
  fs.writeFileSync(path.join(dir, "hooks/pre-push"), fs.readFileSync(path.join(repoRoot(), ".githooks/pre-push"), "utf8").replaceAll("\r\n", "\n"), { mode: 0o755 });
  fs.writeFileSync(path.join(dir, "hooks/pre-push.d/10-eingabe"), "#!/bin/sh\necho \"eingabe:$(wc -c | tr -d ' ')\" >&2\n", { mode: 0o755 });
  const git = (...args) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: dir, encoding: "utf8" });
  spawnSync("git", ["init", "-q", "--bare", ziel]);
  git("init", "-q", "-b", "main");
  git("config", "core.hooksPath", "hooks");
  git("remote", "add", "origin", ziel);
  const objekte = () => fs.existsSync(path.join(ziel, "lfs/objects")) ? fs.readdirSync(path.join(ziel, "lfs/objects"), { recursive: true }).filter((f) => /[0-9a-f]{64}$/.test(f)).length : 0;
  return { dir, git, objekte };
}

test("EP-01: ein Push nimmt die LFS-Dateien mit, die Skripte danach bekommen keine Eingabe", { skip: ohne }, () => {
  const { dir, git, objekte } = tempRepo();
  for (const [k, v] of [["clean", "git-lfs clean -- %f"], ["smudge", "git-lfs smudge -- %f"], ["process", "git-lfs filter-process"]]) git("config", `filter.lfs.${k}`, v);
  fs.writeFileSync(path.join(dir, ".gitattributes"), "*.bin filter=lfs diff=lfs merge=lfs -text\n");
  fs.writeFileSync(path.join(dir, "licht.bin"), "x".repeat(5000));
  git("add", "."); git("commit", "-q", "-m", "test: licht");
  assert.match(git("show", "HEAD:licht.bin").stdout, /git-lfs/, "im Commit steht nur der Zeiger");
  const r = git("push", "-q", "origin", "main");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(objekte(), 1, "LFS-Objekt fehlt auf dem Ziel");
  assert.match(r.stderr, /eingabe:0/);
});

test("EP-01: ohne LFS-Dateien geht der Push wie bisher durch", () => {
  const { git, objekte } = tempRepo();
  git("commit", "-q", "--allow-empty", "-m", "test: leer");
  const r = git("push", "-q", "origin", "main");
  assert.equal(r.status, 0, r.stderr);
  assert.equal(objekte(), 0);
  assert.match(r.stderr, /eingabe:0/);
});
