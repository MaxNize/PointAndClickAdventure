import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { check, findAgentsProblems } from "./check-agents.mjs";

const VALID = [
  "# AGENTS.md",
  "## Bevor du anfängst",
  "Jede Code-Aufgabe gehört zu einer Story mit ID. Ohne Story kein Code.",
  "Arbeite in einem eigenen Git-Worktree, nie im Hauptverzeichnis.",
  "## Gates",
  "Verboten: `--no-verify`, Force-Push, direkter Push auf `main`.",
  "## Bevor du „fertig“ sagst",
  "Führe `make ci` aus. Berichte Befehl und Exit-Code.",
].join("\n");

const messages = (text) => findAgentsProblems(text).map((p) => p.message);

test("EP-13: AGENTS.md mit allen Pflichtabschnitten ist ok", () => {
  assert.deepEqual(findAgentsProblems(VALID), []);
});

test("EP-13: Umformulierungen mit denselben Kernaussagen bleiben ok", () => {
  const text = VALID.replace("Story mit ID", "Story-ID").replace("Ohne Story kein Code", "ohne Story gibt es keinen Code")
    .replace("Force-Push", "force-push");
  assert.deepEqual(findAgentsProblems(text), []);
});

test("EP-13: fehlende Story-Referenz wird gemeldet", () => {
  const p = findAgentsProblems(VALID.replace("Jede Code-Aufgabe gehört zu einer Story mit ID. Ohne Story kein Code.", "Code ist willkommen."));
  assert.equal(p.length, 2);
  assert.ok(p.every((f) => f.rule === "docs.agents_section_missing" && f.file === "AGENTS.md"));
  assert.match(p[0].message, /„Story-Referenz“/);
});

test("EP-13: fehlender Gate-Lauf wird gemeldet", () => {
  const m = messages(VALID.replace("Führe `make ci` aus. Berichte Befehl und Exit-Code.", "Prüfe selbst."));
  assert.deepEqual(m, ["Pflichtabschnitt „Gate-Lauf“: Merkmal `make ci` fehlt", "Pflichtabschnitt „Gate-Lauf“: Merkmal Exit-Code fehlt"]);
});

test("EP-13: fehlende Worktree-Regel wird gemeldet", () => {
  const m = messages(VALID.replace(", nie im Hauptverzeichnis", ""));
  assert.deepEqual(m, ["Pflichtabschnitt „Worktree“: Merkmal Hauptverzeichnis fehlt"]);
});

test("EP-13: jedes fehlende Verbot wird einzeln gemeldet", () => {
  assert.deepEqual(messages(VALID.replace("`--no-verify`, ", "")), ["Pflichtabschnitt „verbotene Befehle“: Merkmal `--no-verify` fehlt"]);
  assert.deepEqual(messages(VALID.replace("Force-Push, ", "")), ["Pflichtabschnitt „verbotene Befehle“: Merkmal Force-Push fehlt"]);
  assert.deepEqual(messages(VALID.replace("Verboten: ", "")), ["Pflichtabschnitt „verbotene Befehle“: Merkmal Verboten fehlt"]);
});

test("EP-13: auskommentierte Regel zählt nicht", () => {
  const text = VALID.replace("Verboten: `--no-verify`, Force-Push, direkter Push auf `main`.", "<!-- Verboten: `--no-verify`, Force-Push -->");
  assert.equal(findAgentsProblems(text).length, 3);
});

test("EP-13: fehlende AGENTS.md wird gemeldet", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ep-13-agents-"));
  try {
    const [p] = check(dir);
    assert.equal(p.rule, "docs.agents_missing");
    fs.writeFileSync(path.join(dir, "AGENTS.md"), VALID);
    assert.deepEqual(check(dir), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
