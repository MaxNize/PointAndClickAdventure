// Tests des einen Wegs für Flags und Inventar (FA-E-17 Bedingungen, mit FA-E-23 Raumteile). Effekte,
// `Runtime.setFlag` und damit der DEV-Testzugang gehen alle über `core/state/world.ts`. Jede echte Änderung meldet
// `flagChanged` oder `inventoryChanged` und danach `partVisibilityChanged` je Raumteil, das umschlägt.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";

const PARTS = {
  zu: { visibleIf: { not: { flag: "offen" } } },
  auf: { visibleIf: { flag: "offen" } },
  kerze: { visibleIf: { hasItem: "kerze" } },
};

function content(parts = PARTS) {
  const def = {
    id: "r",
    walkable: { outer: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 500, y: 500, facing: "front" } },
    parts,
  };
  return {
    game: { player: "figur-a" },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit mit Raumteilen. `log` sammelt Flag-, Inventar- und Teil-Ereignisse in ihrer Reihenfolge. */
function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("flagChanged", (e) => log.push(`${e.on ? "+" : "-"}${e.flag}`));
  rt.events.on("inventoryChanged", (e) => log.push(`${e.item}=${e.count}`));
  rt.events.on("partVisibilityChanged", (e) => log.push(`${e.part}:${e.visible ? "an" : "aus"}`));
  return { rt, log };
}

test("FA-E-17: ein setFlag-Effekt über runEffects meldet flagChanged und partVisibilityChanged", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "setFlag", flag: "offen" }]);
  assert.deepEqual(log, ["+offen", "zu:aus", "auf:an"]);
  log.length = 0;
  rt.runEffects([{ type: "clearFlag", flag: "offen" }, { type: "clearFlag", flag: "offen" }]);
  assert.deepEqual(log, ["-offen", "zu:an", "auf:aus"], "zweites clearFlag ändert nichts und meldet nichts");
});

test("FA-E-17: addItem und removeItem schalten ein Raumteil mit hasItem-Bedingung um", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "addItem", item: "kerze" }, { type: "addItem", item: "kerze" }]);
  assert.deepEqual(log, ["kerze=1", "kerze:an", "kerze=2"], "nur der Wechsel von 0 auf 1 schaltet das Teil");
  log.length = 0;
  rt.runEffects([{ type: "removeItem", item: "kerze" }, { type: "removeItem", item: "kerze" }]);
  assert.deepEqual(log, ["kerze=1", "kerze=0", "kerze:aus"]);
});

test("FA-E-17: Runtime.setFlag meldet jetzt auch flagChanged, auf demselben Weg wie der Effekt", () => {
  const viaRuntime = setup();
  viaRuntime.rt.setFlag("offen");
  viaRuntime.rt.setFlag("offen");
  viaRuntime.rt.setFlag("offen", false);
  const viaEffect = setup();
  viaEffect.rt.runEffects([
    { type: "setFlag", flag: "offen" }, { type: "setFlag", flag: "offen" }, { type: "clearFlag", flag: "offen" },
  ]);
  assert.deepEqual(viaRuntime.log, ["+offen", "zu:aus", "auf:an", "-offen", "zu:an", "auf:aus"]);
  assert.deepEqual(viaEffect.log, viaRuntime.log);
});

test("FA-E-17: nach replaceContent melden Effekte die Teile des neuen Inhalts (FA-DEV-08)", () => {
  const { rt, log } = setup();
  rt.replaceContent(content({ neu: { visibleIf: { hasItem: "seil" } } }));
  rt.runEffects([{ type: "setFlag", flag: "offen" }, { type: "addItem", item: "seil" }]);
  assert.deepEqual(log, ["+offen", "seil=1", "neu:an"]);
});
