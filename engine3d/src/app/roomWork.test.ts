import assert from "node:assert/strict";
import { test } from "node:test";
import { content, worlds } from "../world/testWorld.ts";
import { assetsOf } from "./roomWork.ts";

test("FA-E-31: Ein Raum lädt auch, was darin von Hand zu Hand geht, sonst stünde dort für immer der Graukasten", () => {
  const room = worlds.get("werkstatt")!, more = new Map([...worlds, ["werkstatt", { ...room, gives: { kiste: { asset: "holzkiste", from: "kolben", hands: "beide" as const } } }] as const]);
  const ids = assetsOf("werkstatt", { content, worlds: more });
  for (const id of ["werkstatt-huelle", "holzkiste", ...room.assets.map((a) => a.id)]) assert.ok(ids.includes(id), id);
  assert.equal(new Set(ids).size, ids.length);
});
