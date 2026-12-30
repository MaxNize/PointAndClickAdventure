// Lösungsweg mit einer Schrittrunde (FA-E-71, FA-E-72): Der Abspieler wartet, bis alle Figuren stehen, und erreicht das Ende.
import test from "node:test";
import assert from "node:assert/strict";
import { playWalkthrough } from "../../../../tools/content/demoPlay.mjs";
import { filesOf, post, RESET, STEP, task, walk } from "../effects/round/testRound.mjs";

const at = (target) => ({ do: "interact", target: `hotspot-${target}`, verb: "use" });

/** Je Name ein Klickziel, das seine Effekte auslöst. Das letzte beendet das Spiel. */
function play(def, targets, ...steps) {
  const files = filesOf(def, (all) => {
    const { hotspots } = all["content/rooms/saal/room.json"];
    for (const [name, [x, ...effects]] of Object.entries(targets)) hotspots[`hotspot-${name}`] = { name, walkTo: { x, y: 990 }, verbs: { look: [], use: effects } };
    hotspots["hotspot-ende"].verbs.use = [{ type: "if", cond: { any: [{ flag: "verspaetet" }, { flag: "geloescht" }] }, then: [{ type: "endGame" }] }];
  });
  const r = playWalkthrough(files, { schemaVersion: 1, steps: [...steps.map(at), at("ende")] });
  return { ...r, mine: r.state?.flags.filter((f) => !f.startsWith("round.")).sort() };
}
const times = (n, name) => Array.from({ length: n }, () => name);

test("FA-E-72: Lösungsweg mit drei Störungen und 11 Schritten endet mit „zu spät“, mit einer zu wenig nicht", () => {
  const targets = { stoeren: [300, task("a"), task("b"), task("c")], wenig: [300, task("a"), task("b")], warten: [350, STEP] };
  const late = play(walk(), targets, "stoeren", ...times(11, "warten"));
  assert.deepEqual([late.failure, late.ended, late.errors, late.mine], [undefined, true, [], ["a.fertig", "glocke", "verspaetet"]]);
  const early = play(walk(), targets, "wenig", ...times(11, "warten"));
  assert.deepEqual([early.ended, early.mine], [false, ["a.fertig", "rechtzeitig"]]);
});

test("FA-E-71: Lösungsweg am Wächter vorbei: Erst die Fackel lockt ihn weg, sonst geht es zurück an den Anfang", () => {
  const spotted = [{ type: "setFlag", flag: "erwischt" }, RESET, { type: "changeRoom", room: "saal", spawn: "start" }];
  const def = post({ figures: [{ figure: "links", zone: { x: 600, y: 850, radius: 160 } }], tasks: { fern: { x: 1300, y: 750, facing: "left", steps: 3 } }, spotted });
  const targets = { fackel: [300, task("fern"), STEP], drueben: [900, { type: "setFlag", flag: "geloescht" }, STEP] };
  const past = play(def, targets, "fackel", "drueben");
  assert.deepEqual([past.failure, past.ended, past.errors, past.mine], [undefined, true, [], ["geloescht"]]);
  const seen = play(def, targets, "drueben");
  assert.deepEqual([seen.ended, seen.mine.includes("erwischt"), seen.mine.includes("geloescht")], [false, true, false]);
});
