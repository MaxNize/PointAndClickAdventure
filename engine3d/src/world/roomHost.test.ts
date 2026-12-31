// Lebenslauf der Räume ohne Browser: abbrechen, scheitern, nachholen, freigeben. Kein Raum bleibt hängen, keiner lässt etwas liegen.
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { createRoomHost, type RoomWork } from "./roomHost.ts";

const tick = (ms = 0) => new Promise<void>((go) => setTimeout(go, ms));
/** Räume in einer Reihe: a, b, c … Jeder belegt 100 MB. `stands`: was gerade in der Welt steht, auch halb gebaut */
function setup(count: number, { rooms, megabytes = 2048, slow = 0, lacking = false, ...own }: { rooms?: number; megabytes?: number; slow?: number; lacking?: boolean } & Partial<RoomWork<string>> = {}) {
  const ids = [..."abcdefghij"].slice(0, count), stands = new Set(["a"]), log: string[] = [];
  let shown = "a";
  const work: RoomWork<string> = {
    async load(room, signal) { log.push(`lädt ${room}`); await tick(slow); signal.throwIfAborted(); return { files: room, missing: false }; },
    *build(room, files) { assert.ok(!stands.has(room), `${room} steht zweimal`); stands.add(room); log.push(files ? `baut ${room}` : `grau ${room}`); yield "1"; yield "2"; },
    warm: async (_, turn) => { await turn(); }, free(room) { assert.ok(room !== shown, `${room} ist zu sehen`); stands.delete(room); log.push(`frei ${room}`); }, complete: () => Promise.resolve(false), ...own,
  };
  const rings = (from: string) => { const at = ids.indexOf(from), out: string[][] = []; for (let d = 1; d < count; d++) { const ring = [ids[at - d], ids[at + d]].filter((x) => x !== undefined); if (ring.length) out.push(ring); } return out; };
  const host = createRoomHost({ work, first: "a", lacking, rings, pinned: () => [shown], budget: { megabytes, ...(rooms ? { rooms } : {}) }, megabytes: () => stands.size * 100, turn: () => tick(), delay: () => tick() });
  return { host, stands, log, ids, go: async (room: string) => { await host.want(room); shown = room; host.settle(room); } };
}
const silent = (t: TestContext) => { const said = t.mock.method(console, "error", () => {}); t.mock.method(console, "warn", () => {}); return () => said.mock.calls.map((c) => String(c.arguments[0]).split(":")[0]); };

test("FA-E-31: Reicht der Speicher, stehen am Ende alle Räume, die nächsten zuerst, und keiner geht", async () => {
  const { host, stands, log } = setup(5);
  await host.done;
  assert.deepEqual([stands.size, log.filter((l) => l.startsWith("baut"))], [5, ["baut b", "baut c", "baut d", "baut e"]]);
  assert.ok(!log.some((l) => l.startsWith("frei")));
});

test("FA-E-31: Über der Grenze gehen ferne Räume, der Raum im Bild und seine Nachbarn nie", async () => {
  const { host, stands, ids, go } = setup(8, { megabytes: 400 });
  for (const id of [...ids, ...ids.toReversed()]) {
    await go(id);
    await host.done;
    const at = ids.indexOf(id);
    for (const near of [ids[at - 1], id, ids[at + 1]]) assert.ok(!near || stands.has(near), `in ${id} fehlt ${near}`);
    assert.ok(stands.size <= 4, `${stands.size} Räume`);
  }
});

test("FA-E-31: Mit höchstens zwei Räumen geht bei jedem Schritt einer, und jeder wird bereit", async () => {
  const { host, stands, ids, go } = setup(6, { rooms: 2 });
  for (const id of [...ids, ...ids.toReversed()]) { await go(id); assert.ok(host.ready(id)); assert.ok(stands.size <= 2); }
});

test("FA-E-31: Wer vor einer Tür wartet, überholt alles andere, auch mitten im Laden, und was niemand mehr braucht, bricht sauber ab", async () => {
  const { host, stands, log, go } = setup(6, { rooms: 2, slow: 5 });
  await tick(1); // „b“ lädt
  assert.equal(host.phase("b"), "loading");
  await go("f");
  assert.ok(host.ready("f") && !log.includes("baut b"), log.join());
  await host.done;
  assert.deepEqual([...stands].sort(), ["a", "f"]);
  await go("b");
  assert.ok(host.ready("b"), "auch nach dem Abbruch");
});

