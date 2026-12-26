// Licht auf den Figuren am Abend im Zimmer. Solange die Tischlampe brennt, zeichnet `saum-lampe` ihre Kanten. Hat Regina sie am
// Ende des Prologs gelöscht, bekommt ihr Haar Mondlicht von der Lampe `mondkante`.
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

const { content, worlds } = loadGame(GAMES.hauptspiel!), world = worlds.get("zimmer")!, NAME = "mondkante", EDGE = "saum-lampe";
const values = readLight("zimmer", world), lamp = values.lights.find(({ name }) => name === NAME)!;
const EVENING = ["zimmer.betreten", "zimmer.regina-kennengelernt", "tag.abend"];

/** Stärke der Lampe, `sec` Sekunden nachdem diese Flags gelten */
function levelWith(flags: readonly string[], sec = 0, name = NAME): number {
  const { state } = createRuntime(content, { room: "zimmer", spawn: "von-korridor" }), drives = createRoomDrives(world, content.rooms.get("zimmer")!.def);
  drives.sync(state, { snap: true });
  for (const flag of flags) state.flags.add(flag);
  drives.sync(state);
  for (let t = 0; t < sec; t += 0.05) drives.update(0.05);
  return drives.lightLevel(name);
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

test("FA-E-35: Das Kantenlicht der Tischlampe gilt nur Figuren und nur am Abend, solange sie brennt", () => {
  assert.ok(values.figures.some(({ name }) => name === EDGE) && !values.lights.some(({ name }) => name === EDGE), "Es träfe auch den Raum");
  assert.equal(levelWith([], 5, EDGE), 0, "am Tag");
  assert.ok(levelWith(EVENING, 5, EDGE) > 0.9, "am Abend");
  assert.equal(levelWith([...EVENING, "zimmer.lampe-aus"], 5, EDGE), 0, "nach dem Löschen");
});

test("FA-E-35: Das Kantenlicht kommt am Abend von hinten und erreicht auch, wer weit weg von der Lampe steht", () => {
  const edge = values.figures.find(({ name }) => name === EDGE)!, from = new Vector3(...edge.position), chest = 1.1;
  /** Stärke in Brusthöhe, wie three sie rechnet */
  const at = (x: number, z: number): number => { const far = from.distanceTo(new Vector3(x, chest, z)); return (edge.intensity * Math.max(0, 1 - (far / edge.range!) ** 4) ** 2) / far ** edge.decay!; };
  const places = ["box-verstecken", "prolog-ende"].flatMap((scene) => world.scenes[scene]!.plays!).filter((p): p is PlayOf<"figure"> => p.do === "figure").map((p) => p.points.at(-1)!).filter(([, z]) => z > 0);
  assert.ok(places.length > 3);
  for (const [x, z] of places) assert.ok(from.z < z - 0.2, `Bei ${x}/${z} stünde die Lampe nicht hinter der Figur`);
  const door = at(0.95, 0.75), near = at(3.86, 1.1);
  assert.ok(near / door < 2.5, `an der Tür ${door.toFixed(1)}, am Nachttisch ${near.toFixed(1)}: Wer an der Tür steht, verschwindet im Dunkel`);
});
