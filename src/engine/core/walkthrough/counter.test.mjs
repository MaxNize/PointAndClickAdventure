// Handlungszähler im Testraum (FA-E-69): Die Glocke im Nebenraum zählt, eine Figur geht ihren Rundgang. Gespielt als Lösungsweg.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { playWalkthrough } from "../../../../tools/content/demoPlay.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";
import { validateContent } from "../content/validate.ts";

const FILES = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const LEAVE = { do: "exit", target: "hotspot-ausgang" }, LOOK = { do: "interact", target: "hotspot-glocke", verb: "look" };
const RING = { do: "interact", target: "hotspot-glocke", verb: "use" };

/** Lösungsweg durch den Nebenraum, danach endet das Spiel im Testraum. Rückgabe: Flags des Zählers, ob der Rundgang endete, Fehler */
function play(...steps) {
  const files = structuredClone(FILES);
  files["content/rooms/testraum/room.json"].hotspots["hotspot-kiste"].verbs.open = [{ type: "endGame" }];
  const r = playWalkthrough(files, { schemaVersion: 1, steps: [LEAVE, ...steps, LEAVE, { do: "interact", target: "hotspot-kiste", verb: "open" }] });
  assert.equal(r.failure, undefined, r.failure?.message);
  assert.equal(r.ended, true);
  return { counted: r.state.flags.filter((f) => f.startsWith("counter.")), done: r.state.flags.includes("rundgang-beendet"), errors: r.errors };
}

test("FA-E-69: der Testraum mit Glocke und Rundgang ist gültig", () => {
  const { content, errors } = validateContent(FILES);
  assert.deepEqual(errors, []);
  assert.equal(content.counters.get("rundgang").def.stations, 3);
});

test("FA-E-69: ein Lösungsweg mit zählenden Handlungen läuft durch, Ansehen zählt nicht mit", () => {
  assert.deepEqual(play(RING, LOOK, RING, LOOK), { counted: ["counter.rundgang.1", "counter.rundgang.2"], done: false, errors: [] });
  assert.deepEqual(play(RING, RING, RING), { counted: [], done: true, errors: [] }, "an der letzten Station beginnt er von vorn");
  assert.deepEqual(play(RING, RING, RING, RING), { counted: ["counter.rundgang.1"], done: true, errors: [] });
});
