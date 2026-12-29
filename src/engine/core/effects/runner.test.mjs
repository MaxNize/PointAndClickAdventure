// Tests des Effekt-Läufers (FA-E-17 Bedingungen): Reihenfolge, Verschachtelung, blockierende Effekte in der Zeit
// des Kerns, Ereignisse bei Zustandsänderungen und Fehlercode für Effekte ohne Handler. Ohne Browser, deterministisch.
import test from "node:test";
import assert from "node:assert/strict";
import { createRuntime } from "../runtime/runtime.ts";
import { snapshotState } from "../runtime/state.ts";
import { createWorld } from "../state/world.ts";
import { HANDLERS, countdown } from "./handlers.ts";
import { createEffectRunner, parseEffects } from "./runner.ts";

function content() {
  const def = {
    id: "r",
    walkable: { outer: [[100, 700], [1820, 700], [1820, 1060], [100, 1060]] },
    depth: { far: { y: 0, scale: 1 }, near: { y: 1080, scale: 1 } },
    spawns: { start: { x: 300, y: 950, facing: "right" } },
  };
  return {
    game: { player: "figur-a" },
    rooms: new Map([["r", { def, svg: "", file: "content/rooms/r/room.json" }]]),
    characters: new Map([["figur-a", { def: { id: "figur-a", speed: 300 }, file: "" }]]),
    items: new Map(), dialogs: new Map(), clocks: new Map(), rounds: new Map(), cutscenes: new Map(),
  };
}

/** Laufzeit im Testraum. `log` sammelt Ereignisse als Text in ihrer Reihenfolge. */
function setup() {
  const rt = createRuntime(content(), { room: "r", spawn: "start" });
  const log = [];
  rt.events.on("flagChanged", (e) => log.push(`${e.on ? "+" : "-"}${e.flag}`));
  rt.events.on("inventoryChanged", (e) => log.push(`${e.item}=${e.count}`));
  rt.events.on("error", (e) => log.push(e.code));
  return { rt, log };
}

const set = (flag) => ({ type: "setFlag", flag });
const wait = (ms) => ({ type: "wait", ms });
const flags = (rt) => snapshotState(rt.state).flags;

test("FA-E-17: Effekte laufen der Reihe nach, verschachteltes if setzt seinen Zweig an seine Stelle", () => {
  const { rt, log } = setup();
  rt.runEffects([
    set("a"),
    { type: "if", cond: { flag: "a" }, then: [
      set("b"),
      { type: "if", cond: { flag: "b" }, then: [set("c")], else: [set("falsch")] },
      set("d"),
    ] },
    set("e"),
  ]);
  assert.deepEqual(log, ["+a", "+b", "+c", "+d", "+e"]);
  assert.equal(rt.busy, false);
});

test("FA-E-17: die Bedingung gilt, wenn das if an der Reihe ist, nicht beim Start der Liste", () => {
  const { rt } = setup();
  rt.runEffects([set("a"), { type: "if", cond: { flag: "a" }, then: [set("ja")], else: [set("nein")] }]);
  assert.deepEqual(flags(rt), ["a", "ja"]);

  const later = setup().rt;
  later.runEffects([wait(100), { type: "if", cond: { flag: "a" }, then: [set("ja")], else: [set("nein")] }]);
  later.state.flags.add("a"); // ändert sich während des Wartens
  later.tick(100);
  assert.deepEqual(flags(later), ["a", "ja"]);
});

test("FA-E-17: wait blockiert bis zur Tick-Zeit, busy zeigt das an", () => {
  const { rt, log } = setup();
  rt.runEffects([set("vorher"), wait(500), set("nachher")]);
  assert.deepEqual(log, ["+vorher"], "sofortige Effekte laufen ohne tick");
  assert.equal(rt.busy, true);
  for (const dt of [0, -100, Number.NaN]) rt.tick(dt);
  rt.tick(499);
  assert.deepEqual(log, ["+vorher"], "499 ms reichen nicht");
  assert.equal(rt.busy, true);
  rt.tick(1);
  assert.deepEqual(log, ["+vorher", "+nachher"]);
  assert.equal(rt.busy, false);
});

test("FA-E-17: übrige Zeit geht an den nächsten Effekt, ein großer Tick schaltet mehrere waits weiter", () => {
  const { rt, log } = setup();
  rt.runEffects([wait(100), wait(100), set("a"), wait(100), set("b")]);
  rt.tick(250);
  assert.deepEqual(log, ["+a"]);
  rt.tick(50);
  assert.deepEqual(log, ["+a", "+b"]);

  const big = setup();
  big.rt.runEffects([wait(100), set("a"), wait(100), set("b")]);
  big.rt.tick(60_000);
  assert.deepEqual(big.log, ["+a", "+b"]);
  assert.equal(big.rt.busy, false);
});

test("FA-E-17: if blockiert wie sein Zweig, danach geht es an der alten Stelle weiter", () => {
  const { rt, log } = setup();
  rt.runEffects([{ type: "if", cond: { not: { flag: "x" } }, then: [wait(100), set("x")] }, set("y")]);
  assert.deepEqual(log, []);
  assert.equal(rt.busy, true);
  rt.tick(100);
  assert.deepEqual(log, ["+x", "+y"]);
});

