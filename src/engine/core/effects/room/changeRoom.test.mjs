// Tests des Effekts `changeRoom` (FA-E-16 Raumwechsel): Raum und Spawn, `roomEntered`, Fehler bei unbekanntem Raum
// oder Spawn, Raumteile des Zielraums, Weg und Sprechen nach dem Wechsel. Über die ganze Laufzeit, ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";

const FLAT = { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } };
const room = (id, spawns, parts) => ({
  def: { id, walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] }, depth: FLAT, spawns, parts },
  svg: "",
  file: `content/rooms/${id}/room.json`,
});

function content() {
  return {
    game: { player: "figur-a" },
    rooms: new Map([
      ["a", room("a", { start: { x: 300, y: 950, facing: "right" }, hinten: { x: 1500, y: 750, facing: "back" } },
        { "tuer-zu": { visibleIf: { not: { flag: "offen" } } } })],
      ["b", room("b", { "von-a": { x: 1700, y: 900, facing: "left" } },
        { licht: { visibleIf: { flag: "offen" } }, dunkel: { visibleIf: { not: { flag: "offen" } } } })],
    ]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit in Raum `a`. `log` sammelt Ereignisse als Text in ihrer Reihenfolge. */
function setup() {
  const rt = createRuntime(content(), { room: "a", spawn: "start" });
  const log = [];
  rt.events.on("roomEntered", (e) => log.push(`room:${e.room}`));
  rt.events.on("actorMoved", (e) => log.push(`moved:${e.actor}@${e.x},${e.y}`));
  rt.events.on("actorActivityChanged", (e) => log.push(`${e.actor}:${e.activity}`));
  rt.events.on("partVisibilityChanged", (e) => log.push(`${e.part}=${e.visible}`));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

const change = (room, spawn) => ({ type: "changeRoom", room, spawn });

test("FA-E-16: changeRoom setzt Raum und Spawn, meldet roomEntered und ist sofort fertig", () => {
  const { rt, log } = setup();
  rt.runEffects([change("b", "von-a"), { type: "setFlag", flag: "danach" }]);
  assert.deepEqual(snapshotState(rt.state), {
    room: "b", player: { x: 1700, y: 900, facing: "left", path: [] }, flags: ["danach"], inventory: {},
  });
  assert.deepEqual(log, ["room:b", "+danach"]);
  assert.equal(rt.busy, false);
});

test("FA-E-16: unbekannter Raum oder Spawn meldet content.ref-missing, Zustand unverändert, die Liste läuft weiter", () => {
  for (const [roomId, spawn, pattern] of [["keller", "start", /Raum „keller“/], ["b", "start", /Spawn „start“ gibt es in „b“/]]) {
    const { rt, log } = setup();
    const messages = [];
    rt.events.on("error", (e) => messages.push(e.message));
    rt.dispatch({ type: "walkTo", point: [1500, 800] });
    const before = snapshotState(rt.state);
    log.length = 0;
    rt.runEffects([change(roomId, spawn), { type: "setFlag", flag: "weiter" }]);
    assert.deepEqual(log, ["content.ref-missing", "+weiter"], `${roomId}/${spawn}`);
    assert.match(messages[0], pattern);
    assert.deepEqual(snapshotState(rt.state), { ...before, flags: ["weiter"] });
  }
});

test("FA-E-16: im Zielraum gelten die Raumteile nach dem Zustand, keine Meldung für Teile des alten Raums", () => {
  const { rt, log } = setup();
  rt.runEffects([change("b", "von-a")]);
  assert.deepEqual(log, ["room:b"], "der Wechsel selbst meldet keine Raumteile");
  rt.setFlag("offen");
  // Nur Teile des Zielraums, `tuer-zu` aus Raum a wechselt auch, wird aber nicht mehr gemeldet.
  assert.deepEqual(log, ["room:b", "+offen", "licht=true", "dunkel=false"]);
});

test("FA-E-16: der vorgemerkte Weg endet, die Figur läuft im Zielraum nicht weiter, walk wird idle", () => {
  const { rt, log } = setup();
  rt.dispatch({ type: "walkTo", point: [1500, 800] });
  rt.tick(100);
  assert.ok(rt.state.player.path.length > 0, "Figur läuft noch");
  log.length = 0;
  rt.runEffects([change("b", "von-a")]);
  assert.deepEqual(log, ["room:b", "player:idle"]);
  rt.tick(1000);
  assert.deepEqual([rt.state.player.x, rt.state.player.y, rt.state.player.path], [1700, 900, []]);
  assert.deepEqual(log, ["room:b", "player:idle"], "keine Bewegung nach dem Wechsel");
});

test("FA-E-16: wer spricht, hört beim Wechsel auf, auch Figuren, die es in beiden Räumen gibt", () => {
  const { rt, log } = setup();
  rt.speak("player", 5000);
  rt.speak("figur-figur-b", 5000);
  log.length = 0;
  rt.runEffects([change("b", "von-a")]);
  assert.equal(rt.state.speaking.size, 0);
  assert.deepEqual(log.slice(1).sort(), ["figur-figur-b:idle", "player:idle"]);
});

test("FA-E-16: Wechsel in denselben Raum an einen anderen Spawn meldet nur roomEntered, die Figur steht am Spawn", () => {
  const { rt, log } = setup();
  rt.runEffects([change("a", "hinten")]);
  assert.deepEqual(log, ["room:a"]);
  assert.deepEqual(snapshotState(rt.state).player, { x: 1500, y: 750, facing: "back", path: [] });
});

test("FA-E-16: hin und zurück, danach wartende Effekte laufen im Zielraum weiter", () => {
  const { rt, log } = setup();
  rt.runEffects([change("b", "von-a"), { type: "wait", ms: 200 }, change("a", "start")]);
  assert.equal(rt.state.room, "b");
  assert.equal(rt.busy, true);
  rt.tick(200);
  assert.equal(rt.state.room, "a");
  assert.deepEqual(snapshotState(rt.state).player, { x: 300, y: 950, facing: "right", path: [] });
  assert.deepEqual(log, ["room:b", "room:a"]);
});
