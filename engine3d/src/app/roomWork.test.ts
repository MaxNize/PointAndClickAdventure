import assert from "node:assert/strict";
import { test } from "node:test";
import { ROOMS } from "../features/light/testRooms.ts";
import { content, worlds } from "../world/testWorld.ts";
import { createRoomFiles } from "./roomFiles.ts";
import { assetsOf } from "./roomWork.ts";

test("FA-E-31: Ein Raum lädt auch, was darin von Hand zu Hand geht, sonst stünde dort für immer der Graukasten", () => {
  const room = worlds.get("werkstatt")!, more = new Map([...worlds, ["werkstatt", { ...room, gives: { kiste: { asset: "holzkiste", from: "kolben", hands: "beide" as const } } }] as const]);
  const ids = assetsOf("werkstatt", { content, worlds: more });
  for (const id of ["werkstatt-huelle", "holzkiste", ...room.assets.map((a) => a.id)]) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
});

test("FA-E-31: Kommen beim Start Dateien nicht an, weiß das Spiel, was dem Startraum fehlt, und kann es nachholen", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(globalThis, "fetch", () => Promise.resolve(new Response(null, { status: 503 })));
  t.mock.method(globalThis, "setTimeout", (go: () => void, ms = 0) => { if (ms <= 2000) queueMicrotask(go); return 0; });
  const files = createRoomFiles({ content, worlds, built: ["foyer-huelle", "lio"], lights: { foyer: [] }, lit: ROOMS.filter((r) => r.room === "foyer"), models: "normal" });
  await files.start("foyer", ["lio"], () => {});
  assert.deepEqual([...files.lost], [["foyer", ["/foyer-huelle.glb", "/licht/foyer.bin"]]]);
});
