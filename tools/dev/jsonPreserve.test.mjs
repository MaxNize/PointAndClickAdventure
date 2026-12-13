// Tests zu FA-DEV-26 „Dateiformat erhalten“: Der Schreibweg lässt jede Zeile ohne geänderten Wert unverändert, dazu
// Zeilenenden und Dateiende. Je Schreibfall (Polygonpunkt, Drehpunkt, height, speed, duration) eine kompakte Datei (die
// echte aus demo/) und eine eingerückte (dieselbe mit JSON.stringify(…, null, 2), Format von e2e/fixtures/content),
// je mit \n und \r\n, mit und ohne Zeilenumbruch am Dateiende. Die neuen Dokumente bauen die echten Funktionen von
// Raum-Overlay und Pivot-Editor wie im Browser. Geschrieben wird nur in Temp-Ordner.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateDir } from "../content/validate.mjs";
import { applyPivots, setPivot } from "../../src/engine/dev/drehpunkte/pivotEdit.ts";
import { applyWalkable, movePoint } from "../../src/engine/dev/raum-overlay/walkableEdit.ts";
import { createHandler, writeContentFile } from "./devContent.mjs";
import { preserveJson } from "./jsonPreserve.mjs";

const DEMO = fileURLToPath(new URL("../../demo", import.meta.url));
const FILES = {
  room: "rooms/buehne/room.json",
  character: "characters/hubert/character.json",
  animations: "characters/hubert/animations.json",
};
/** Dateitext mit \n, unabhängig davon, wie Git die Arbeitskopie auscheckt. */
const demoText = (key) => fs.readFileSync(path.join(DEMO, FILES[key]), "utf8").replaceAll("\r\n", "\n");
const FORMATS = { kompakt: (t) => t, eingerückt: (t) => `${JSON.stringify(JSON.parse(t), null, 2)}\n` };
const ENDINGS = { LF: "\n", CRLF: "\r\n" };
/** Text mit \n auf Zeilenende `eol` und Dateiende mit (`eof`) oder ohne Zeilenumbruch bringen. */
const withEnding = (t, eol, eof) => t.replace(/\n$/, "").replaceAll("\n", eol) + (eof ? eol : "");
const set = (key, v) => (d) => ({ ...d, [key]: v });
const sameDoc = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// `tokens`: neue Werte, von denen jede abweichende Zeile einen enthält. `lines`: so viele Zeilen ändern sich.
// `insert`: Zeilen, die neu dazukommen (neues Mitglied mehrzeilig); dann bekommt nur die Zeile davor ein Komma.
const CASES = [
  {
    name: "Polygonpunkt in walkable.outer", file: "room", tokens: ["1490", "695"], lines: { kompakt: 1, eingerückt: 2 },
    change: (d) => applyWalkable(d, movePoint(d.walkable, { ring: 0, index: 2 }, [1490, 695])),
  },
  {
    name: "Polygonpunkt in walkable.holes", file: "room", tokens: ["895", "645"], lines: { kompakt: 1, eingerückt: 2 },
    change: (d) => applyWalkable(d, movePoint(d.walkable, { ring: 1, index: 3 }, [895, 645])),
  },
  {
    name: "Drehpunkt geändert", file: "character", tokens: ["204", "226"], lines: { kompakt: 1, eingerückt: 2 },
    change: (d) => applyPivots(d, setPivot({}, "side", "kopf", [204, 226])),
  },
  {
    name: "Drehpunkt für ein neues Teil", file: "character", tokens: ['"besen": [236'], lines: { kompakt: 1, eingerückt: 0 },
    insert: { eingerückt: ['      "besen": [', "        236,", "        300", "      ]"] },
    change: (d) => applyPivots(d, setPivot({}, "side", "besen", [236, 300])),
  },
  { name: "height", file: "character", tokens: ['"height": 560'], lines: { kompakt: 1, eingerückt: 1 }, change: set("height", 560) },
  { name: "speed", file: "character", tokens: ['"speed": 240'], lines: { kompakt: 1, eingerückt: 1 }, change: set("speed", 240) },
  {
    name: "duration", file: "animations", tokens: ['"duration": 4.5'], lines: { kompakt: 1, eingerückt: 1 },
    change: (d) => ({ ...d, idle: { ...d.idle, duration: 4.5 } }),
  },
];

/** Alte und neue Zeilen zwischen dem gleichen Anfang und dem gleichen Ende der beiden Texte. */
function middle(oldText, newText, eol) {
  const a = oldText.split(eol);
  const b = newText.split(eol);
  let p = 0;
  while (p < Math.min(a.length, b.length) && a[p] === b[p]) p++;
  let s = 0;
  while (s < Math.min(a.length, b.length) - p && a.at(-1 - s) === b.at(-1 - s)) s++;
  return { removed: a.slice(p, a.length - s), added: b.slice(p, b.length - s) };
}

