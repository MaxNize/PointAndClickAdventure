import assert from "node:assert/strict";
import { test } from "node:test";
import type { Feature } from "./context.ts";
import { runFeatures } from "./runFeatures.ts";
import type { Stage, StageRoom } from "./stage.ts";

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