test("FA-E-31: Wirft der Aufbau, folgt ein zweiter Versuch mit frischen Dateien, danach stehen Graukästen, und nichts bleibt liegen", async (t) => {
  const codes = silent(t);
  for (const [fails, built] of [[1, "b"], [2, undefined]] as const) {
    let left = fails;
    const from: unknown[] = [], half: string[] = [], { host } = setup(2, {
      *build(room, files) { half.push(room); yield "halb"; if (left-- > 0) throw new Error("kaputt"); from.push(files); }, free: () => { half.pop(); },
    });
    await host.done;
    assert.deepEqual([host.ready("b"), from, half], [true, [built], ["b"]]);
  }
  assert.deepEqual(codes(), Array(3).fill("stage.build-failed"));
});

test("FA-E-31: Fehlt eine Datei, ist der Raum trotzdem bereit und wird neu gebaut, sobald sie da ist und ihn niemand sieht", async (t) => {
  silent(t);
  let there = false, loads = 0;
  const { host, log } = setup(2, { load: (room) => { loads++; return Promise.resolve({ files: room, missing: !there }); }, complete: () => Promise.resolve((there = true)) });
  await host.done;
  for (let i = 0; i < 50 && loads < 2; i++) await tick(2);
  await host.done;
  assert.deepEqual([host.ready("b"), loads, log.filter((l) => !l.startsWith("lädt"))], [true, 2, ["baut b", "frei b", "baut b"]]);
});

test("FA-E-31: Fehlte dem Startraum eine Datei, wird auch er neu gebaut, aber erst, wenn ihn niemand mehr sieht", async (t) => {
  silent(t);
  const { host, log, go } = setup(2, { lacking: true, complete: () => Promise.resolve(true) }), built = () => log.filter((l) => l.endsWith(" a"));
  await host.done;
  for (let i = 0; i < 10; i++) await tick(2);
  assert.deepEqual([host.ready("a"), built()], [true, []], "er ist zu sehen");
  await go("b");
  for (let i = 0; i < 50 && !built().includes("baut a"); i++) await tick(2);
  await host.done;
  assert.deepEqual([host.ready("a"), built()], [true, ["frei a", "lädt a", "baut a"]]);
});

test("FA-E-31: Ein halb gebauter Raum, der für den gewünschten ruht, bricht ab, statt ihn für immer aufzuhalten", { timeout: 5000 }, async () => {
  const { host, stands, go } = setup(4, { rooms: 2 });
  while (host.phase("b") !== "building") await tick();
  await Promise.race([go("d"), tick(1000).then(() => { throw new Error("„d“ kommt nie"); })]);
  assert.deepEqual([host.ready("d"), stands.has("b")], [true, false]);
});

test("FA-E-31: Öffnet sich eine Tür, rückt ihr Raum vor, was gerade lädt, läuft weiter", async () => {
  const log: string[] = [], order = ["b", "c", "d", "e"], from: string[] = [], signals: AbortSignal[] = [];
  const host = createRoomHost({
    first: "x", rings: (room) => { from.push(room); return [[...order]]; }, pinned: () => ["x"], budget: { megabytes: 1e6 }, megabytes: () => 0, turn: () => tick(), delay: () => tick(),
    work: { async load(room, signal) { log.push(room); signals.push(signal); await tick(5); signal.throwIfAborted(); return { files: room, missing: false }; }, *build() { yield "steht"; }, warm: () => Promise.resolve(), free(room) { log.push(`frei ${room}`); }, complete: () => Promise.resolve(false) },
  });
  while (!log.length) await tick();
  host.settle("a");
  order.splice(0, 4, "e", "b", "c", "d");
  host.reorder();
  assert.equal(from.at(-1), "a", "gezählt wird ab dem Raum, in dem man ist");
  assert.equal(host.phase("b"), "loading");
  await host.done;
  assert.deepEqual(log, ["b", "e", "c", "d"]);
  assert.ok(signals.every(({ aborted }) => !aborted), "abgebrochen wird nichts");
  host.reorder();
  await host.done;
  assert.equal(log.length, 4, "es beginnt nichts von vorn");
});
