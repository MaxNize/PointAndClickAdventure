// Tests des Effekts `pickUp` (FA-G-09 Kernteil, mit FA-G-07 Höchstmenge): Inventar +1, Flag
// `item.<raum-id>.<gegenstand-id>.taken`, die Platzierung ist nicht mehr im Raum, Fehlerfälle mit stabilem Code.
// Ohne Browser. Der E2E-Test „Rechtsklick → Nehmen“ folgt mit dem Kontextmenü (FA-E-05/06).
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../runtime/runtime.ts";
import { sceneActors } from "../../scene/actors.ts";

const WALKABLE = { outer: [[0, 0], [1000, 0], [1000, 1000], [0, 1000]] };

function room(id, items) {
  const def = {
    id, walkable: WALKABLE, items,
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 500, y: 500, facing: "front" } },
  };
  return [id, { def, svg: "", file: `content/rooms/${id}/room.json` }];
}

const placed = (item, extra = {}) => ({ item, x: 100, y: 600, walkTo: { x: 100, y: 600 }, ...extra });
const itemEntry = (id, def) => [id, { def: { id, name: id, description: id, ...def }, worldSvg: "<svg/>", iconSvg: "<svg/>", file: "" }];

function content() {
  return {
    game: { player: "figur-a" },
    rooms: new Map([
      room("r", [placed("kugel"), placed("trank"), placed("geist", { visibleIf: { flag: "spuk" } })]),
      room("andere", [placed("kugel")]),
    ]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map([
      itemEntry("kugel", { type: "quest", maxCount: 1 }),
      itemEntry("trank", { type: "alchemie" }),
      itemEntry("geist", { type: "alchemie" }),
    ]),
    dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit im Raum `r`. `log` sammelt Flag-, Inventar- und Fehlerereignisse in ihrer Reihenfolge. */
function setup() {
  const c = content();
  const rt = createRuntime(c, { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("flagChanged", (e) => log.push(`${e.on ? "+" : "-"}${e.flag}`));
  rt.events.on("inventoryChanged", (e) => log.push(`${e.item}=${e.count}`));
  rt.events.on("error", (e) => log.push(e.code));
  const itemsIn = (roomId) =>
    sceneActors(c, roomId, "start", rt.state).actors.filter((a) => a.kind === "item").map((a) => a.ref);
  return { rt, log, itemsIn };
}

const pickUp = (item) => ({ type: "pickUp", item });

test("FA-G-09: pickUp legt den Gegenstand ins Inventar, setzt das taken-Flag und meldet inventoryChanged", () => {
  const { rt, log, itemsIn } = setup();
  assert.deepEqual(itemsIn("r"), ["kugel", "trank"]);
  rt.runEffects([pickUp("kugel")]);
  assert.deepEqual(log, ["kugel=1", "+item.r.kugel.taken"]);
  assert.equal(rt.state.inventory.get("kugel"), 1);
  assert.deepEqual(itemsIn("r"), ["trank"], "die Platzierung ist nicht mehr im Raum");
  assert.deepEqual(itemsIn("andere"), ["kugel"], "Platzierungen in anderen Räumen bleiben");
});

test("FA-G-09: pickUp eines Gegenstands, der nicht im Raum platziert ist, meldet item.not-in-room und ändert nichts", () => {
  const { rt, log } = setup();
  rt.runEffects([pickUp("schluessel")]);
  assert.deepEqual(log, ["item.not-in-room"]);
  assert.equal(rt.state.inventory.size, 0);
});

test("FA-G-09: pickUp einer Platzierung mit nicht erfüllter visibleIf-Bedingung meldet item.not-in-room", () => {
  const { rt, log } = setup();
  rt.runEffects([pickUp("geist")]);
  assert.deepEqual(log, ["item.not-in-room"]);
  rt.runEffects([{ type: "setFlag", flag: "spuk" }, pickUp("geist")]);
  assert.deepEqual(log.slice(1), ["+spuk", "geist=1", "+item.r.geist.taken"]);
});

test("FA-G-09: zweites pickUp desselben Gegenstands meldet item.already-taken und ändert nichts", () => {
  const { rt, log } = setup();
  rt.runEffects([pickUp("trank"), pickUp("trank")]);
  assert.deepEqual(log, ["trank=1", "+item.r.trank.taken", "item.already-taken"]);
  assert.equal(rt.state.inventory.get("trank"), 1);
});

test("FA-G-09: der Läufer macht nach einem gescheiterten pickUp mit dem nächsten Effekt weiter", () => {
  const { rt, log } = setup();
  rt.runEffects([pickUp("schluessel"), { type: "setFlag", flag: "weiter" }]);
  assert.deepEqual(log, ["item.not-in-room", "+weiter"]);
});

test("FA-G-07: pickUp bei erreichter Höchstmenge meldet inventory.quest-limit, der Gegenstand bleibt liegen", () => {
  const { rt, log, itemsIn } = setup();
  rt.runEffects([{ type: "addItem", item: "kugel" }, pickUp("kugel")]);
  assert.deepEqual(log, ["kugel=1", "inventory.quest-limit"]);
  assert.equal(rt.state.inventory.get("kugel"), 1, "Bestand = maxCount");
  assert.equal(rt.state.flags.has("item.r.kugel.taken"), false, "kein taken-Flag");
  assert.deepEqual(itemsIn("r"), ["kugel", "trank"], "die Kugel liegt noch im Raum");
});
