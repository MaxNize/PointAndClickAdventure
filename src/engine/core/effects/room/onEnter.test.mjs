// Tests zum Betreten eines Raums (FA-E-16 Raumwechsel): `onEnter` beim Spielstart und nach jedem `changeRoom`,
// Reihenfolge in einer laufenden Liste, kein erneuter Lauf bei Hot Reload. Dazu der Wechsel in einen ungültigen Raum
// (Ladefehler in seinem Ordner, NF-V-04) im Unterschied zu einem Raum, den es gar nicht gibt.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../../runtime/runtime.ts";
import { snapshotState } from "../../runtime/state.ts";

const FLAT = { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } };
const room = (id, spawns, onEnter) => ({
  def: { id, walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] }, depth: FLAT, spawns, onEnter },
  svg: "",
  file: `content/rooms/${id}/room.json`,
});
const set = (flag) => ({ type: "setFlag", flag });
const clear = (flag) => ({ type: "clearFlag", flag });
const change = (room, spawn) => ({ type: "changeRoom", room, spawn });

function content() {
  return {
    game: { player: "figur-a" },
    rooms: new Map([
      ["a", room("a", { start: { x: 300, y: 950, facing: "right" } }, [set("in-a")])],
      ["b", room("b", { "von-a": { x: 1700, y: 900, facing: "left" } }, [set("in-b"), { type: "wait", ms: 100 }, set("b-fertig")])],
    ]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Ladefehler eines ungültigen Raums `kaputt`, wie sie der Loader meldet (der Raum fehlt dann in `content.rooms`). */
const BROKEN = [{ code: "content.json-invalid", file: "content/rooms/kaputt/room.json", message: "kein gültiges JSON" }];

function setup(loadErrors = []) {
  const rt = createRuntime(content(), { room: "a", spawn: "start" }, loadErrors);
  const log = [];
  rt.events.on("roomEntered", (e) => log.push(`room:${e.room}`));
  rt.events.on("flagChanged", (e) => log.push(`${e.on ? "+" : "-"}${e.flag}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

test("FA-E-16: start meldet roomEntered und lässt danach onEnter des Startraums laufen", () => {
  const { rt, log } = setup();
  rt.start();
  assert.deepEqual(log, ["room:a", "+in-a"]);
});

test("FA-E-16: onEnter läuft nach roomEntered vor dem Rest der Liste, der Rest wartet auf wartende onEnter-Effekte", () => {
  const { rt, log } = setup();
  rt.runEffects([change("b", "von-a"), set("danach")]);
  assert.deepEqual(log, ["room:b", "+in-b"]);
  assert.equal(rt.busy, true);
  rt.tick(100);
  assert.deepEqual(log, ["room:b", "+in-b", "+b-fertig", "+danach"]);
});

test("FA-E-16: onEnter läuft bei jedem Betreten, auch beim Zurückkommen", () => {
  const { rt, log } = setup();
  rt.runEffects([change("b", "von-a"), clear("in-b"), change("a", "start"), change("b", "von-a")]);
  rt.tick(1000);
  // Das zweite `b-fertig` ist schon gesetzt, deshalb ohne Meldung.
  assert.deepEqual(log, ["room:b", "+in-b", "+b-fertig", "-in-b", "room:a", "+in-a", "room:b", "+in-b"]);
  assert.equal(rt.busy, false);
});

test("FA-E-16: Hot Reload (replaceContent) lässt onEnter nicht erneut laufen", () => {
  const { rt, log } = setup();
  rt.start();
  rt.runEffects([change("b", "von-a")]);
  rt.tick(100);
  const before = log.length;
  rt.replaceContent(content());
  rt.tick(100);
  assert.equal(log.length, before);
  assert.equal(rt.state.room, "b");
});

test("FA-E-16: ungültiger Raum wird betreten, die Figur behält ihre Position, Weg leer, kein onEnter", () => {
  const { rt, log } = setup(BROKEN);
  rt.dispatch({ type: "walkTo", point: [1500, 800] });
  rt.tick(100);
  const { x, y, facing } = rt.state.player;
  rt.runEffects([change("kaputt", "egal"), set("danach")]);
  assert.deepEqual(log, ["room:kaputt", "+danach"]);
  assert.deepEqual(snapshotState(rt.state).player, { x, y, facing, path: [] });
  assert.equal(rt.state.room, "kaputt");
  rt.tick(1000);
  assert.deepEqual([rt.state.player.x, rt.state.player.y], [x, y], "die Figur steht");
});

test("FA-E-16: aus dem ungültigen Raum heraus klappt changeRoom, ein Raum ohne Dateien bleibt content.ref-missing", () => {
  const { rt, log } = setup(BROKEN);
  rt.runEffects([change("kaputt", "egal"), change("gibt-es-nicht", "start"), change("a", "start")]);
  assert.deepEqual(log, ["room:kaputt", "content.ref-missing", "room:a", "+in-a"]);
  assert.deepEqual(snapshotState(rt.state).player, { x: 300, y: 950, facing: "right", path: [] });
});

test("FA-E-16: nach replaceContent gelten die neuen Ladefehler, ohne Fehler ist der Raum wieder unbekannt", () => {
  const { rt, log } = setup();
  rt.replaceContent(content(), BROKEN);
  rt.runEffects([change("kaputt", "egal")]);
  rt.replaceContent(content(), []);
  rt.runEffects([change("a", "start"), change("kaputt", "egal")]);
  assert.deepEqual(log, ["room:kaputt", "room:a", "+in-a", "content.ref-missing"]);
});

/** Zwei Räume, die sich per onEnter gegenseitig zurückschicken. Mit `pause` wartet jeder vorher so viele ms. */
function pingPong(pause) {
  const c = content();
  const wait = pause ? [{ type: "wait", ms: pause }] : [];
  c.rooms.get("a").def.onEnter = [...wait, change("b", "von-a")];
  c.rooms.get("b").def.onEnter = [...wait, change("a", "start")];
  return c;
}

test("FA-E-16: onEnter-Schleife zwischen zwei Räumen bricht mit effect.loop ab, die Laufzeit bleibt benutzbar", () => {
  const rt = createRuntime(pingPong(0), { room: "a", spawn: "start" });
  const errors = [];
  rt.events.on("error", (e) => errors.push(e.code));
  rt.runEffects([change("b", "von-a")]);
  assert.deepEqual(errors, ["effect.loop"]);
  assert.equal(rt.busy, false, "Warteschlange verworfen");
  rt.runEffects([set("danach")]);
  assert.ok(rt.state.flags.has("danach"), "neue Effekte laufen wieder");
  assert.deepEqual(rt.dispatch({ type: "walkTo", point: [1000, 900] }), { ok: true });
});

test("FA-E-16: eine lange Liste unter der Grenze läuft vollständig durch", async () => {
  const { LOOP_LIMIT } = await import("../runner.ts");
  const { rt, log } = setup();
  const list = Array.from({ length: LOOP_LIMIT - 1 }, (_, i) => set(`f${i}`));
  rt.runEffects(list);
  assert.equal(rt.state.flags.size, LOOP_LIMIT - 1);
  assert.ok(!log.includes("effect.loop"));
});

test("FA-E-16: ein wartender Effekt setzt den Zähler zurück, eine Schleife mit Pause läuft je tick weiter statt abzubrechen", () => {
  const rt = createRuntime(pingPong(10), { room: "a", spawn: "start" });
  const errors = [];
  const rooms = [];
  rt.events.on("error", (e) => errors.push(e.code));
  rt.events.on("roomEntered", (e) => rooms.push(e.room));
  rt.runEffects([change("b", "von-a")]);
  for (let i = 0; i < 50; i++) rt.tick(10);
  assert.deepEqual(errors, []);
  assert.ok(rooms.length > 40, `Wechsel je Pause: ${rooms.length}`);
  assert.equal(rt.busy, true);
});
