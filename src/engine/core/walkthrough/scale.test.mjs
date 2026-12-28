// Waage im Testraum (FA-E-67): im Nebenraum auflegen und über das Gespräch herunternehmen. Gespielt als Lösungsweg.
import test from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { repoRoot } from "../../../../tools/check/docs/lib.mjs";
import { playWalkthrough } from "../../../../tools/content/demoPlay.mjs";
import { readContent } from "../../../../tools/content/readContent.mjs";

const FILES = readContent(path.join(repoRoot(), "e2e", "fixtures", "content")).files;
const LEAVE = { do: "exit", target: "hotspot-ausgang" };
const put = (item) => ({ do: "useItem", item, target: "hotspot-waage" }), choose = (option) => [{ do: "interact", target: "hotspot-waage", verb: "use" }, { do: "choose", option }];

/** Lösungsweg an der Waage mit Kugel, Trank, Leim und Salbe im Inventar. Rückgabe: was auf der Waage gilt, Inventar, Fehler */
function play(...steps) {
  const files = structuredClone(FILES), room = files["content/rooms/testraum/room.json"];
  room.onEnter = ["trank", "leim", "salbe"].map((item) => ({ type: "if", cond: { flag: "da" }, then: [], else: [{ type: "addItem", item }] })).concat({ type: "setFlag", flag: "da" });
  room.hotspots["hotspot-kiste"].verbs.open = [{ type: "endGame" }];
  const r = playWalkthrough(files, { schemaVersion: 1, steps: [LEAVE, { do: "interact", target: "kugel", verb: "take" }, ...steps, LEAVE, { do: "interact", target: "hotspot-kiste", verb: "open" }] });
  assert.equal(r.failure, undefined, r.failure?.message);
  assert.deepEqual([r.ended, r.errors], [true, []]);
  return [r.state.flags.filter((f) => f.startsWith("scale.")).map((f) => f.replace("scale.probe.", "")).sort().join(), Object.keys(r.state.inventory).sort().join()];
}

test("FA-E-67: im Testraum ergeben Kugel und Trank Gleichstand, was ohne Wert ist, bleibt im Inventar", () => {
  assert.deepEqual(play(put("kugel"), put("salbe")), ["on.kugel", "leim,salbe,trank"]);
  assert.deepEqual(play(put("kugel"), put("trank")), ["equal,on.kugel,on.trank", "leim,salbe"]);
});

test("FA-E-67: im Testraum ist zu viel wieder herunterzunehmen, einzeln und alles zusammen", () => {
  const all = [put("kugel"), put("trank"), put("leim")];
  assert.deepEqual(play(...all), ["on.kugel,on.leim,on.trank,over", "salbe"]);
  assert.deepEqual(play(...all, ...choose("leim")), ["equal,on.kugel,on.trank", "leim,salbe"]);
  assert.deepEqual(play(...all, ...choose("alles")), ["", "kugel,leim,salbe,trank"]);
  assert.deepEqual(play(...all, ...choose("nichts")), ["on.kugel,on.leim,on.trank,over", "salbe"]);
});
