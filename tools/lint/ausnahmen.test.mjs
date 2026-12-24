// Tests der Ausnahmeliste zu NF-W-04 und NF-W-05 (ausnahmen.mjs): Sie deckt nur, was drinsteht, und wird nie größer.
import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { LISTE, gewachsen, ladeBasis, ladeListe, nachgezogen, schreibe } from "./ausnahmen.mjs";
import { gegenMain, pruefeListe } from "./lint.mjs";

const komplex = (name, wert) => ({ ruleId: "complexity", severity: 2, message: `${name} has a complexity of ${wert}. Maximum allowed is 10.` });
const lang = (wert) => ({ ruleId: "max-lines", severity: 2, message: `File has too many lines (${wert}). Maximum allowed is 200.` });
const f = "Function 'f'";
const eintrag = (werte, zeilen) => ({ complexity: { [f]: werte }, ...(zeilen ? { "max-lines": zeilen } : {}) });

// Ein Ordner mit der Datei a.ts, deren ESLint-Meldungen der Test vorgibt. main hat dieselbe Liste, wenn nicht anders gesagt.
function pruefe(messages, liste, { main = liste } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ausnahmen-"));
  fs.writeFileSync(path.join(root, "a.ts"), "");
  const results = [{ filePath: path.join(root, "a.ts"), messages }];
  const r = pruefeListe(root, results, liste, { basis: main ? { liste: main } : { fehlt: true }, ci: true });
  return { offen: r.offen[0].messages.length, regeln: r.probleme.map((p) => p.rule), kleiner: r.kleiner() };
}
const ok = { offen: 0, regeln: [] };
const kurz = ({ offen, regeln }) => ({ offen, regeln });

test("NF-W-04, NF-W-05: genau die eingetragenen Werte sind gedeckt", () => {
  assert.deepEqual(kurz(pruefe([komplex(f, 14), komplex(f, 48), lang(310)], { dateien: { "a.ts": eintrag([48, 14], 310) } })), ok);
});

test("NF-W-04, NF-W-05: Fund ohne Eintrag bleibt rot", () => {
  assert.equal(pruefe([komplex(f, 11), lang(201)], { dateien: {} }).offen, 2);
  assert.equal(pruefe([komplex("Function 'neu'", 11)], { dateien: { "a.ts": eintrag([48]) } }).offen, 1);
});

test("NF-W-04, NF-W-05: höherer Wert als eingetragen bleibt rot", () => {
  assert.equal(pruefe([komplex(f, 49)], { dateien: { "a.ts": eintrag([48]) } }).offen, 1);
  assert.equal(pruefe([lang(311)], { dateien: { "a.ts": { "max-lines": 310 } } }).offen, 1);
});

test("NF-W-04: eine weitere Funktion gleichen Namens bleibt rot", () => {
  assert.equal(pruefe([komplex(f, 48), komplex(f, 14), komplex(f, 11)], { dateien: { "a.ts": eintrag([48, 14]) } }).offen, 1);
  assert.equal(pruefe([komplex(f, 48), komplex(f, 20)], { dateien: { "a.ts": eintrag([48, 14]) } }).offen, 1);
});

test("NF-W-04: andere Regeln und unbekannter Wortlaut sind nie gedeckt", () => {
  const liste = { dateien: { "a.ts": eintrag([48]) } };
  assert.equal(pruefe([komplex(f, 48), { ruleId: "no-restricted-imports", severity: 2, message: "x" }], liste).offen, 1);
  assert.equal(pruefe([komplex(f, 48), { ruleId: "complexity", severity: 2, message: "anders" }], liste).offen, 1);
});

test("NF-W-04, NF-W-05: besserer oder verschwundener Fund meldet lint.exception_stale", () => {
  assert.deepEqual(pruefe([komplex(f, 20)], { dateien: { "a.ts": eintrag([48]) } }).regeln, ["lint.exception_stale"]);
  assert.deepEqual(pruefe([], { dateien: { "a.ts": { "max-lines": 310 } } }).regeln, ["lint.exception_stale"]);
});

test("NF-W-04, NF-W-05: Eintrag zu fehlender Datei ist nur während der Übertragung erlaubt", () => {
  const dateien = { "engine3d/kommt.ts": eintrag([12]) };
  assert.deepEqual(kurz(pruefe([], { uebertragung: true, dateien })), ok);
  assert.deepEqual(pruefe([], { dateien }).regeln, ["lint.exception_stale"]);
  assert.deepEqual(pruefe([komplex(f, 48)], { uebertragung: true, dateien: { "a.ts": eintrag([48]) } }).regeln, ["lint.exception_stale"], "alle da: Feld entfällt");
});

test("NF-W-04, NF-W-05: Liste größer als auf main meldet lint.exception_grown", () => {
  const liste = { dateien: { "a.ts": eintrag([48, 14], 310) } }, messages = [komplex(f, 48), komplex(f, 14), lang(310)];
  for (const main of [{ dateien: {} }, { dateien: { "a.ts": eintrag([48], 310) } }, { dateien: { "a.ts": eintrag([47, 14], 310) } }, { dateien: { "a.ts": eintrag([48, 14], 309) } }]) {
    const r = pruefe(messages, liste, { main });
    assert.ok(r.regeln.length && r.regeln.every((x) => x === "lint.exception_grown"), JSON.stringify(main));
  }
  assert.deepEqual(kurz(pruefe(messages, liste, { main: { dateien: { "a.ts": eintrag([50, 14, 11], 400), "b.ts": eintrag([11]) } } })), ok, "kleiner ist erlaubt");
  assert.equal(gewachsen({ uebertragung: true, dateien: {} }, { dateien: {} }).length, 1, "das Feld kommt nicht zurück");
});

