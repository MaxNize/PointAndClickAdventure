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
function pruefe(messages, liste, { main = liste, suppressed = [] } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ausnahmen-"));
  fs.writeFileSync(path.join(root, "a.ts"), "");
  const results = [{ filePath: path.join(root, "a.ts"), messages, suppressedMessages: suppressed }];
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

test("NF-W-04, NF-W-05: die Basis kommt aus Git, nicht aus dem Arbeitsordner", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ausnahmen-git-"));
  const git = (...a) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.invalid", "-c", "commit.gpgsign=false", "-c", "core.hooksPath=", ...a], { cwd: dir, stdio: "ignore" });
  git("init", "-q");
  assert.deepEqual(ladeBasis(dir), { unbekannt: true });
  git("commit", "-q", "--allow-empty", "-m", "leer");
  git("update-ref", "refs/remotes/origin/main", "HEAD");
  assert.deepEqual(ladeBasis(dir), { fehlt: true });
  fs.mkdirSync(path.join(dir, path.dirname(LISTE)), { recursive: true });
  schreibe(dir, { dateien: { "a.ts": eintrag([12]) } });
  git("add", "."); git("commit", "-q", "-m", "liste"); git("update-ref", "refs/remotes/origin/main", "HEAD");
  schreibe(dir, { dateien: { "a.ts": eintrag([99]) } });
  assert.deepEqual(ladeBasis(dir).liste, { dateien: { "a.ts": eintrag([12]) } });
  assert.deepEqual(ladeListe(dir), { dateien: { "a.ts": eintrag([99]) } });
});

test("NF-W-04, NF-W-05: --nachziehen schreibt nur nach unten und fügt nichts hinzu", () => {
  const liste = { dateien: { "a.ts": eintrag([48, 14], 310), "weg.ts": eintrag([12]) } };
  assert.deepEqual(pruefe([komplex(f, 60), komplex("Function 'neu'", 30), lang(250)], liste).kleiner, { dateien: { "a.ts": eintrag([48], 250) } });
  assert.deepEqual(nachgezogen({ uebertragung: true, dateien: { "kommt.ts": eintrag([12]) } }, {}, () => false), { uebertragung: true, dateien: { "kommt.ts": eintrag([12]) } });
  assert.deepEqual(nachgezogen({ uebertragung: true, dateien: { "a.ts": eintrag([12]) } }, { "a.ts": eintrag([12]) }, () => true), { dateien: { "a.ts": eintrag([12]) } });
});

test("NF-W-04, NF-W-05: eslint-disable für eine der Regeln meldet lint.disable_forbidden", () => {
  assert.deepEqual(pruefe([], { dateien: {} }, { suppressed: [{ ...komplex(f, 30), line: 3 }] }).regeln, ["lint.disable_forbidden"]);
  assert.deepEqual(pruefe([], { dateien: {} }, { suppressed: [{ ruleId: "no-restricted-globals", line: 1 }] }).regeln, []);
});
