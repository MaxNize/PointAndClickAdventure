// Tests zum Ersetzen der Inhalte in der laufenden Laufzeit (FA-DEV-08 Hot Reload). Akzeptanzkriterium: nach einer
// Änderung an room.json abweichende Zustandsfelder 0. Die Tests laufen ohne Browser, den E2E-Teil prüft
// e2e/hot-reload.aendert-inhalt.spec.ts.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "./runtime.ts";
import { snapshotState } from "./state.ts";

const WALKABLE = { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] };
const FLAT = { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } };
const START = { room: "r", spawn: "start" };

function content({ speed = 100, walkable = WALKABLE, itemX = 1200, withRoom = true } = {}) {
  const def = {
    id: "r", walkable, depth: FLAT, spawns: { start: { x: 300, y: 950, facing: "right" } },
    items: [{ item: "kugel", x: itemX, y: 800 }],
  };
  return {
    game: { player: "figur-a", startRoom: "r", startSpawn: "start" },
    rooms: new Map(withRoom ? [["r", { def, svg: "", file: "content/rooms/r/room.json" }]] : []),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit mitten im Weg, mit Flag und Inventar. */
function runtimeWithState() {
  const rt = createRuntime(content(), START);
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [1500, 950] }), { ok: true });
  rt.tick(1000);
  rt.state.flags.add("kiste-offen");
  rt.state.inventory.set("kugel", 2);
  return rt;
}

test("FA-DEV-08: replaceContent ersetzt Definitionen, abweichende Zustandsfelder 0", () => {
  const rt = runtimeWithState();
  const before = snapshotState(rt.state);
  assert.equal(before.player.x, 400, "Figur ist unterwegs");
  rt.replaceContent(content({ speed: 300, itemX: 1000, walkable: { outer: [[0, 0], [1920, 0], [1920, 1080], [0, 1080]] } }));
  assert.deepEqual(snapshotState(rt.state), before);
});

test("FA-DEV-08: nach replaceContent gelten die neuen Definitionen, z. B. die Geschwindigkeit", () => {
  const rt = runtimeWithState();
  rt.replaceContent(content({ speed: 300 }));
  rt.tick(1000);
  assert.equal(rt.state.player.x, 700, "300 Einheiten je Sekunde statt 100");
});

test("FA-DEV-08: fehlt der aktuelle Raum im neuen Inhalt, bleibt der Zustand, bis der Raum zurück ist", () => {
  const rt = runtimeWithState();
  const before = snapshotState(rt.state);
  rt.replaceContent(content({ withRoom: false }));
  rt.tick(1000);
  assert.deepEqual(snapshotState(rt.state), before, "tick bewegt nichts ohne Raum");
  const walk = rt.dispatch({ type: "walkTo", point: [200, 800] });
  assert.equal(walk.ok, false);
  assert.equal(walk.error.code, "state.ref-missing");
  assert.deepEqual(snapshotState(rt.state), before, "gescheiterter Befehl ändert nichts");

  rt.replaceContent(content());
  assert.deepEqual(snapshotState(rt.state), before);
  rt.tick(1000);
  assert.equal(rt.state.player.x, 500, "Weg läuft weiter");
});