test("NF-W-04, NF-W-05: ohne Liste auf main entfällt der Vergleich, ohne origin/main ist er in der CI rot", () => {
  const liste = { dateien: { "a.ts": eintrag([48]) } };
  assert.deepEqual(gegenMain(".", liste, { basis: { fehlt: true }, ci: true }), []);
  assert.equal(gegenMain(".", liste, { basis: { unbekannt: true }, ci: true })[0].rule, "lint.exception_base_missing");
  assert.deepEqual(gegenMain(".", liste, { basis: { unbekannt: true }, ci: false }), []);
});

// Leeres Repo. `stand` committet eine Liste (null löscht sie), `main` setzt origin/main auf HEAD.
function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ausnahmen-git-"));
  const git = (...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=", ...args], { cwd: dir, encoding: "utf8", stdio: "pipe" });
  const stand = (liste) => {
    fs.rmSync(path.join(dir, LISTE), { force: true });
    fs.mkdirSync(path.join(dir, path.dirname(LISTE)), { recursive: true });
    if (liste) schreibe(dir, liste);
    git("add", "-A"); git("commit", "-q", "--allow-empty", "-m", "stand");
  };
  git("init", "-q", "-b", "main");
  return { dir, git, stand, main: () => git("update-ref", "refs/remotes/origin/main", "HEAD") };
}
const mit = (wert) => ({ dateien: { "a.ts": eintrag([wert]) } });

test("NF-W-04, NF-W-05: verglichen wird mit dem Stand von main, von dem der Branch ausgeht", () => {
  const { dir, git, stand, main } = repo();
  stand(null);
  assert.deepEqual(ladeBasis(dir), { unbekannt: true }, "ohne origin/main");
  main(); git("switch", "-q", "-c", "erster"); stand(mit(48));
  assert.deepEqual(ladeBasis(dir), { fehlt: true }, "noch nie da gewesen");
  main(); git("switch", "-q", "-c", "alt"); stand(mit(48));
  git("switch", "-q", "erster"); stand(mit(20)); main();
  git("switch", "-q", "alt");
  assert.deepEqual(ladeBasis(dir).liste, mit(48), "main ist inzwischen kleiner, der Branch bleibt grün");
  git("merge", "-q", "--no-edit", "erster");
  assert.deepEqual(ladeBasis(dir).liste, mit(20), "Merge-Commit wie in der CI: Spitze von main");
  schreibe(dir, mit(99));
  assert.deepEqual(ladeListe(dir), mit(99));
});

test("NF-W-04, NF-W-05: auf main zählt der erste Elterncommit, ein Wachsen fällt auch dort auf", () => {
  const { dir, git, stand, main } = repo();
  stand(null); stand(mit(20)); git("switch", "-q", "-c", "branch"); stand(mit(48));
  git("switch", "-q", "main"); git("merge", "-q", "--no-ff", "--no-edit", "branch"); main();
  assert.deepEqual(ladeBasis(dir).liste, mit(20));
  assert.deepEqual(gegenMain(dir, ladeListe(dir), { ci: true }).map((p) => p.rule), ["lint.exception_grown"]);
});

test("NF-W-04, NF-W-05: eine auf main gelöschte Liste zählt als leer und lässt sich nicht neu anlegen", () => {
  const { dir, git, stand, main } = repo();
  stand(null); git("branch", "ohne"); stand(mit(48)); stand(null); main();
  git("switch", "-q", "-c", "neu"); stand(mit(12));
  assert.deepEqual(ladeBasis(dir), { liste: { dateien: {} } });
  assert.deepEqual(gegenMain(dir, ladeListe(dir), { ci: true }).map((p) => p.rule), ["lint.exception_grown"]);
  // Gelöscht durch einen Merge, der den Stand eines Branches ohne Liste übernimmt.
  git("switch", "-q", "ohne"); stand(null); git("switch", "-q", "-c", "mitliste", "main~1");
  git("merge", "-q", "--no-commit", "--no-ff", "ohne"); stand(null); main();
  git("switch", "-q", "-c", "neu2"); stand(mit(12));
  assert.deepEqual(ladeBasis(dir), { liste: { dateien: {} } });
});

test("NF-W-04, NF-W-05: --nachziehen schreibt nur nach unten und fügt nichts hinzu", () => {
  const liste = { dateien: { "a.ts": eintrag([48, 14], 310), "weg.ts": eintrag([12]) } };
  assert.deepEqual(pruefe([komplex(f, 60), komplex("Function 'neu'", 30), lang(250)], liste).kleiner, { dateien: { "a.ts": eintrag([48], 250) } });
  assert.deepEqual(nachgezogen({ uebertragung: true, dateien: { "kommt.ts": eintrag([12]) } }, {}, () => false), { uebertragung: true, dateien: { "kommt.ts": eintrag([12]) } });
  assert.deepEqual(nachgezogen({ uebertragung: true, dateien: { "a.ts": eintrag([12]) } }, { "a.ts": eintrag([12]) }, () => true), { dateien: { "a.ts": eintrag([12]) } });
});
