// Tests für das Auflösen eines Raums beim Betreten (NF-V-04 Fehlerraum). Grundlage ist der Testraum aus e2e/fixtures.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { resolveRoom, resolveStartRoom } from "./resolveRoom.ts";
import { validateContent } from "./validate.ts";

const FIXTURE = path.join(repoRoot(), "e2e", "fixtures", "content");
const ROOM_JSON = "content/rooms/testraum/room.json";

const fixture = () => readContent(FIXTURE).files;

/** Lädt die Dateien und löst den Raum auf. Eine Ausnahme ließe den Test scheitern. */
function resolve(files, roomId = "testraum", extraErrors = []) {
  const { content, errors } = validateContent(files);
  return resolveRoom(content, [...extraErrors, ...errors], roomId);
}

test("NF-V-04: gültiger Raum wird geprüft geliefert", () => {
  const r = resolve(fixture());
  assert.equal(r.ok, true);
  assert.equal(r.room.def.id, "testraum");
  assert.equal(r.room.file, ROOM_JSON);
});

test("NF-V-04: Schemaverstoß in room.json liefert content.schema statt einer Ausnahme", () => {
  const files = fixture();
  files[ROOM_JSON] = { ...files[ROOM_JSON], walkable: "kaputt" };
  let r;
  assert.doesNotThrow(() => (r = resolve(files)));
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "content.schema");
  assert.equal(r.error.file, ROOM_JSON);
  assert.match(r.error.message, /^walkable/);
});

test("NF-V-04: fehlendes room.svg liefert room.svg-missing statt einer Ausnahme", () => {
  const files = fixture();
  delete files["content/rooms/testraum/room.svg"];
  let r;
  assert.doesNotThrow(() => (r = resolve(files)));
  assert.deepEqual(r, {
    ok: false, error: { code: "room.svg-missing", file: ROOM_JSON, message: "room.svg fehlt neben room.json" },
  });
});

test("NF-V-04: Fehler der Raumdatei hat Vorrang vor dem Folgefehler in game.json", () => {
  const files = fixture();
  files[ROOM_JSON] = { ...files[ROOM_JSON], schemaVersion: 2 };
  const { content, errors } = validateContent(files);
  assert.ok(errors.some((e) => e.code === "content.ref-missing" && e.file === "content/game.json"), "Folgefehler");
  // Reihenfolge umdrehen: Auch wenn der Folgefehler vorn steht, zählt der Fehler der Raumdatei.
  const r = resolveStartRoom(content, [...errors].reverse());
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "content.schema");
  assert.equal(r.error.file, ROOM_JSON);
});

test("NF-V-04: kaputtes JSON aus dem Adapter wird als Fehler des Raums geliefert", () => {
  const files = fixture();
  delete files[ROOM_JSON];
  const jsonError = { code: "content.json-invalid", file: ROOM_JSON, message: "kein gültiges JSON: Unexpected end" };
  assert.deepEqual(resolve(files, "testraum", [jsonError]), { ok: false, error: jsonError });
});

test("NF-V-04: unbekannte Raum-ID liefert content.ref-missing", () => {
  assert.deepEqual(resolve(fixture(), "gibt-es-nicht"), {
    ok: false,
    error: { code: "content.ref-missing", file: "content/rooms/gibt-es-nicht/room.json", message: "Raum „gibt-es-nicht“ gibt es nicht" },
  });
});

test("NF-V-04: Startraum ohne game.json liefert content.game-missing", () => {
  const files = fixture();
  delete files["content/game.json"];
  const { content, errors } = validateContent(files);
  const r = resolveStartRoom(content, errors);
  assert.equal(r.ok, false);
  assert.equal(r.error.code, "content.game-missing");
  assert.equal(r.error.file, "content/game.json");
});

test("NF-V-04: Startraum mit gültigem Inhalt ist der Testraum", () => {
  const { content, errors } = validateContent(fixture());
  const r = resolveStartRoom(content, errors);
  assert.equal(r.ok, true);
  assert.equal(r.room.def.id, "testraum");
});
