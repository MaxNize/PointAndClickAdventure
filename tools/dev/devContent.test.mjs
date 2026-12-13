// Tests des Schreibwegs /__dev/content (FA-DEV-10): Pfadprüfung, Format beim Schreiben, Fehlercodes des Endpunkts.
// Jeder Test arbeitet in einem eigenen Temp-Ordner, nie in e2e/fixtures/content.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { createHandler, formatJson, resolveContentPath, writeContentFile } from "./devContent.mjs";

const ROOM = '{\n  "id": "a",\n  "walkable": { "outer": [[1, 2]] }\n}';

function tempContent() {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), "fa-dev-10-"));
  const dir = path.join(base, "content");
  fs.mkdirSync(path.join(dir, "rooms", "a"), { recursive: true });
  fs.writeFileSync(path.join(dir, "rooms", "a", "room.json"), ROOM);
  fs.writeFileSync(path.join(dir, "rooms", "a", "room.svg"), "<svg/>");
  fs.writeFileSync(path.join(base, "outside.json"), "{}");
  return { base, dir };
}

const codeOf = (fn) => {
  try {
    fn();
  } catch (e) {
    return e.code;
  }
  return "kein Fehler";
};

test("FA-DEV-10: JSON-Datei im Inhaltsordner ist erlaubt", () => {
  const { dir } = tempContent();
  assert.equal(resolveContentPath(dir, "content/rooms/a/room.json"), path.join(dir, "rooms", "a", "room.json"));
});

const forbiddenPaths = [
  ["../ aus dem Ordner heraus", "content/../outside.json"],
  ["../ mitten im Pfad", "content/rooms/../../outside.json"],
  ["..\\ mit Backslash", "content/rooms\\..\\..\\outside.json"],
  ["absoluter Pfad mit /", "/outside.json"],
  ["absoluter Pfad hinter content/", "content//outside.json"],
  ["Laufwerksbuchstabe", "C:/outside.json"],
  ["Laufwerksbuchstabe hinter content/", "content/C:/outside.json"],
  ["UNC-Pfad", "\\\\server\\share\\x.json"],
  ["ohne content/", "rooms/a/room.json"],
  ["leerer Pfad", ""],
  ["kein Pfad", null],
];

for (const [what, p] of forbiddenPaths) {
  test(`FA-DEV-10: ${what} wird mit dev.path-forbidden abgelehnt`, () => {
    const { dir } = tempContent();
    assert.equal(codeOf(() => resolveContentPath(dir, p)), "dev.path-forbidden");
  });
}

test("FA-DEV-10: .svg und andere Endungen werden mit dev.type-forbidden abgelehnt", () => {
  const { dir } = tempContent();
  for (const p of ["content/rooms/a/room.svg", "content/rooms/a/room.json.svg", "content/rooms/a/room.JSON"])
    assert.equal(codeOf(() => resolveContentPath(dir, p)), "dev.type-forbidden", p);
});

test("FA-DEV-10: fehlende Datei wird mit dev.not-found abgelehnt, der Endpunkt legt nichts an", () => {
  const { dir } = tempContent();
  assert.equal(codeOf(() => writeContentFile(dir, "content/rooms/b/room.json", "{}")), "dev.not-found");
  assert.equal(fs.existsSync(path.join(dir, "rooms", "b")), false);
});

test("FA-DEV-10: ungültiges JSON wird mit dev.json-invalid abgelehnt, die Datei bleibt unverändert", () => {
  const { dir } = tempContent();
  assert.equal(codeOf(() => writeContentFile(dir, "content/rooms/a/room.json", '{ "id": ')), "dev.json-invalid");
  assert.equal(fs.readFileSync(path.join(dir, "rooms", "a", "room.json"), "utf8"), ROOM);
});

// Seit FA-DEV-26 gilt das volle Einrücken nur für neu angelegte Dateien. Vorhandene behalten ihr Format
// (tools/dev/jsonPreserve.test.mjs).
test("FA-DEV-10: neue Datei mit 2 Leerzeichen, Zeilenumbruch am Ende und gleicher Schlüsselreihenfolge", () => {
  const { dir } = tempContent();
  writeContentFile(dir, "content/walkthrough.json", '{"z":1,"a":{"y":[1,2],"b":true}}');
  const text = fs.readFileSync(path.join(dir, "walkthrough.json"), "utf8");
  assert.equal(text, '{\n  "z": 1,\n  "a": {\n    "y": [\n      1,\n      2\n    ],\n    "b": true\n  }\n}\n');
  assert.equal(formatJson("[]"), "[]\n");
});

test("FA-DEV-10: vorhandene Datei: Schlüsselreihenfolge wie im Body, Format der Datei bleibt (FA-DEV-26)", () => {
  const { dir } = tempContent();
  writeContentFile(dir, "content/rooms/a/room.json", '{"walkable":{"outer":[[1,2]]},"id":"b"}');
  const text = fs.readFileSync(path.join(dir, "rooms", "a", "room.json"), "utf8");
  assert.equal(text, '{\n  "walkable": { "outer": [[1, 2]] },\n  "id": "b"\n}');
});

