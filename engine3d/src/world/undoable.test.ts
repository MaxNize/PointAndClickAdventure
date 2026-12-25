import assert from "node:assert/strict";
import { test } from "node:test";
import { undoable } from "./undoable.ts";

test("FA-E-36: Scheitert ein Aufbau, geht alles rückwärts zurück, auch wenn dabei etwas klemmt, und der erste Fehler zählt", () => {
  const log: string[] = [];
  assert.throws(() => undoable((later) => {
    later(() => log.push("eins"));
    later(() => { log.push("zwei"); throw new Error("klemmt"); });
    later(() => log.push("drei"));
    throw new Error("kaputt");
  }), /kaputt/);
  assert.deepEqual(log, ["drei", "zwei", "eins"]);
});

test("FA-E-36: Gelingt der Aufbau, räumt erst `dispose` auf, und nur einmal", () => {
  const log: string[] = [], part = undoable((later) => { later(() => log.push("weg")); return { update: () => log.push("Bild") }; });
  part.update!({ dt: 0, time: 0 });
  assert.deepEqual(log, ["Bild"]);
  part.dispose(); part.dispose();
  assert.deepEqual(log, ["Bild", "weg"]);
});
