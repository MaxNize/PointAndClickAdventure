// Was die Reihenfolge der Räume im laufenden Spiel neu zählt.
import assert from "node:assert/strict";
import test from "node:test";
import { followDoors, startRooms } from "./rooms.ts";

test("FA-E-31: Ein Flag oder ein Gegenstand kann eine Tür öffnen, neu gezählt wird höchstens einmal je Bild", () => {
  const heard = new Map<string, () => void>();
  let counted = 0;
  const frame = followDoors({ on: (name: string, run: () => void) => { heard.set(name, run); return () => {}; } } as never, () => { counted++; });
  const after = (...names: string[]) => { counted = 0; for (const name of names) heard.get(name)?.(); frame(); return counted; };
  assert.deepEqual([after(), after("flagChanged", "flagChanged", "inventoryChanged"), after(), after("inventoryChanged"), after("flagChanged")], [0, 1, 0, 1, 1]);
});

/** Startraum „a“ mit Türen nach b, c und d, die nach b braucht das Flag. Was geladen wird, steht der Reihe nach in `log`. */
function game() {
  const log: string[] = [], heard: (() => void)[] = [], turns: (() => void)[] = [], state = { flags: new Set<string>(), inventory: new Map() };
  const door = (room: string, flag?: string) => ({ name: room, exit: { room, spawn: "s", ...(flag && { if: { flag } }) } });
  const defs = new Map(["a", "b", "c", "d"].map((id) => [id, { def: { hotspots: id === "a" ? { b: door("b", "auf"), c: door("c"), d: door("d") } : {} }, world: { passages: {}, assets: [], gives: {}, boards: {} } }]));
  const stage = { worlds: new Map([...defs].map(([id, { world }]) => [id, world])), rooms: new Map([["a", { id: "a", group: { visible: true } }]]), active: { id: "a" }, plan: (id: string) => defs.get(id), *adding() { yield "steht"; }, sync() {} };
  const rooms = startRooms({
    stage, content: { rooms: defs }, built: [], lost: new Map(), baked: new Map(), hasLight: () => false, newLamps() {}, shown: () => "a", rebuild: { state: "fertig" }, transit: { active: false, waiting: false }, exit: {},
    runtime: { state, events: { on: (_: string, run: () => void) => { heard.push(run); return () => {}; } } }, renderer: { info: { memory: { total: 0 } } }, features: { quiet: () => false, *entering() {} }, actors: { *entering() {} },
    store: { want: (id: string) => { log.push(id); return Promise.resolve(new Map()); }, release() {} }, warmup: { heat: (_: string, turn: () => Promise<void>) => turn(), finish: () => Promise.resolve() },
  } as unknown as Parameters<typeof startRooms>[0], turns);
  return { log, state, rooms, change: () => { for (const run of heard) run(); }, frame: async () => { rooms.turn(1 / 60); await new Promise((go) => setTimeout(go)); } };
}

test("FA-E-31: Im Spiel lädt zuerst, wohin eine offene Tür führt, und öffnet ein Flag eine weitere, kommt ihr Raum als Nächster", async () => {
  for (const opens of [false, true]) {
    const { log, state, rooms, change, frame } = game();
    for (let n = 0; n < 200 && !log.length; n++) await frame();
    if (opens) { state.flags.add("auf"); change(); }
    for (let n = 0; n < 200 && !["b", "c", "d"].every(rooms.ready); n++) await frame();
    assert.deepEqual(log, opens ? ["c", "b", "d"] : ["c", "d", "b"]);
  }
});
