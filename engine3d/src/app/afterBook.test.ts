// Der Raum wartet auf das Rezeptbuch (FA-G-01), mit der echten Uhr und dem echten Prüfungstisch des Hauptspiels.
import assert from "node:assert/strict";
import test from "node:test";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "../world/drives.ts";
import { loadGame } from "../world/loadGame.ts";
import { APART, BOOK, BREATH, createAfterBook } from "./afterBook.ts";
import { createRuntimeHost } from "./runtimeHost.ts";

const { content, worlds } = loadGame(GAMES.hauptspiel!), ROOM = "pruefungssaal", STEP = 0.05;
const TRANK = "pivot:klaerwasser-trank";

function table(items: string[] = []) {
  const def = content.rooms.get(ROOM)!.def, host = createRuntimeHost(createRuntime(content, { room: ROOM, spawn: Object.keys(def.spawns)[0]! })), { runtime } = host;
  runtime.setFlag("rezeptbuch.erhalten");
  runtime.setFlag("pruefung.begonnen");
  for (const item of items) runtime.runEffects([{ type: "addItem", item }]);
  const drives = createRoomDrives(worlds.get(ROOM)!, def), book = createAfterBook(host, (state) => drives.sync(state));
  drives.sync(runtime.state, { snap: true });
  for (const change of ["flagChanged", "inventoryChanged"] as const) runtime.events.on(change, book.changed);
  const run = (sec: number) => { for (let t = 0; t < sec - 1e-9; t += STEP) { host.frame(STEP * 1000); book.update(STEP); drives.update(STEP); } };
  const look = () => ({ fill: drives.liquids.get("klaerwasser")!.fill, mix: drives.liquids.get("klaerwasser")!.mix, glow: drives.glow.get(TRANK)! });
  return { host, runtime, drives, run, look, craft: (recipe: string) => assert.deepEqual(runtime.dispatch({ type: "craft", recipe }), { ok: true }) };
}

test("FA-G-01: das Glas ist leer und dunkel, füllt sich erst nach dem Zuklappen und leuchtet dann", () => {
  const { host, runtime, run, look, craft } = table();
  assert.deepEqual(look(), { fill: 0, mix: 0, glow: 0 });
  const close = host.hold(BOOK);
  craft("klaerwasser");
  run(5);
  assert.equal(runtime.state.inventory.get("klaerwasser"), 1, "im Inventar liegt es sofort");
  assert.deepEqual(look(), { fill: 0, mix: 0, glow: 0 }, "hinter dem Buch geschieht nichts");
  close();
  run(BREATH - STEP);
  assert.equal(look().fill, 0, "ein Atemzug");
  let last = 0;
  for (let i = 0; i < 100; i++) { run(STEP); const { fill } = look(); assert.ok(fill >= last, "der Spiegel steigt nur"); last = fill; }
  assert.ok(look().fill > 0.3 && look().glow > 0.4, JSON.stringify(look()));
  assert.equal(look().mix, 0, "das Trübe hat sich geklärt");
});

test("FA-G-01: noch einmal herstellen lässt das volle Glas voll, auch hinter dem Buch", () => {
  const { host, run, look, craft } = table(["klaerwasser"]), full = look(), close = host.hold(BOOK);
  craft("klaerwasser");
  run(1);
  close();
  run(1);
  assert.deepEqual(look(), full);
});

test("FA-G-01: wer schon im Korridor hergestellt hat, findet volle, klare Gläser vor", () => {
  const { look, drives } = table(["klaerwasser", "bindeleim"]);
  assert.ok(look().fill > 0.3 && look().glow > 0.4);
  assert.equal(look().mix, 0);
  assert.deepEqual([...drives.liquids.values()].map(({ stir }) => stir), [0, 0]);
});

test("FA-G-01: ohne Buch und bei jedem anderen Grund, die Uhr zu halten, gleicht sich der Raum sofort ab", () => {
  const { host, run, look, craft } = table(), release = host.hold("transit");
  craft("klaerwasser");
  run(1);
  assert.ok(look().fill > 0.05);
  release();
});

test("FA-G-01: in einem Zug Hergestelltes füllt sich nacheinander, in der Reihenfolge des Herstellens", () => {
  const { host, drives, run, craft } = table(), fills = () => ["bindeleim", "klaerwasser"].map((id) => drives.liquids.get(id)!.fill > 0), close = host.hold(BOOK);
  craft("bindeleim");
  craft("klaerwasser");
  craft("bindeleim");
  close();
  run(BREATH + 2 * STEP);
  assert.deepEqual(fills(), [true, false]);
  run(APART - 3 * STEP);
  assert.deepEqual(fills(), [true, false], "das zweite wartet");
  run(5 * STEP);
  assert.deepEqual(fills(), [true, true]);
});

test("FA-G-01: geschieht dazwischen etwas, gleicht sich der Raum ganz ab, und nichts geht zurück", () => {
  const { host, runtime, drives, run, craft } = table(), close = host.hold(BOOK);
  craft("bindeleim");
  craft("klaerwasser");
  close();
  run(BREATH + 2 * STEP);
  runtime.setFlag("pruefung.kupfer.getrennt");
  let last = 0;
  for (let i = 0; i < 40; i++) { run(STEP); const { fill } = drives.liquids.get("klaerwasser")!; assert.ok(fill > last || i > 30, `Bild ${i}`); last = fill; }
});