/** Startet den Handler auf einem freien Port und schickt eine Anfrage. */
async function request(dir, { method = "GET", p, raw, body, headers = {} }) {
  const server = http.createServer(createHandler(dir));
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  try {
    const query = raw ?? (p === undefined ? "" : `?path=${encodeURIComponent(p)}`);
    const res = await fetch(`http://127.0.0.1:${port}/${query}`, { method, body, headers });
    return { status: res.status, text: await res.text() };
  } finally {
    server.close();
  }
}

const JSON_HEADERS = { "Content-Type": "application/json" };

test("FA-DEV-10: GET liefert den Dateitext unverändert", async () => {
  const { dir } = tempContent();
  const r = await request(dir, { p: "content/rooms/a/room.json" });
  assert.deepEqual(r, { status: 200, text: ROOM });
});

test("FA-DEV-10: PUT schreibt die Datei und antwortet mit dem Pfad", async () => {
  const { dir } = tempContent();
  const body = JSON.stringify({ id: "a", walkable: { outer: [[60, 660]] } });
  const r = await request(dir, { method: "PUT", p: "content/rooms/a/room.json", body, headers: JSON_HEADERS });
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(r.text), { path: "content/rooms/a/room.json" });
  const written = JSON.parse(fs.readFileSync(path.join(dir, "rooms", "a", "room.json"), "utf8"));
  assert.deepEqual(written.walkable.outer, [[60, 660]]);
});

const rejected = [
  ["%2e%2e im Pfad", { method: "PUT", raw: "?path=content/%2e%2e/outside.json", body: "{}" }, 403, "dev.path-forbidden"],
  ["../ im Pfad", { method: "PUT", p: "content/../outside.json", body: "{}" }, 403, "dev.path-forbidden"],
  [".svg", { method: "PUT", p: "content/rooms/a/room.svg", body: "{}" }, 415, "dev.type-forbidden"],
  ["ungültiges JSON", { method: "PUT", p: "content/rooms/a/room.json", body: "{" }, 400, "dev.json-invalid"],
  ["ohne Content-Type", { method: "PUT", p: "content/rooms/a/room.json", body: "{}", headers: {} }, 415, "dev.content-type"],
  ["POST", { method: "POST", p: "content/rooms/a/room.json", body: "{}" }, 405, "dev.method-not-allowed"],
  [
    "fremde Website", { method: "PUT", p: "content/rooms/a/room.json", body: "{}", headers: { ...JSON_HEADERS, Origin: "http://evil.example" } },
    403, "dev.origin-forbidden",
  ],
];

for (const [what, req, status, code] of rejected) {
  test(`FA-DEV-10: Endpunkt lehnt ${what} mit ${code} ab`, async () => {
    const { base, dir } = tempContent();
    const r = await request(dir, { headers: JSON_HEADERS, ...req });
    assert.equal(r.status, status);
    assert.equal(JSON.parse(r.text).code, code);
    assert.equal(fs.readFileSync(path.join(dir, "rooms", "a", "room.json"), "utf8"), ROOM);
    assert.equal(fs.readFileSync(path.join(base, "outside.json"), "utf8"), "{}");
  });
}

// FA-DEV-11: Der Rekorder speichert den Lösungsweg. Nur content/walkthrough.json darf PUT neu anlegen.

test("FA-DEV-11: PUT legt content/walkthrough.json neu an, GET darauf bleibt dev.not-found, bis es die Datei gibt", async () => {
  const { dir } = tempContent();
  const file = path.join(dir, "walkthrough.json");
  assert.equal(JSON.parse((await request(dir, { p: "content/walkthrough.json" })).text).code, "dev.not-found");
  const body = JSON.stringify({ schemaVersion: 1, steps: [{ do: "walkTo", x: 1, y: 2 }] });
  const r = await request(dir, { method: "PUT", p: "content/walkthrough.json", body, headers: JSON_HEADERS });
  assert.equal(r.status, 200);
  assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), JSON.parse(body));
  assert.equal((await request(dir, { p: "content/walkthrough.json" })).status, 200);
});

test("FA-DEV-11: andere fehlende Dateien legt der Endpunkt weiter nicht an, auch nicht walkthrough.json in Unterordnern", () => {
  const { dir } = tempContent();
  for (const p of ["content/states/start.json", "content/rooms/a/walkthrough.json", "content/game.json"]) {
    assert.equal(codeOf(() => writeContentFile(dir, p, "{}")), "dev.not-found", p);
    assert.equal(fs.existsSync(path.join(dir, ...p.slice("content/".length).split("/"))), false, p);
  }
});

test("FA-DEV-11: ohne Inhaltsordner legt der Endpunkt auch walkthrough.json nicht an", () => {
  const { base } = tempContent();
  const missing = path.join(base, "fehlt");
  assert.equal(codeOf(() => writeContentFile(missing, "content/walkthrough.json", "{}")), "dev.not-found");
  assert.equal(fs.existsSync(missing), false);
});

test("FA-DEV-11: walkthrough.json als Link ins Leere wird nicht neu angelegt", (t) => {
  const { base, dir } = tempContent();
  const target = path.join(base, "draussen.json");
  try {
    fs.symlinkSync(target, path.join(dir, "walkthrough.json"), "file");
  } catch {
    t.skip("symbolische Links sind hier nicht erlaubt (Windows ohne Entwicklermodus)");
    return;
  }
  assert.equal(codeOf(() => writeContentFile(dir, "content/walkthrough.json", "{}")), "dev.not-found");
  assert.equal(fs.existsSync(target), false);
});
