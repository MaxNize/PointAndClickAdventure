// Tests zum Gerüst-Generator (FA-DEV-09): Das erzeugte Gerüst für Raum und Figur besteht den Validator mit 0 Fehlern.
// Das Gerüst landet in einer Kopie der E2E-Fixtures, damit game.json, Startraum und Spielfigur vorhanden sind.
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { repoRoot } from "../check/docs/lib.mjs";
import { validateDir } from "../content/validate.mjs";
import { scaffold } from "./scaffold.mjs";

const ROOT = repoRoot();
const FIXTURE = path.join(ROOT, "e2e", "fixtures", "content");
const SCRIPT = path.join(ROOT, "tools", "scaffold", "scaffold.mjs");

function contentCopy(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "scaffold-"));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.cpSync(FIXTURE, dir, { recursive: true });
  return dir;
}

const run = (args, cwd) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
const messages = (errors) => errors.map((e) => `${e.code} ${e.file} ${e.message}`);
const count = (svg, re) => (svg.match(re) ?? []).length;

// SVG-Regeln, die der Validator noch nicht prüft (Asset-Vertrag: README, „SVG-Regeln für alle Dateien“).
function assertSvgRules(svg) {
  assert.doesNotMatch(svg, /<(image|text|script|foreignObject|style|filter)\b/);
  assert.doesNotMatch(svg, /\son[a-z]+=/i);
  assert.doesNotMatch(svg, /href=/);
  for (const [, id] of svg.matchAll(/\sid="([^"]*)"/g)) assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
}

/** Oberste Gruppen: `<g id="…">` mit genau zwei Leerzeichen Einzug, so wie die Vorlagen sie schreiben. */
const topGroups = (svg) => [...svg.matchAll(/^ {2}<g id="([^"]+)">/gm)].map((m) => m[1]);

test("FA-DEV-09: Raumgerüst besteht den Validator mit 0 Fehlern", (t) => {
  const dir = contentCopy(t);
  const before = validateDir(dir).count;
  const written = scaffold({ kind: "room", id: "neuer-raum", dir });
  assert.deepEqual(written.map((f) => path.basename(f)), ["room.json", "room.svg"]);
  const { errors, count: after } = validateDir(dir);
  assert.deepEqual(messages(errors), []);
  assert.equal(after, before + 2);
  const json = JSON.parse(fs.readFileSync(written[0], "utf8"));
  assert.equal(json.id, "neuer-raum");
});

test("FA-DEV-09: room.svg erfüllt den Vertrag für Raum-SVGs", (t) => {
  const dir = contentCopy(t);
  const [, file] = scaffold({ kind: "room", id: "neuer-raum", dir });
  const svg = fs.readFileSync(file, "utf8");
  assert.match(svg, /<svg [^>]*viewBox="0 0 1920 1080"/);
  assert.deepEqual(topGroups(svg), ["layer-background", "hotspots"]);
  assert.equal(count(svg, /data-part=/g), 0, "Teile müssten in room.json verwendet werden");
  assertSvgRules(svg);
});

test("FA-DEV-09: Figurengerüst mit animations.json besteht den Validator mit 0 Fehlern", (t) => {
  const dir = contentCopy(t);
  const before = validateDir(dir).count;
  const written = scaffold({ kind: "character", id: "neue-figur", dir });
  assert.deepEqual(written.map((f) => path.basename(f)), ["character.json", "character.svg", "animations.json"]);
  const { errors, count: after } = validateDir(dir);
  assert.deepEqual(messages(errors), []);
  assert.equal(after, before + 3);
  const animations = JSON.parse(fs.readFileSync(written[2], "utf8"));
  for (const name of ["idle", "walk"]) assert.deepEqual(Object.keys(animations[name].views), ["side", "front", "back"]);
  assert.deepEqual(Object.keys(animations.talk.views), ["side", "front"]);
});

test("FA-DEV-09: character.svg hat drei Ansichten mit je genau einem Anker", (t) => {
  const dir = contentCopy(t);
  const [, file] = scaffold({ kind: "character", id: "neue-figur", dir });
  const svg = fs.readFileSync(file, "utf8");
  assert.match(svg, /<svg [^>]*viewBox="0 0 200 400"/);
  assert.deepEqual(topGroups(svg), ["view-side", "view-front", "view-back"]);
  for (const view of svg.split(/^ {2}<g id="view-/m).slice(1)) {
    assert.equal(count(view, /data-part="anchor"/g), 1);
    const parts = [...view.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(parts).size, parts.length, "Teilname doppelt in einer Ansicht");
  }
  assertSvgRules(svg);
});

test("FA-DEV-09: vorhandene ID bricht mit scaffold.exists ab und ändert nichts", (t) => {
  const dir = contentCopy(t);
  const file = path.join(dir, "rooms", "testraum", "room.json");
  const original = fs.readFileSync(file, "utf8");
  const r = run(["room", "testraum", "--dir", dir]);
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /^scaffold\.exists /);
  assert.equal(fs.readFileSync(file, "utf8"), original);
  assert.deepEqual(fs.readdirSync(path.dirname(file)).sort(), ["room.json", "room.svg"]);
});

test("FA-DEV-09: ungültige ID bricht mit scaffold.id-invalid ab und legt nichts an", (t) => {
  const dir = contentCopy(t);
  for (const id of ["Alte-Küche", "../raus", "a--b"]) {
    const r = run(["character", id, "--dir", dir]);
    assert.notEqual(r.status, 0, id);
    assert.match(r.stderr, /^scaffold\.id-invalid /, id);
  }
  assert.deepEqual(fs.readdirSync(path.join(dir, "characters")).sort(), ["figur-a", "figur-b", "figur-c"]);
});

test("FA-DEV-09: unbekannter Typ und fehlende Argumente brechen mit Fehlercode ab", (t) => {
  const dir = contentCopy(t);
  const item = run(["item", "trank", "--dir", dir]);
  assert.notEqual(item.status, 0);
  assert.match(item.stderr, /^scaffold\.kind-unknown /);
  const usage = run(["room"]);
  assert.notEqual(usage.status, 0);
  assert.match(usage.stderr, /^scaffold\.usage /);
});

test("FA-DEV-09: Aufruf über die Kommandozeile legt Raum in einen neuen Inhaltsordner an", (t) => {
  const dir = path.join(contentCopy(t), "leer");
  const r = run(["room", "erster-raum", "--dir", dir]);
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /angelegt .*room\.json/);
  assert.ok(fs.existsSync(path.join(dir, "rooms", "erster-raum", "room.svg")));
});

test("FA-DEV-09: ohne --dir landet das Gerüst unter content/ im aktuellen Ordner", (t) => {
  const cwd = contentCopy(t);
  const r = run(["character", "held"], cwd);
  assert.equal(r.status, 0, r.stderr);
  for (const f of ["character.json", "character.svg", "animations.json"])
    assert.ok(fs.existsSync(path.join(cwd, "content", "characters", "held", f)), f);
});
