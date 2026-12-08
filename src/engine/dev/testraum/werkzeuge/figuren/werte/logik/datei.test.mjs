// Tests zum Speichern im Werkzeug „Werte“ (FA-DEV-22): nur geänderte Felder, Reihenfolge der Schlüssel erhalten, nur
// Dateien mit Änderungen, kaputte Datei: Fehler mit Code und nichts geschrieben, teilweises Schreiben nennt beide
// Dateien, Erkennung einer Umformatierung durch den Schreibweg.
import test from "node:test";
import assert from "node:assert/strict";
import { animationsFile, applyToAnimations, applyToCharacter, filesFor, reformats, saveError, saveOverride } from "./datei.ts";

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

test("FA-DEV-22: scheitert das zweite Schreiben, nennt der Fehler die geschriebene und die nicht geschriebene Datei", async () => {
  const files = { [FILE]: character, [ANIMS]: animations };
  const io = memoryIo(files);
  const write = io.write;
  io.write = async (path, data) => {
    if (path === ANIMS) throw Object.assign(new Error("dev.write-failed: Platte voll"), { code: "dev.write-failed" });
    return write(path, data);
  };
  const error = await saveOverride({ file: FILE }, { speed: 600, duration: { walk: 1 } }, io).catch((e) => e);
  assert.equal(error.code, "dev.write-failed");
  assert.match(error.message, new RegExp(`Geschrieben: ${FILE}\\. Nicht geschrieben: ${ANIMS} \\(dev\\.write-failed: Platte voll\\)`));
  assert.equal(files[FILE].speed, 600, "erste Datei steht schon auf der Platte");
  const first = await saveOverride({ file: FILE }, { speed: 700 }, { read: io.read, write: async () => { throw new Error("weg"); } }).catch((e) => e);
  assert.equal(first.code, "testraum.werte-save-failed");
  assert.doesNotMatch(first.message, /Geschrieben:/);
  assert.match(first.message, /Nicht geschrieben: content\/characters\/figur-a\/character\.json/);
});

test("FA-DEV-22: Animation „constructor“ gibt es in keiner Datei, Speichern meldet sie statt sie zu erfinden", async () => {
  const io = memoryIo({ [FILE]: character, [ANIMS]: animations });
  const error = await saveOverride({ file: FILE }, { duration: { constructor: 1 } }, io).catch((e) => e);
  assert.equal(error.code, "testraum.werte-file-invalid");
  assert.deepEqual(filesFor({ file: FILE }, { height: 1 }), [FILE]);
  assert.deepEqual(filesFor({ file: FILE }, { duration: { walk: 1 } }), [ANIMS]);
  assert.deepEqual(filesFor({ file: FILE }, {}), []);
});

test("FA-DEV-22: Umformatieren erkannt: kompakte Datei ja, 2 Leerzeichen nein (auch mit CRLF, ohne Zeilenumbruch am Ende)", () => {
  const pretty = JSON.stringify(character, null, 2);
  assert.equal(reformats(`${pretty}\n`), false);
  assert.equal(reformats(pretty), false, "ohne Zeilenumbruch am Ende");
  assert.equal(reformats(pretty.replace(/\n/g, "\r\n")), false, "CRLF");
  assert.equal(reformats(JSON.stringify(character)), true, "kompakt");
  assert.equal(reformats(JSON.stringify(character, null, 4)), true, "4 Leerzeichen");
  assert.equal(reformats('{ "a": [1, 2] }'), true, "Arrays in einer Zeile");
  assert.equal(reformats("kein json"), false);
});
