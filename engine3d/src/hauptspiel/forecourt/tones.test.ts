// Farben des Abends: Sie stehen nur in tones.ts, sonst stimmen Himmel, Dunst und Lampen nach einer Änderung nicht mehr zusammen.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

/** Himmel und Lampen: gar keine feste Farbe. 0x000000 ist eine Lampe, deren Farbe das Programm rechnet. */
const EVENING = ["air", "index", "belly", "hands", "figures"];
/** Oberflächen: eigene Farben (`tone`) ja, festes Licht (`vec3` aus drei Zahlen) nein */
const SURFACES = ["land", "grass", "soil/node", "academy/wall"];
const HEX = /["']#[0-9a-f]{3,8}\b|\b0x(?!000000)[0-9a-f]{6}\b/gi, LIGHT = /(?<!normalize\()\bvec3\([\d.]+, [\d.]+, [\d.]+\)/g;
/** Die Glut des Incendiums brennt selbst und folgt nicht dem Abend. */
const BURNS = ["vec3(0.85, 0.13, 0.02)", "vec3(1.9, 0.98, 0.3)"];

const found = (name: string, ...what: RegExp[]) => { const code = fs.readFileSync(new URL(`./${name}.ts`, import.meta.url), "utf8"); return what.flatMap((w) => code.match(w) ?? []).filter((c) => !BURNS.includes(c)); };

test("FA-E-55: Himmel und Lampen des Vorplatzes nehmen jede Farbe aus tones.ts", () => {
  for (const name of EVENING) assert.deepEqual(found(name, HEX, LIGHT), [], name);
});
test("FA-E-55: Das Licht auf Boden, Gras und Mauern steht in tones.ts", () => {
  for (const name of SURFACES) assert.deepEqual(found(name, LIGHT), [], name);
});
