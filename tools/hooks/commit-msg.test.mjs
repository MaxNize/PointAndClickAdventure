// Tests des Commit-Formats (EP-06): Regeln an Texten, der echte Hook an einem Git-Repo im Temp-Ordner.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkMessage, messageLines, report } from "./commit-msg.mjs";

const HOOKS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.githooks");
const rule = (text) => checkMessage(text)?.rule ?? null;

const VALID = [
  "feat(engine): Spielfigur läuft zum Klickpunkt (FA-E-07)",
  "docs: Browser-Adapter und Fehleranzeige nach FA-DEV-07 nachziehen",
  "ci(repo): EP-03 EP-04 Ruleset für main",
  "wip: Fehlerraum, Kernfunktion und Error-Boundary (NF-V-04)",
  "refactor!: Ereignisse umbenennen",
  "feat(api)!: Spielstand ohne Version ablehnen",
  "fix(dev): Vorschau\n\nLängerer Text.\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n",
];

for (const msg of VALID) {
  test(`EP-06: gültige Nachricht „${msg.split("\n")[0]}“ geht durch`, () => {
    assert.equal(rule(msg), null);
  });
}

test("EP-06: Typ wip ist für Zwischenstände erlaubt, auch mit Bereich und ohne Story-ID", () => {
  assert.equal(rule("wip: Raumwechsel halb fertig"), null);
  assert.equal(rule("wip(engine): Raumwechsel halb fertig"), null);
  assert.equal(rule("WIP: Raumwechsel halb fertig"), null);
  assert.equal(rule("wip Raumwechsel halb fertig"), "commit.header_invalid");
});

const GIT_GENERATED = [
  "Merge pull request #167 from MaxNize/feat/fa-e-07-laufen",
  "Merge remote-tracking branch 'origin/main' into feat/fa-e-07-laufen\n\n# Conflicts:\n#\tREADME.md\n",
  "Merge branch 'main' into feat/x",
  'Revert "feat(engine): Raum laden"\n\nThis reverts commit 87958ba.',
  'Reapply "feat(engine): Raum laden"',
  "fixup! feat(engine): Raum laden",
  "squash! docs: Gates",
];

for (const msg of GIT_GENERATED) {
  test(`EP-06: von Git erzeugte Nachricht „${msg.split("\n")[0]}“ geht durch`, () => {
    assert.equal(rule(msg), null);
  });
}

const INVALID = [
  ["GRPI Modell update Readme", "commit.header_invalid"],
  ["feat:ohne Leerzeichen", "commit.header_invalid"],
  ["feat : Leerzeichen vor dem Doppelpunkt", "commit.header_invalid"],
  ["feature: unbekannter Typ", "commit.type_unknown"],
  ["update(engine): unbekannter Typ", "commit.type_unknown"],
  ["feat(): leerer Bereich", "commit.scope_invalid"],
  ["feat(game engine): Bereich mit Leerzeichen", "commit.scope_invalid"],
  ["feat: ", "commit.subject_empty"],
  ["feat: Kopfzeile\nText ohne Leerzeile", "commit.body_separator"],
];

for (const [msg, expected] of INVALID) {
  test(`EP-06: „${msg.split("\n")[0]}“ wird mit ${expected} abgelehnt`, () => {
    assert.equal(rule(msg), expected);
  });
}

test("EP-06: Kommentarzeilen, Schere und führende Leerzeilen zählen nicht", () => {
  const text = "\n\nfeat: Kopf\n# Kommentar\n\nText\n# ------------------------ >8 ------------------------\ndiff --git a b\n";
  assert.deepEqual(messageLines(text).map((l) => l.text), ["feat: Kopf", "", "Text"]);
  assert.equal(rule(text), null);
});

test("EP-06: leere Nachricht und Nachricht nur aus #-Zeilen werden mit commit.header_invalid abgelehnt", () => {
  assert.equal(rule(""), "commit.header_invalid");
  assert.equal(rule("#47 kaputt\n"), "commit.header_invalid");
});

test("EP-06: Fehlertext nennt Regel-ID, Datei, Zeile, Form und Beispiel", () => {
  const text = report(checkMessage("Kaputte Nachricht", ".git/COMMIT_EDITMSG"));
  assert.match(text, /^commit\.header_invalid \.git\/COMMIT_EDITMSG:1 /);
  assert.match(text, /<typ>\(<bereich>\)!: <beschreibung>/);
  assert.match(text, /Beispiel: feat\(engine\): /);
});

// Git-Repo im Temp-Ordner, das die Hooks aus .githooks/ dieses Repos nutzt.
function tempRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "commit-msg-"));
  const git = (...args) => spawnSync("git", [
    "-c", `core.hooksPath=${HOOKS}`, "-c", "user.name=Test", "-c", "user.email=test@example.invalid",
    "-c", "commit.gpgsign=false", ...args,
  ], { cwd: dir, encoding: "utf8" });
  git("init", "-q", "-b", "main");
  git.write = (file) => { fs.writeFileSync(path.join(dir, file), file); return git("add", file); };
  return git;
}

test("EP-06: commit-msg-Hook lehnt ungültige Nachricht ab und nennt die Regel", () => {
  const git = tempRepo();
  const r = git("commit", "--allow-empty", "-m", "kaputt");
  assert.notEqual(r.status, 0, "Commit hätte abgelehnt werden müssen");
  assert.match(r.stderr, /commit\.header_invalid /);
  assert.match(r.stderr, /Regel \(EP-06, Conventional Commits\)/);
  assert.equal(git("rev-parse", "--verify", "-q", "HEAD").status, 1, "es darf kein Commit entstanden sein");
});

test("EP-06: commit-msg-Hook lehnt -m mit # am Anfang ab, das Git sonst so committen würde", () => {
  const git = tempRepo();
  const r = git("commit", "--allow-empty", "-m", "#47 kaputt");
  assert.notEqual(r.status, 0, "Commit hätte abgelehnt werden müssen");
  assert.match(r.stderr, /commit\.header_invalid .*Keine Kopfzeile/);
  assert.equal(git("rev-parse", "--verify", "-q", "HEAD").status, 1, "es darf kein Commit entstanden sein");
});

test("EP-06: commit-msg-Hook lässt gültige Nachricht, Merge und Revert durch", () => {
  const git = tempRepo();
  const ok = (r) => assert.equal(r.status, 0, r.stderr);
  ok(git("commit", "--allow-empty", "-m", "feat(engine): Räume laden (FA-E-01)\n\nCo-Authored-By: Test <t@example.invalid>"));
  ok(git("checkout", "-q", "-b", "zweig"));
  ok(git.write("zweig.txt"));
  ok(git("commit", "-m", "docs: Zweig"));
  ok(git("checkout", "-q", "main"));
  ok(git.write("haupt.txt"));
  ok(git("commit", "-m", "test: Hauptlinie"));
  ok(git("merge", "--no-ff", "--no-edit", "zweig"));
  ok(git("revert", "--no-edit", "-m", "1", "HEAD"));
  assert.match(git("log", "-1", "--format=%s").stdout, /^Revert "Merge branch 'zweig'"/);
});
