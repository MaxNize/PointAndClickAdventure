// Alle Runden geschafft, aber `solved` fehlt (FA-E-63, FA-E-64): Das nächste `startTiming` holt nur das Ende nach, genau einmal.
import test from "node:test";
import assert from "node:assert/strict";
import { beat, call, OPEN, say, set, start, wait } from "./testTiming.mjs";

const DONE = ["round.1", "solved"];
/** Lässt bis zu `ms` vergehen und klickt Sätze weiter. Die Grenze hält den Test an, falls das Spiel nie fertig wird. */
const settle = (g, ms = 3000) => { for (let t = 0; g.rt.busy && t < ms; t += 50) { g.rt.tick(50); g.send("skip"); } };
const ending = { say: [say("Geschafft."), set("fertig")], wait: [set("fertig"), wait(200)] };

test("FA-E-63, FA-E-64: Sind alle Runden geschafft und fehlt nur das Ende, läuft solved genau einmal, mit say und mit wait, und nichts bleibt hängen", () => {
  for (const make of [beat, call]) for (const [name, solved] of Object.entries(ending)) {
    const g = start(make({ solved }, [{}]), { open: false });
    g.run(set("timing.spiel.round.1"), OPEN, set("danach"));
    assert.deepEqual([g.rt.busy, g.open(), g.count("danach")], [true, undefined, 0], name);
    settle(g);
    assert.deepEqual([g.rt.busy, g.count("fertig"), g.count("say"), g.count("danach"), g.flags()], [false, 1, name === "say" ? 1 : 0, 1, DONE], name);
    assert.equal(g.count("timingOpened"), 0, name);
  }
});

test("FA-E-63: Schließt eine Sanduhr das Spiel, während solved der letzten Runde wartet, holt das nächste startTiming das Ende einmal nach", () => {
  const edit = (files) => { files["content/clocks/glas.json"] = { schemaVersion: 1, id: "glas", seconds: 9, elapsed: [set("abgelaufen")] }; };
  for (const [name, solved] of Object.entries(ending)) {
    const g = start(beat({ solved }, [{ solved: [wait(3000), set("gut1")] }], 1), { edit, open: false });
    g.run({ type: "startClock", clock: "glas" }, OPEN);
    g.win();
    assert.equal(g.open().phase, "solved", name);
    settle(g, 5000);
    assert.deepEqual([g.rt.busy, g.open(), g.count("gut1"), g.count("abgelaufen"), g.count("fertig"), g.flags()], [false, undefined, 1, 1, 0, ["round.1"]], name);
    g.run(OPEN, set("danach"));
    settle(g);
    assert.deepEqual([g.rt.busy, g.count("fertig"), g.count("danach"), g.flags()], [false, 1, 1, DONE], name);
  }
});
