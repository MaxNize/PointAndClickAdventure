// EP-01: Das Gate lfs-zeiger.mjs findet Dateien, die trotz `filter=lfs` selbst im Git-Index liegen.
// Die Zeiger schreibt der Test selbst, Git LFS ist nicht nötig und im Temp-Repo abgeschaltet.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { istZeiger, pruefeLfs } from "./lfs-zeiger.mjs";

const ZEIGER = `version https://git-lfs.github.com/spec/v1\noid sha256:${"a".repeat(64)}\nsize 5000\n`;

function repo(dateien) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "lfs-zeiger-"));
  const git = (...args) => execFileSync("git", ["-c", "filter.lfs.clean=", "-c", "filter.lfs.process=", "-c", "filter.lfs.required=false", "-c", "core.autocrlf=false", ...args], { cwd: dir, stdio: "pipe" });
  git("init", "-q");
  for (const [name, text] of Object.entries(dateien)) {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  }
  git("add", ".");
  return dir;
}
const funde = (dir) => pruefeLfs(dir).map((f) => `${f.rule} ${f.file}`);
const attribute = "licht/*.bin filter=lfs diff=lfs merge=lfs -text\n";

test("EP-01: Datei mit filter=lfs, die kein Zeiger ist, meldet ci.lfs_not_pointer", () => {
  const dir = repo({ "a/.gitattributes": attribute, "a/licht/zeiger.bin": ZEIGER, "a/licht/groß 1.bin": "x".repeat(5000), "a/licht/klein.bin": "x", "a/licht/leer.bin": "", "a/frei.bin": "x" });
  assert.deepEqual(funde(dir), ["ci.lfs_not_pointer a/licht/groß 1.bin", "ci.lfs_not_pointer a/licht/klein.bin"]);
  assert.match(pruefeLfs(dir)[0].message, /git lfs install/);
});

test("EP-01: es zählt der Index, nicht der Arbeitsordner", () => {
  const dir = repo({ ".gitattributes": attribute, "licht/a.bin": ZEIGER });
  fs.writeFileSync(path.join(dir, "licht/a.bin"), "x".repeat(5000)); // so liegt die Datei nach dem Auschecken mit Git LFS da
  fs.writeFileSync(path.join(dir, "licht/neu.bin"), "x"); // nicht versioniert
  assert.deepEqual(funde(dir), []);
});

test("EP-01: ohne Dateien und ohne filter=lfs gibt es keinen Fund", () => {
  assert.deepEqual(funde(repo({})), []);
  assert.deepEqual(funde(repo({ "a.bin": "x" })), []);
});

test("EP-01: nur ein vollständiger Zeiger gilt als Zeiger", () => {
  assert.ok(istZeiger(ZEIGER.replace("oid", `ext-0-foo sha256:${"b".repeat(64)}\noid`)));
  for (const text of [`${ZEIGER}x`, ZEIGER.replace("sha256", "md5"), ZEIGER.replace(/size.*\n/, ""), "version https://git-lfs.github.com/spec/v1\n"]) assert.ok(!istZeiger(text), text);
});