test("FA-E-17: Effekt ohne Handler meldet effect.unsupported und der Läufer läuft weiter", () => {
  // Eigene Registry nur mit setFlag, damit der Test nicht von Folge-Stories abhängt, die Handler nachtragen (FA-E-20).
  const { rt, log } = setup();
  const messages = [];
  rt.events.on("error", (e) => messages.push(e.message));
  const world = { setFlag: (flag) => rt.setFlag(flag), addItem: () => {}, removeItem: () => {} };
  const runner = createEffectRunner({ content: content(), state: rt.state, world, events: rt.events }, { setFlag: HANDLERS.setFlag });
  runner.run([
    set("a"),
    { type: "face", facing: "left" },
    { type: "startCutscene", cutscene: "c" },
    set("b"),
  ]);
  assert.deepEqual(log, ["+a", "effect.unsupported", "effect.unsupported", "+b"]);
  assert.match(messages[0], /„face“/);
  assert.equal(runner.busy, false);
});

test("FA-E-17: runEffects während eines laufenden Skripts hängt hinten an", () => {
  const { rt, log } = setup();
  rt.runEffects([wait(100), set("a")]);
  rt.runEffects([set("b")]);
  assert.deepEqual(log, [], "b wartet hinter dem laufenden Skript");
  rt.tick(100);
  assert.deepEqual(log, ["+a", "+b"]);
});

test("FA-E-17: ein Zuhörer, der runEffects aufruft, reiht sich hinten ein statt zu verschachteln", () => {
  const { rt, log } = setup();
  rt.events.on("flagChanged", (e) => {
    if (e.flag === "a") rt.runEffects([set("vom-zuhoerer")]);
  });
  rt.runEffects([set("a"), set("b")]);
  assert.deepEqual(log, ["+a", "+b", "+vom-zuhoerer"]);
});

test("FA-E-17: Flags und Inventar melden Ereignisse nur bei echtem Wechsel", () => {
  const { rt, log } = setup();
  rt.runEffects([
    set("a"), set("a"), { type: "clearFlag", flag: "fehlt" }, { type: "clearFlag", flag: "a" },
    { type: "addItem", item: "kerze" }, { type: "addItem", item: "kerze" },
    { type: "removeItem", item: "kerze" }, { type: "removeItem", item: "kerze" }, { type: "removeItem", item: "kerze" },
  ]);
  assert.deepEqual(log, ["+a", "-a", "kerze=1", "kerze=2", "kerze=1", "kerze=0"]);
  assert.deepEqual(snapshotState(rt.state).inventory, {}, "bei 0 fällt der Eintrag weg");
});

test("FA-E-17: jede echte Änderung an Flags und Inventar läuft genau einmal durch around (Andockpunkt für FA-E-23)", () => {
  const state = { flags: new Set(), inventory: new Map() };
  const seen = [];
  const events = { emit: (type, e) => seen.push(`${type}:${JSON.stringify(e)}`), on: () => () => {} };
  const world = createWorld(state, events, (apply) => {
    const before = [...state.flags].join(",");
    apply();
    seen.push(`around:${before}→${[...state.flags].join(",")}`);
  });
  world.setFlag("a");
  world.setFlag("a");
  world.addItem("kerze");
  world.removeItem("seil");
  assert.deepEqual(seen, [
    'flagChanged:{"flag":"a","on":true}', "around:→a",
    'inventoryChanged:{"item":"kerze","count":1}', "around:a→a",
  ]);
});

test("FA-E-17: Folge-Handler tragen sich in die Registry ein und dürfen blockieren", () => {
  const { rt, log } = setup();
  const said = [];
  const handlers = {
    ...HANDLERS,
    say: (_ctx, e) => {
      said.push(e.text);
      return { wait: countdown(1000) };
    },
  };
  const ctx = { content: content(), state: rt.state, world: { setFlag: () => {}, addItem: () => {}, removeItem: () => {} }, events: rt.events };
  const runner = createEffectRunner(ctx, handlers);
  runner.run([{ type: "say", text: "Hallo." }, { type: "say", text: "Tschüss." }]);
  assert.deepEqual(said, ["Hallo."]);
  runner.tick(1000);
  assert.deepEqual(said, ["Hallo.", "Tschüss."]);
  assert.equal(runner.busy, true);
  runner.tick(1000);
  assert.equal(runner.busy, false);
  assert.deepEqual(log, []);
});

test("FA-E-17: das laufende Skript gehört nicht in den Spielstand", () => {
  const { rt } = setup();
  rt.runEffects([wait(100), set("a")]);
  assert.deepEqual(Object.keys(snapshotState(rt.state)), ["room", "player", "flags", "inventory"]);
});

test("FA-E-17: parseEffects prüft Listen von außen und meldet effect.invalid", () => {
  const ok = parseEffects([{ type: "if", cond: { hasItem: "kerze" }, then: [{ type: "setFlag", flag: "licht" }] }]);
  assert.equal(ok.ok, true);
  for (const bad of [{ type: "setFlag", flag: "a" }, [{ type: "fliegen" }], [{ type: "if", cond: {}, then: [] }]]) {
    const r = parseEffects(bad);
    assert.equal(r.ok, false, JSON.stringify(bad));
    assert.equal(r.error.code, "effect.invalid");
  }
});
