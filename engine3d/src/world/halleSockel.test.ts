// Zweiter Sockel in der Halle (Kapitel 3): Er steht nur zu seinen Bedingungen da, schneidet nichts und lässt den Weg frei.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3 } from "three";
import def, { LABEL } from "../../assets-src/halle-sockel/index.ts";
import lampe from "../../assets-src/halle-lampe/index.ts";
import statue from "../../assets-src/halle-statue/index.ts";
import { type AssetDef, createKit } from "../../assets-src/kit/index.ts";
import type { Condition } from "../../../src/engine/core/schema/index.ts";
import { subConditions } from "../../../src/engine/core/state/conditions.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";

const game = loadGame(GAMES.kapitel3), world = game.worlds.get("halle")!, room = game.content.rooms.get("halle")!.def;
const flagsOf = (cond: Condition): string[] => ("flag" in cond ? [cond.flag] : subConditions(cond).flatMap(flagsOf));
const placeOf = (id: string) => world.assets.find((a) => a.id === id)!.at!;
/** Umriss eines gebauten Dings im Raum, ohne Klickkörper */
async function boxOf(asset: AssetDef): Promise<Box3> {
  const o = await asset.build(createKit(asset.id).kit), box = new Box3(), [x, z] = placeOf(asset.id);
  o.position.set(x / 200, 0, z! / 200); o.updateMatrixWorld(true);
  o.traverse((m) => { if ("isMesh" in m && !m.name.startsWith("hotspot:")) box.union(new Box3().setFromObject(m)); });
  return box;
}

test("FA-E-32: Der zweite Sockel steht in Kapitel 3 da, bis seine Bedingung endet, und vorher nicht", () => {
  const BEGUN = "kapitel3.begonnen", ends = flagsOf(room.parts!["k3-sockel"]!.visibleIf!).filter((flag) => flag !== BEGUN);
  const shown = (...flags: string[]) => { const drives = createRoomDrives(world, room); drives.sync({ flags: new Set(flags), inventory: new Map() }, { snap: true }); drives.update(0); return (drives.shown.get("part:halle-sockel") ?? 1) > 0; };
  assert.equal(ends.length, 1);
  assert.deepEqual([shown(), shown(BEGUN), shown(BEGUN, ...ends)], [false, true, false]);
});

test("FA-E-32: Der zweite Sockel schneidet weder die Statue daneben noch die Lampe und steht nicht im Weg", async () => {
  const own = await boxOf(def);
  for (const other of [statue, lampe]) assert.ok(!own.intersectsBox(await boxOf(other)), other.id);
  const front = Math.min(...room.walkable!.outer.map(([, y]) => y!)) / 200;
  assert.ok(own.max.z < front, `Sockel bis z ${own.max.z.toFixed(2)}, der Weg beginnt bei ${front.toFixed(2)}`);
});

test("FA-E-34: Der Schein der Lampe am zweiten Sockel sitzt an der Lampe, an der Flamme", () => {
  const light = world.lights!.sockellampe as unknown as { position: number[] }, [x, z] = placeOf(lampe.id);
  assert.ok(Math.hypot(light.position[0]! - x / 200, light.position[2]! - z! / 200) < 0.05 && light.position[1]! < 0.5, light.position.join("/"));
});

test("FA-E-32: Auf dem Schild des zweiten Sockels steht Wort für Wort, was der Klick vorliest", () => {
  const texts = JSON.stringify(room.hotspots!["hotspot-sockel"]!.verbs!.look);
  assert.ok(texts.toUpperCase().includes(LABEL.map((line) => `${line}.`).join(" ")), LABEL.join(" / "));
});
