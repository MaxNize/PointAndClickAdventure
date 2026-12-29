// Tests des Befehls `exit(target)` (FA-E-16 Raumwechsel): hinlaufen zum `walkTo`-Punkt des Ausgangs, dann `changeRoom`,
// bei nicht erfüllter Bedingung `exit.else`. Dazu Fehlercodes, busy-Regel und: Ein Raumwechsel verwirft eine
// vorgemerkte Aktion (Anlaufweg, FA-E-06). Über die ganze Laufzeit, ohne Browser.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";

const FLAT = { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } };
const WALKABLE = { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] };
const look = { look: [{ type: "setFlag", flag: "angesehen" }] };
const set = (flag) => ({ type: "setFlag", flag });

function content() {
  const a = {
    id: "a", walkable: WALKABLE, depth: FLAT, spawns: { start: { x: 300, y: 950, facing: "right" } },
    hotspots: {
      "hotspot-tuer": { name: "Tür", walkTo: { x: 1750, y: 720 }, facing: "back", exit: { room: "b", spawn: "von-a" }, verbs: look },
      "hotspot-gitter": {
        name: "Gitter", walkTo: { x: 1000, y: 720 },
        exit: { room: "b", spawn: "von-a", if: { flag: "gitter-offen" }, else: [set("gitter-zu-gesagt")] }, verbs: look,
      },
      "hotspot-kiste": { name: "Kiste", walkTo: { x: 600, y: 800 }, verbs: { ...look, open: [set("kiste-offen")] } },
    },
  };
  const b = { id: "b", walkable: WALKABLE, depth: FLAT, spawns: { "von-a": { x: 400, y: 900, facing: "right" } }, onEnter: [set("in-b")] };
  return {
    game: { player: "figur-a" },
    rooms: new Map([["a", { def: a, svg: "", file: "content/rooms/a/room.json" }], ["b", { def: b, svg: "", file: "content/rooms/b/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

function setup() {
  const rt = createRuntime(content(), { room: "a", spawn: "start" });
  const log = [];
  rt.events.on("roomEntered", (e) => log.push(`room:${e.room}`));
  rt.events.on("flagChanged", (e) => log.push(`+${e.flag}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

/** Tickt, bis die Figur steht. */
function untilStill(rt) {
  for (let i = 0; i < 1000 && rt.state.player.path.length > 0; i++) rt.tick(100);
  rt.tick(16);
}

test("FA-E-16: exit läuft zum walkTo-Punkt des Ausgangs, erst dann wechselt der Raum an den Spawn", () => {
  const { rt, log } = setup();
  assert.deepEqual(rt.dispatch({ type: "exit", target: "hotspot-tuer" }), { ok: true });
  assert.equal(rt.state.room, "a", "erst hinlaufen");
  assert.ok(rt.state.player.path.length > 0);
  rt.tick(1000);
  assert.equal(rt.state.room, "a");
  untilStill(rt);
  assert.deepEqual(log, ["room:b", "+in-b"]);
  assert.deepEqual(snapshotState(rt.state).player, { x: 400, y: 900, facing: "right", path: [] });
});

test("FA-E-16: Ausgang mit nicht erfüllter Bedingung führt else aus, mit erfüllter wechselt er den Raum", () => {
  const { rt, log } = setup();
  rt.dispatch({ type: "exit", target: "hotspot-gitter" });
  untilStill(rt);
  assert.equal(rt.state.room, "a");
  assert.deepEqual(log, ["+gitter-zu-gesagt"]);
  assert.ok(Math.hypot(rt.state.player.x - 1000, rt.state.player.y - 720) <= 2, "die Figur ist hingelaufen");

  rt.setFlag("gitter-offen");
  rt.dispatch({ type: "exit", target: "hotspot-gitter" });
  untilStill(rt);
  assert.equal(rt.state.room, "b");
});

test("FA-E-16: exit auf ein unbekanntes Ziel oder einen Hotspot ohne Ausgang liefert einen Fehlercode, nichts ändert sich", () => {
  const { rt, log } = setup();
  const before = snapshotState(rt.state);
  assert.equal(rt.dispatch({ type: "exit", target: "hotspot-fenster" }).error.code, "command.target-unknown");
  assert.equal(rt.dispatch({ type: "exit", target: "hotspot-kiste" }).error.code, "command.exit-missing");
  assert.equal(rt.dispatch({ type: "exit" }).error.code, "command.invalid");
  assert.deepEqual(log, ["command.target-unknown", "command.exit-missing", "command.invalid"]);
  assert.deepEqual(snapshotState(rt.state), before);
});

test("FA-E-16: exit während eines Skripts liefert command.busy, ein neuer Befehl unterwegs verwirft den Raumwechsel", () => {
  const { rt } = setup();
  rt.runEffects([{ type: "wait", ms: 100 }]);
  assert.equal(rt.dispatch({ type: "exit", target: "hotspot-tuer" }).error.code, "command.busy");
  rt.tick(100);
  rt.dispatch({ type: "exit", target: "hotspot-tuer" });
  rt.tick(200);
  rt.dispatch({ type: "walkTo", point: [500, 900] });
  untilStill(rt);
  assert.equal(rt.state.room, "a");
});

test("FA-E-16: ein changeRoom verwirft eine vorgemerkte Aktion, sie feuert im Zielraum nicht", () => {
  const { rt, log } = setup();
  rt.dispatch({ type: "interact", target: "hotspot-kiste", verb: "open" });
  rt.tick(100);
  // Nach dem Wechsel ist der Weg leer. Ohne Verwerfen gälte das beim nächsten tick als Ankunft, und „Öffnen“ feuerte.
  rt.runEffects([{ type: "changeRoom", room: "b", spawn: "von-a" }]);
  rt.tick(100);
  rt.tick(100);
  assert.deepEqual(log, ["room:b", "+in-b"]);
});