/** Abweichende Zeilen gleicher Position, die keinen der neuen Werte `tokens` enthalten. */
function changedWithoutValue(removed, added, tokens) {
  const changed = removed.map((line, i) => [line, added[i]]).filter(([o, n]) => o !== n);
  return { changed: changed.length, without: changed.filter(([, n]) => !tokens.some((t) => n.includes(t))) };
}

function tempFile(key, text) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fa-dev-26-")), "content");
  const file = path.join(dir, FILES[key]);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
  return { dir, file, logical: `content/${FILES[key]}` };
}

function assertEndings(result, eol, eof) {
  const foreign = eol === "\n" ? /\r/ : /\r(?!\n)|(?<!\r)\n/;
  assert.equal(foreign.test(result), false, `nur ${JSON.stringify(eol)} als Zeilenende`);
  assert.equal(result.endsWith(eol), eof, "Dateiende wie im Original");
}

function assertLines(c, format, oldText, result, eol) {
  const insert = c.insert?.[format];
  if (insert) {
    // Alte Zeilen alle gleich, nur die erste abweichende bekommt ein Komma, dahinter die neuen Zeilen.
    const [a, b] = [oldText.split(eol), result.split(eol)];
    const k = a.findIndex((line, i) => line !== b[i]);
    assert.deepEqual(b, [...a.slice(0, k), `${a[k]},`, ...insert, ...a.slice(k + 1)]);
    return;
  }
  const { removed, added } = middle(oldText, result, eol);
  assert.equal(removed.length, added.length, "keine Zeile dazu oder weg");
  const { changed, without } = changedWithoutValue(removed, added, c.tokens);
  assert.deepEqual(without, [], "abweichende Zeilen ohne geänderten Wert");
  assert.equal(changed, c.lines[format]);
}

// Einzige Ausnahme: Ein neues Mitglied in einer mehrzeiligen Datei braucht ein Komma hinter dem letzten Geschwister.
const expectation = (c, format) =>
  c.insert?.[format] ? "nur neue Zeilen, die Zeile davor bekommt ein Komma" : "0 Zeilen ohne geänderten Wert abweichend";

for (const c of CASES)
  for (const [format, shape] of Object.entries(FORMATS))
    for (const [eolName, eol] of Object.entries(ENDINGS))
      for (const eof of [true, false])
        test(`FA-DEV-26: ${c.name}, ${format}, ${eolName}, ${eof ? "mit" : "ohne"} Umbruch am Dateiende: ${expectation(c, format)}`, () => {
          const oldText = withEnding(shape(demoText(c.file)), eol, eof);
          const next = c.change(JSON.parse(oldText));
          const { dir, file, logical } = tempFile(c.file, oldText);
          writeContentFile(dir, logical, JSON.stringify(next));
          const result = fs.readFileSync(file, "utf8");
          assert.ok(sameDoc(JSON.parse(result), next), "Datei liest sich als neues Dokument, gleiche Schlüsselreihenfolge");
          assertEndings(result, eol, eof);
          assertLines(c, format, oldText, result, eol);
        });

// Validator: alle Schreibfälle nacheinander in einer Kopie von demo/, jeweils frisch gelesen wie die Werkzeuge.
for (const [format, shape] of Object.entries(FORMATS))
  for (const [eolName, eol] of Object.entries(ENDINGS))
    test(`FA-DEV-26: alle Schreibfälle in einer Kopie von demo/ (${format}, ${eolName}): Validator 0 Fehler`, () => {
      const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "fa-dev-26-demo-")), "demo");
      fs.cpSync(DEMO, dir, { recursive: true });
      for (const key of Object.keys(FILES)) fs.writeFileSync(path.join(dir, FILES[key]), withEnding(shape(demoText(key)), eol, true));
      for (const c of CASES) {
        const doc = JSON.parse(fs.readFileSync(path.join(dir, FILES[c.file]), "utf8"));
        writeContentFile(dir, `content/${FILES[c.file]}`, JSON.stringify(c.change(doc)));
      }
      assert.deepEqual(validateDir(dir).errors, []);
    });

// Grenzfälle außerhalb der fünf Schreibfälle: der kleinste umschließende Wert wird neu geschrieben.

test("FA-DEV-26: neuer Keyframe in kompakter animations.json: eine Zeile dazu im Stil der Nachbarn, davor nur ein Komma", () => {
  const oldText = withEnding(demoText("animations"), "\r\n", true);
  const next = JSON.parse(oldText);
  next.idle.views.side.tracks[0].keyframes.push({ t: 4.5, y: 1 });
  const { removed, added } = middle(oldText, preserveJson(oldText, next), "\r\n");
  assert.deepEqual(removed, ['              {"t": 4, "y": 0}']);
  assert.deepEqual(added, ['              {"t": 4, "y": 0},', '              {"t": 4.5, "y": 1}']);
});

