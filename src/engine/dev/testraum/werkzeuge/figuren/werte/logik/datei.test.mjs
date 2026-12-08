// Tests zum Speichern im Werkzeug „Werte“ (FA-DEV-22): nur geänderte Felder, Reihenfolge der Schlüssel erhalten, nur
// Dateien mit Änderungen, kaputte Datei: Fehler mit Code und nichts geschrieben.
import test from "node:test";
import assert from "node:assert/strict";
import { animationsFile, applyToAnimations, applyToCharacter, saveError, saveOverride } from "./datei.ts";

const FILE = "content/characters/figur-a/character.json";
const ANIMS = "content/characters/figur-a/animations.json";
const character = { schemaVersion: 1, id: "figur-a", name: "A", height: 300, speed: 300, textColor: "#ffffff", pivots: {} };
const animations = { idle: { loop: true, duration: 2, views: {} }, walk: { loop: true, duration: 0.8, views: {} } };

/** Ein-/Ausgabe im Speicher, zeichnet Lesen und Schreiben auf. */
function memoryIo(files) {
  const log = [];
  return {
    log,
    read: async (path) => (log.push(`read ${path}`), structuredClone(files[path])),
    write: async (path, data) => (log.push(`write ${path}`), (files[path] = data)),
  };
}

test("FA-DEV-22: character.json bekommt nur height/speed, Reihenfolge der Schlüssel bleibt", () => {
  const out = applyToCharacter(FILE, character, { speed: 600 });
  assert.equal(JSON.stringify(out), JSON.stringify({ ...character, speed: 600 }));
  assert.deepEqual(Object.keys(out), Object.keys(character));
});

test("FA-DEV-22: animations.json bekommt nur duration, andere Animationen unverändert", () => {
  const out = applyToAnimations(ANIMS, animations, { walk: 0.5 });
  assert.equal(JSON.stringify(out), JSON.stringify({ ...animations, walk: { ...animations.walk, duration: 0.5 } }));
  assert.equal(animationsFile(FILE), ANIMS);
});

test("FA-DEV-22: Speichern schreibt nur Dateien mit Änderungen", async () => {
  const files = { [FILE]: character, [ANIMS]: animations };
  const io = memoryIo(files);
  assert.deepEqual(await saveOverride({ file: FILE }, { height: 360 }, io), [FILE]);
  assert.deepEqual(io.log, [`read ${FILE}`, `write ${FILE}`]);
  assert.equal(files[FILE].height, 360);
  assert.deepEqual(await saveOverride({ file: FILE }, { speed: 450, duration: { walk: 0.5 } }, io), [FILE, ANIMS]);
  assert.equal(files[FILE].height, 360, "Wert von vorher bleibt");
  assert.equal(files[ANIMS].walk.duration, 0.5);
});

test("FA-DEV-22: kaputte Datei → Fehler mit Code, nichts geschrieben", async () => {
  const io = memoryIo({ [FILE]: character, [ANIMS]: { idle: animations.idle } });
  const error = await saveOverride({ file: FILE }, { speed: 600, duration: { walk: 0.5 } }, io).catch((e) => e);
  assert.equal(error.code, "testraum.werte-file-invalid");
  assert.deepEqual(io.log.filter((l) => l.startsWith("write")), []);
  assert.throws(() => applyToCharacter(FILE, [1], {}), /testraum\.werte-file-invalid/);
  assert.deepEqual(saveError(error).code, "testraum.werte-file-invalid");
  assert.deepEqual(saveError(Object.assign(new Error("x"), { code: "dev.unreachable" })).code, "dev.unreachable");
  assert.deepEqual(saveError("kaputt"), { code: "testraum.werte-save-failed", message: "kaputt" });
});
