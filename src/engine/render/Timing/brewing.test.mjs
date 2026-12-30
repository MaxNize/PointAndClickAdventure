// Leiste beim Brauen (FA-E-66, FA-E-85) gegen den echten Kern, ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { brew, ITEMS, pot } from "../../core/timing/testBrewing.mjs";
import { dropOf, flameOf, trayOf } from "./brewing.ts";

/** Das Spiel samt Leiste. `press`: Knopf der Zutat, `turn`: Flamme. Rückgabe ist der Befehl, den der Kern angenommen hat. */
function bar(def, options) {
  const p = pot(def, options), rules = p.rt.content.timings.get("spiel").def;
  const send = (command) => { if (command) assert.deepEqual(p.rt.dispatch(command), { ok: true }); return command; };
  const tray = () => trayOf(p.rt, rules, p.heat());
  return {
    ...p, tray, press: (index) => send(dropOf(p.rt, rules, index)), turn: (by) => send(flameOf(p.rt, by)),
    /** Name und Zustand je Knopf: `gone` und `resting` */
    knobs: () => tray().map(({ item, gone, resting }) => `${item}${gone ? " weg" : ""}${resting ? " blass" : ""}`),
  };
}

test("FA-E-66: Die Flamme geht je Druck eine Stufe, an beiden Enden und in den Listen kommt kein Befehl", () => {
  const p = bar();
  assert.deepEqual([p.turn(-1), p.turn(-1), p.heat().flame], [{ type: "flame", to: 0 }, undefined, 0]);
  assert.deepEqual([1, 1, 1, 1].map((by) => p.turn(by)?.to), [1, 2, 3, undefined]);
  p.burn();
  const told = bar(brew({}, [{ before: [{ type: "say", text: "Erst das Feuer." }] }]));
  assert.deepEqual([told.open().phase, told.turn(1)], ["before", undefined]);
});

test("FA-E-66: Zutaten stehen in der Reihenfolge von `tray` mit ihrem Namen, in der Runde ohne Zutat alle blass", () => {
  const p = bar();
  assert.deepEqual(p.tray().map(({ item }) => item), ITEMS);
  assert.deepEqual(p.tray().map(({ name }) => name), ITEMS.map((item) => p.rt.content.items.get(item).def.name));
  assert.deepEqual([p.knobs(), p.press(1)], [ITEMS.map((item) => `${item} blass`), undefined]);
});

test("FA-E-66: Blass ist, was drin ist, zieht, fehlt oder nach einem Fehler nicht geht, und dann kommt kein Befehl", () => {
  const p = bar(brew(), { items: ["kugel", "leim"] });
  p.win(); p.ready();
  assert.deepEqual(p.knobs(), ["kugel", "leim", "salbe weg blass"]);
  assert.deepEqual([p.press(2), p.press(8)], [undefined, undefined]);
  assert.deepEqual(p.press(0), { type: "drop", item: "kugel" });
  assert.deepEqual([p.open().faults, p.knobs(), p.press(1)], [1, ["kugel blass", "leim blass", "salbe weg blass"], undefined], "der Kessel nimmt kurz nichts an");
  p.rest(1000); p.ready();
  assert.deepEqual(p.press(1), { type: "drop", item: "leim" });
  assert.deepEqual([p.knobs(), p.press(0)], [["kugel blass", "leim weg blass", "salbe weg blass"], undefined], "eine zieht");
  p.cook(() => p.open().round === 2);
  assert.deepEqual(p.knobs(), ["kugel", "leim weg blass", "salbe weg blass"]);
});

test("FA-E-85: Ohne Zeitdruck kommt man allein mit der Leiste bis zum Ende", () => {
  const p = bar();
  p.send("calmTiming");
  for (let i = 0; p.open(); i++) {
    assert.ok(i < 300, "hängt");
    const { heat, band, fits, ready } = p.heat(), { item } = p.rt.content.timings.get("spiel").def.rounds[p.open().round];
    if (!fits) p.turn(heat < band.from ? 1 : -1); else if (ready) p.press(ITEMS.indexOf(item));
    p.rest(1500);
  }
  assert.deepEqual([p.count("miss"), p.count("fertig")], [0, 1]);
});
