// Was sich auflöst, fehlt beim Backen ganz: als Empfänger und als Schattenwerfer.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { buildAsset } from "../../assets-src/kit/export.ts";
import { defineAsset } from "../../assets-src/kit/index.ts";
import type { Room3D } from "../../src/world/schema.ts";
import { worlds } from "../../src/world/testWorld.ts";
import { withoutTargets } from "./buildTargets.ts";
import { collectRoom } from "./scene.ts";

test("FA-E-91: Ein Ziel fehlt beim Backen als Empfänger und als Schattenwerfer, eine Figur ändert nichts", async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ziele-"));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const budget = { triangles: 1000, size: [2, 2, 2] as [number, number, number], tolerance: 2 };
  for (const id of ["putto", "kiste"]) {
    const { glb } = await buildAsset(defineAsset({ id, budget, build: (kit) => { const block = (h: number) => kit.mesh(kit.bevelBox(0.5, h, 0.5), "messing"); return kit.group(block(0.5), kit.pivot(`deckel-${id}`, [0, 1, 0], block(0.1))); } }));
    fs.writeFileSync(path.join(dir, `${id}.glb`), glb);
  }
  const collect = (dissolves: Room3D["dissolves"]) => {
    const { world, hidden } = withoutTargets({ ...worlds.get("foyer")!, assets: [{ id: "putto" }, { id: "kiste" }], motions: {}, parts: {}, signals: {}, doors: {}, dissolves }, new Set());
    const { receivers, tri } = collectRoom(world, { dir, hidden });
    return { putto: receivers.filter((r) => r.asset === "putto").length, kiste: receivers.filter((r) => r.asset === "kiste").length, triangles: tri.length / 9 };
  };
  const how = { to: "staub", from: "oben" as const, sec: 4 }, all = collect({});
  assert.ok(all.putto === all.kiste && all.kiste === 2, JSON.stringify(all));
  assert.deepEqual(collect({ a: { asset: "putto", ...how } }), { putto: 0, kiste: 2, triangles: all.triangles / 2 });
  const lid = collect({ a: { node: "pivot:deckel-kiste", ...how } });
  assert.deepEqual([lid.putto, lid.kiste], [2, 1]);
  assert.ok(lid.triangles < all.triangles && lid.triangles > all.triangles / 2);
  assert.deepEqual(collect({ a: { actor: "testfigur", ...how } }), all);
  assert.deepEqual(collect({ a: { actor: "testfigur", leaves: "putto", ...how } }), { putto: 0, kiste: 2, triangles: all.triangles / 2 }, "Was zurückbleibt, steht vorher nicht da");
});