test("FA-DEV-26: entfernter Schlüssel: nur seine Zeile fehlt, 1.0 und alle anderen Zeilen bleiben", () => {
  const oldText = withEnding(demoText("room"), "\n", true);
  const { name, ...next } = JSON.parse(oldText);
  const { removed, added } = middle(oldText, preserveJson(oldText, next), "\n");
  assert.deepEqual([removed, added], [[`  "name": ${JSON.stringify(name)},`], []]);
});

test("FA-DEV-26: neue Ansicht in kompakten pivots: einzeilig im Stil der Geschwister, auch die Arrays darin", () => {
  const oldText = withEnding(demoText("character"), "\n", true);
  const next = JSON.parse(oldText);
  next.pivots.extra = { kopf: [1, 2], arm: [3, 4] };
  const { removed, added } = middle(oldText, preserveJson(oldText, next), "\n");
  assert.deepEqual(added, [`${removed[0]},`, '    "extra": { "kopf": [1, 2], "arm": [3, 4] }']);
});

test("FA-DEV-26: echte eingerückte Datei ohne Umbruch am Dateiende (e2e/fixtures, figur-a): nur die Zeilen der Werte ändern sich", () => {
  const fixture = fileURLToPath(new URL("../../e2e/fixtures/content/characters/figur-a/character.json", import.meta.url));
  const oldText = fs.readFileSync(fixture, "utf8").replaceAll("\r\n", "\n").replaceAll("\n", "\r\n");
  const doc = JSON.parse(oldText);
  const next = applyPivots({ ...doc, speed: 310 }, setPivot({}, "front", "kopf", [101, 116]));
  const result = preserveJson(oldText, next);
  const [a, b] = [oldText.split("\r\n"), result.split("\r\n")];
  const changed = a.flatMap((line, i) => (line === b[i] ? [] : [[line.trim(), b[i].trim()]]));
  assert.deepEqual(changed, [['"speed": 300,', '"speed": 310,'], ["100,", "101,"], ["115", "116"]]);
  assert.equal(b.length, a.length);
  assert.equal(result.endsWith("}"), oldText.endsWith("}"));
});

test("FA-DEV-26: vorhandene walkthrough.json mit anderer Schrittzahl: wie bisher 2 Leerzeichen, Zeilenende \\r\\n bleibt", () => {
  const steps = (n) => ({ schemaVersion: 1, steps: Array.from({ length: n }, (_, i) => ({ do: "walkTo", x: i, y: 2 })) });
  const oldText = JSON.stringify(steps(2), null, 2).replaceAll("\n", "\r\n") + "\r\n";
  const result = preserveJson(oldText, steps(3));
  assert.equal(result, JSON.stringify(steps(3), null, 2).replaceAll("\n", "\r\n") + "\r\n");
});

// Absicherung: Lässt sich das Format nicht erhalten, wird die Datei ganz neu geschrieben, Zeilenende und Dateiende bleiben.

const fallbacks = [
  ["die alte Datei kein gültiges JSON ist", '{\r\n  "a":\r\n', undefined],
  ["ein Schlüssel in der alten Datei doppelt steht", '{\r\n  "a": 1,\r\n  "a": 2\r\n}\r\n', undefined],
  ["das Ergebnis sich nicht als neues Dokument liest", '{\r\n  "a": 1\r\n}\r\n', () => [{ start: 0, end: 1, text: "[" }]],
];

for (const [why, oldText, edit] of fallbacks)
  test(`FA-DEV-26: ganz neu mit 2 Leerzeichen, wenn ${why}, Zeilenende und Dateiende bleiben`, () => {
    assert.equal(preserveJson(oldText, { a: 3, b: [1] }, { edit }), '{\r\n  "a": 3,\r\n  "b": [\r\n    1\r\n  ]\r\n}\r\n');
    assert.equal(preserveJson(oldText.trimEnd(), { a: 3 }, { edit }), '{\r\n  "a": 3\r\n}');
  });

test("FA-DEV-26: PUT über den Endpunkt nach GET ändert in room.json mit \\r\\n nur die Zeile des Punkts", async () => {
  const oldText = withEnding(demoText("room"), "\r\n", true);
  const { dir, file, logical } = tempFile("room", oldText);
  const server = http.createServer(createHandler(dir));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const url = `http://127.0.0.1:${server.address().port}/?path=${encodeURIComponent(logical)}`;
  try {
    const doc = JSON.parse(await (await fetch(url)).text());
    const body = JSON.stringify(applyWalkable(doc, movePoint(doc.walkable, { ring: 0, index: 0 }, [610, 575])));
    const res = await fetch(url, { method: "PUT", body, headers: { "Content-Type": "application/json" } });
    assert.equal(res.status, 200);
  } finally {
    server.close();
  }
  const { removed, added } = middle(oldText, fs.readFileSync(file, "utf8"), "\r\n");
  assert.deepEqual(removed.map((l) => l.replace("[600, 570]", "[610, 575]")), added);
  assert.equal(added.length, 1);
});
