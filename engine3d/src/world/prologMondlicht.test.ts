// Reginas Haar im Mondlicht: Die Lampe `mondkante` gibt es nur, wenn sie am Ende des Prologs die Tischlampe gelöscht hat.
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three";
import { createRuntime } from "@engine/core/runtime/runtime.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { roomLamps, shadowNames } from "../features/light/seats.ts";
import { readLight } from "../features/light/shared.ts";
import { createRoomDrives } from "./drives.ts";
import { loadGame } from "./loadGame.ts";
import type { PlayOf } from "./sceneSchema.ts";

const { content, worlds } = loadGame(GAMES.hauptspiel!), world = worlds.get("zimmer")!, NAME = "mondkante";
const values = readLight("zimmer", world), lamp = values.lights.find(({ name }) => name === NAME)!;
const EVENING = ["zimmer.betreten", "zimmer.regina-kennengelernt", "tag.abend"];

/** Stärke der Lampe, `sec` Sekunden nachdem diese Flags gelten */
function levelWith(flags: readonly string[], sec = 0): number {
  const { state } = createRuntime(content, { room: "zimmer", spawn: "von-korridor" }), drives = createRoomDrives(world, content.rooms.get("zimmer")!.def);
  drives.sync(state, { snap: true });
  for (const flag of flags) state.flags.add(flag);
  drives.sync(state);
  for (let t = 0; t < sec; t += 0.05) drives.update(0.05);
  return drives.lightLevel(NAME);
}

test("FA-E-35: Das Mondlicht auf Reginas Haar ist am Tag und am Abend aus und geht erst mit der gelöschten Lampe an", () => {
  for (const flags of [[], EVENING, [...EVENING, "zimmer.abend", "szene.box-verstecken.allein"], [...EVENING, "szene.regina-abend.zeigt"]]) assert.equal(levelWith(flags, 5), 0, flags.join());
  const off = [...EVENING, "zimmer.lampe-aus"], early = levelWith(off, 0.5);
  assert.ok(early > 0 && early < 0.5, `nach 0,5 s ${early.toFixed(2)}: Es soll langsam kommen, während die Lampe geht`);
  assert.ok(levelWith(off, 5) > 0.99);
});

test("FA-E-35: Das Mondlicht trifft Reginas Kopf dort, wo sie steht, und kommt wie der Mond auf dem Bett von rechts oben", () => {
  const steps = world.scenes["prolog-ende"]!.plays!.find((p): p is PlayOf<"figure"> => p.do === "figure" && p.who === "regina-aurum-zimmerpartnerin")!.points, [x, z] = steps.at(-1)!;
  const from = new Vector3(...lamp.position), ray = new Vector3(x, 1.4, z).sub(from), aim = new Vector3(...lamp.target!).sub(from);
  assert.ok(ray.length() < lamp.range! * 0.7, `${ray.length().toFixed(2)} m weit weg`);
  assert.ok((ray.angleTo(aim) * 180) / Math.PI < lamp.angle! * 0.6, "Ihr Kopf liegt am Rand des Kegels");
  assert.ok(ray.y < -0.4 && ray.x < 0, "Es kommt nicht von rechts oben");
});

test("FA-E-34: Das Mondlicht rechnet nur in Echtzeit, auf dem freien Platz mit Schatten, die Lichtdatei bleibt gleich", () => {
  assert.deepEqual([lamp.bake, lamp.layer], ["none", undefined]);
  assert.deepEqual(shadowNames(roomLamps(values, true)), ["sonne", NAME]);
});
