// Tests zum Spielende (FA-E-22): `endGame` meldet `gameEnded` einmal, danach laufen keine Effekte mehr, `dispatch`
// liefert `game.ended` ohne Zustandsänderung und `tick` ändert nichts. Ohne Browser, deterministisch.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";

function content(speed = 300) {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
  };
  return {
    game: { player: "figur-a" },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit im Testraum. `log` sammelt Ereignisse als Text in ihrer Reihenfolge. */
function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("flagChanged", (e) => log.push(`${e.on ? "+" : "-"}${e.flag}`));
  rt.events.on("inventoryChanged", (e) => log.push(`${e.item}=${e.count}`));
  rt.events.on("gameEnded", () => log.push("ende"));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

const set = (flag) => ({ type: "setFlag", flag });
const END = { type: "endGame" };

test("FA-E-22: endGame meldet gameEnded genau einmal, Effekte danach in derselben Liste laufen nicht", () => {
  const { rt, log } = setup();
  rt.runEffects([set("a"), END, set("b"), { type: "addItem", item: "kugel" }, END]);
  assert.deepEqual(log, ["+a", "ende"]);
  assert.equal(rt.state.ended, true);
  assert.equal(rt.busy, false, "die Warteschlange ist verworfen");
});

test("FA-E-22: endGame im Zweig eines if verwirft den Rest des Zweigs und der äußeren Liste", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "if", cond: { not: { flag: "x" } }, then: [END, set("im-zweig")] }, set("danach")]);
  assert.deepEqual(log, ["ende"]);
});

test("FA-E-22: vorgemerkte Effekte hinter einem wartenden laufen nach endGame nicht mehr", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "wait", ms: 100 }, END, set("a")]);
  rt.runEffects([set("vorgemerkt")]);
  rt.tick(100);
  assert.deepEqual(log, ["ende"]);
  rt.runEffects([set("neu"), END]);
  rt.tick(1000);
  assert.deepEqual(log, ["ende"], "neue Effekte nach dem Ende fallen weg, kein zweites gameEnded");
  assert.equal(rt.busy, false);
});

test("FA-E-22: ein Zuhörer auf gameEnded, der runEffects aufruft, startet nichts mehr", () => {
  const { rt, log } = setup();
  rt.events.on("gameEnded", () => rt.runEffects([set("vom-zuhoerer"), END]));
  rt.runEffects([END]);
  assert.deepEqual(log, ["ende"]);
  assert.equal(rt.busy, false);
});

test("FA-E-22: dispatch nach dem Ende liefert game.ended, auch für ungültige Befehle, der Zustand bleibt", () => {
  const { rt, log } = setup();
  rt.runEffects([set("a"), END]);
  const before = snapshotState(rt.state);
  for (const command of [{ type: "walkTo", point: [1500, 800] }, { type: "skip" }, { type: "fliegen" }]) {
    const result = rt.dispatch(command);
    assert.equal(result.ok, false);
    assert.equal(!result.ok && result.error.code, "game.ended");
  }
  assert.deepEqual(log, ["+a", "ende", "game.ended", "game.ended", "game.ended"], "je Befehl genau ein error-Ereignis");
  assert.deepEqual(snapshotState(rt.state), before);
});

test("FA-E-22: endGame mitten im Laufen hält die Figur an, tick danach bewegt nichts und meldet nichts", () => {
  const { rt } = setup();
  const activities = [];
  rt.events.on("actorActivityChanged", (e) => activities.push(`${e.actor}:${e.activity}`));
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [1500, 950] }), { ok: true });
  rt.tick(1000);
  rt.speak("figur-b", 5000);
  rt.runEffects([END]);
  const before = snapshotState(rt.state);
  assert.deepEqual(before.player.path, [], "die Figur steht");
  assert.equal(before.player.x, 600);
  const moved = [];
  rt.events.on("actorMoved", (e) => moved.push(e));
  rt.tick(10_000);
  assert.deepEqual(snapshotState(rt.state), before);
  assert.deepEqual(moved, []);
  assert.equal(rt.state.speaking.size, 0);
  assert.deepEqual(activities, ["player:walk", "figur-b:talk", "player:idle", "figur-b:idle"]);
});

test("FA-E-22: endGame während Laufen und Sprechen meldet actorActivityChanged idle für beide, auch wenn es im tick startet", () => {
  const { rt } = setup();
  const activities = [];
  rt.events.on("actorActivityChanged", (e) => activities.push(`${e.actor}:${e.activity}`));
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [1500, 950] }), { ok: true });
  rt.speak("figur-b", 5000);
  // endGame wartet hinter `wait` und startet erst im tick, der die Wartezeit beendet. Danach steht `tick` still.
  rt.runEffects([{ type: "wait", ms: 100 }, END]);
  assert.deepEqual(activities, ["player:walk", "figur-b:talk"]);
  rt.tick(100);
  assert.equal(rt.state.ended, true);
  assert.deepEqual(activities, ["player:walk", "figur-b:talk", "player:idle", "figur-b:idle"]);
  rt.tick(10_000);
  assert.equal(activities.length, 4, "nach dem Ende keine weiteren Wechsel");
});

test("FA-E-22: nach replaceContent bleibt das Spiel beendet", () => {
  const { rt } = setup();
  rt.runEffects([END]);
  rt.replaceContent(content(600));
  assert.equal(rt.state.ended, true);
  const result = rt.dispatch({ type: "walkTo", point: [1500, 950] });
  assert.equal(!result.ok && result.error.code, "game.ended");
});

test("FA-E-22: beendet steht nicht im StateSnapshot, das Format des Spielstands bleibt", () => {
  const { rt } = setup();
  rt.runEffects([END]);
  assert.deepEqual(Object.keys(snapshotState(rt.state)).sort(), ["flags", "inventory", "player", "room"]);
});
