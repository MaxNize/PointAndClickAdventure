// Ein vertipptes Flag unter `shades` verbirgt nie jemanden. Das soll auffallen.
import assert from "node:assert/strict";
import test from "node:test";
import { composeRooms } from "../../../world/room3d.ts";
import { content, worlds } from "../../../world/testWorld.ts";
import { checkFlags } from "./checkFlags.ts";

test("FA-E-96: Ein Flag unter `shades`, das nichts setzt, ist offen, mit Datei und Stelle", () => {
  const { rooms } = composeRooms({
    "world3d/foyer/base.json": { schemaVersion: 1, id: "foyer", frame: worlds.get("foyer")!.frame, assets: [{ id: "putto" }] },
    "world3d/foyer/effekte.json": { schemaVersion: 1, shades: { eins: { actor: "player", when: { flag: "test.schatten" }, fear: { flag: "test.angst" } } } },
  });
  assert.deepEqual(checkFlags(rooms, content).map((i) => [i.level, i.code, i.file, i.path]), ["when", "fear"].map((k) => ["open", "room3d.flag-never", "world3d/foyer/effekte.json", `shades.eins.${k}`]));
});
