import assert from "node:assert/strict";
import { test } from "node:test";
import type { Feature } from "./context.ts";
import { runFeatures } from "./runFeatures.ts";
import type { Stage, StageRoom } from "./stage.ts";
import { undoableSteps } from "./undoable.ts";

/** Bühne mit `ids`. Jeder Raum ist ein neues Objekt, wie nach dem Wiederkommen. */
function stageOf(...ids: string[]) {
  const rooms = new Map(ids.map((id) => [id, { id } as StageRoom]));
  return { rooms, stage: { rooms, room: (id: string) => rooms.get(id)! } as unknown as Stage };
}
/** Paket, das mitschreibt, was ihm geschieht */
const noting = (name: string, log: string[]): Feature => () => ({
  room: ({ id }) => { log.push(`${name} +${id}`); return { update: () => log.push(`${name} ${id}`), dispose: () => log.push(`${name} -${id}`) }; },
  update: () => log.push(`${name} alle`), dispose: () => log.push(`${name} Ende`),
});

test("FA-E-31: Pakete bekommen jeden Raum einzeln, beim Gehen rückwärts, und wieder, wenn er zurückkommt", () => {
  const log: string[] = [], { stage, rooms } = stageOf("a", "b"), all = runFeatures({ stage }, { eins: noting("1", log), zwei: noting("2", log) });
  const take = () => log.splice(0).join(", ");
  assert.equal(take(), "1 +a, 2 +a, 1 +b, 2 +b");
  all.update({ dt: 0, time: 0 });
  assert.equal(take(), "1 a, 1 b, 1 alle, 2 a, 2 b, 2 alle");
  all.leave("a");
  assert.equal(take(), "2 -a, 1 -a");
  all.update({ dt: 0, time: 0 });
  assert.equal(take(), "1 b, 1 alle, 2 b, 2 alle", "ein gegangener Raum rechnet nicht mehr");
  rooms.set("a", { id: "a" } as StageRoom);
  all.enter("a");
  assert.equal(take(), "1 +a, 2 +a");
  assert.throws(() => all.enter("a"), /feature\.room-twice/);
  all.dispose();
  assert.equal(take(), "2 -a, 1 -a, 2 -b, 1 -b, 1 Ende, 2 Ende");
});

test("FA-E-31: Scheitert ein Paket an einem Raum, der später kommt, läuft der Raum ohne dieses Paket, und alle anderen lassen ihn trotzdem los", (t) => {
  const errors = t.mock.method(console, "error", () => {}), log: string[] = [], { stage, rooms } = stageOf("b");
  const broken: Feature = () => ({ room: ({ id }) => { if (id === "a") throw new Error("kaputt"); return { dispose() { throw new Error("klemmt"); } }; }, dispose() {} });
  const all = runFeatures({ stage }, { eins: noting("1", log), kaputt: broken, zwei: noting("2", log) });
  rooms.set("a", { id: "a" } as StageRoom);
  all.enter("a");
  all.leave("a"); all.leave("b"); all.leave("b");
  assert.deepEqual(log, ["1 +b", "2 +b", "1 +a", "2 +a", "2 -a", "1 -a", "2 -b", "1 -b"]);
  assert.deepEqual(errors.mock.calls.map((c) => String(c.arguments[0]).split(":")[0]), ["feature.room-failed", "feature.leave-failed"]);
});

test("FA-E-31: Scheitert ein Paket an einem Raum, der beim Start steht, startet das Spiel nicht und nennt Paket, Raum und Ursache", () => {
  const cause = new Error("kaputt"), broken: Feature = () => ({ room: ({ id }) => { if (id === "b") throw cause; return undefined; }, dispose() {} });
  assert.throws(() => runFeatures({ stage: stageOf("a", "b").stage }, { "licht.ts": broken }), (e: Error) => e.message === "feature.room-failed: licht.ts scheitert in „b“: Error: kaputt" && e.cause === cause);
});

/** Paket, das in drei Schritten aufbaut und nach jedem etwas angemeldet hat. `breaks`: Schritt, in dem es wirft */
const stepping = (held: Set<string>, breaks = 0): Feature => () => ({
  room: ({ id }) => undoableSteps(function* (later) {
    for (const n of [1, 2, 3]) {
      if (n === breaks) throw new Error("kaputt");
      held.add(`${id}${n}`); later(() => held.delete(`${id}${n}`));
      yield `Schritt ${n}`;
    }
    return { update() { held.add(`Bild ${id}`); } };
  }),
  dispose() {},
});

test("FA-E-31: Baut ein Paket in Schritten und bricht der Raum dazwischen ab, bleibt nichts angemeldet, auch vom Paket davor", () => {
  for (const after of [1, 2, 3, 4, 5]) {
    const held = new Set<string>(), log: string[] = [], { stage, rooms } = stageOf(), all = runFeatures({ stage }, { eins: noting("1", log), zwei: stepping(held) });
    rooms.set("a", { id: "a" } as StageRoom);
    const steps = all.entering("a");
    for (let i = 0; i < after; i++) steps.next();
    assert.equal(held.size, Math.min(3, after - 1));
    all.update({ dt: 0, time: 0 });
    assert.equal(held.has("Bild a"), after === 5, "vor dem letzten Schritt rechnet das Paket den Raum nicht");
    held.delete("Bild a");
    steps.return();
    all.leave("a");
    assert.deepEqual([[...held], log.filter((l) => l === "1 -a").length], [[], 1], `Abbruch nach Schritt ${after}`);
    all.enter("a");
    assert.equal(held.size, 3, "danach kann der Raum wiederkommen");
  }
});

test("FA-E-31: Wirft ein Paket zwischen zwei Schritten, bleibt nichts davon angemeldet, und der Raum läuft ohne es", (t) => {
  const errors = t.mock.method(console, "error", () => {}), held = new Set<string>(), log: string[] = [], { stage, rooms } = stageOf(), all = runFeatures({ stage }, { eins: stepping(held, 3), zwei: noting("2", log) });
  rooms.set("a", { id: "a" } as StageRoom);
  all.enter("a");
  all.update({ dt: 0, time: 0 });
  assert.deepEqual([[...held], log, errors.mock.callCount()], [[], ["2 +a", "2 a", "2 alle"], 1]);
});
