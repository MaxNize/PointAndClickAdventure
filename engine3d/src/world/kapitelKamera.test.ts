// Die Graukästen von Kapitel 2 und 3: Wer am Ziel steht, sieht es auch. Sonst lässt sich ein Ausgang nicht anklicken, und das Kapitel endet dort.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three/webgpu";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import type { Room3D } from "./schema.ts";
import { followed, viewAt } from "./standardView.ts";

const WIDTH = 1920, HEIGHT = 1080, SIDES = [-0.5, 0, 0.5];
/** So breit muss ein Ziel im Bild sein, wie in e2e/targets.mjs */
const MIN_SIZE = 24;

/** Anteil der Ecken eines Kastens im Bild und seine Breite dort, von diesem Platz aus */
function seenFrom(world: Room3D, player: [number, number], center: Vector3, box: readonly number[]): { share: number; width: number } {
  const view = viewAt(world, player), { position, target } = followed(view, player), camera = new PerspectiveCamera(view.fov, WIDTH / HEIGHT);
  camera.position.set(...position);
  camera.lookAt(new Vector3(...target));
  camera.updateMatrixWorld();
  const points = SIDES.flatMap((x) => SIDES.flatMap((y) => SIDES.map((z) => new Vector3(x * box[0]!, y * box[1]!, z * box[2]!).add(center).project(camera))));
  const inside = points.filter((p) => Math.abs(p.x) < 1 && Math.abs(p.y) < 1 && p.z < 1), xs = inside.map((p) => (p.x * WIDTH) / 2);
  return { share: inside.length / points.length, width: xs.length ? Math.max(...xs) - Math.min(...xs) : 0 };
}

/** Das Geländer der Treppe im Korridor besteht aus lauter schmalen Stäben, klickbar ist es als Ganzes. */
const isRail = (room: string, hotspot: string) => room === "korridor" && hotspot === "hotspot-treppe";

/** `extras`: Räume darunter, in die das Kapitel eigene Klickziele stellt */
for (const { id, extras, least } of [{ id: "kapitel2", extras: [], least: 25 }, { id: "kapitel3", extras: ["halle", "kellerfluegel", "korridor"], least: 72 }] as const) test(`FA-E-52: In jedem neuen Raum von ${GAMES[id].title} liegt ein Klickziel im Bild, wenn Vita davor steht`, () => {
  const { worlds, content, own } = loadGame(GAMES[id]);
  const hidden: string[] = [];
  let count = 0;
  for (const room of [...own, ...extras]) for (const { at = [0, 0], grey = [] } of worlds.get(room)!.assets) for (const { box, at: [x, y, z], hotspot } of grey) {
    if (!hotspot || isRail(room, hotspot)) continue;
    const { walkTo } = content.rooms.get(room)!.def.hotspots![hotspot]!, { share, width } = seenFrom(worlds.get(room)!, [walkTo.x, walkTo.y], new Vector3(at[0] * U + x, y, at[1] * U + z), box);
    count++;
    if (share < 0.6 || width < MIN_SIZE) hidden.push(`${room}: ${hotspot} ${Math.round(share * 100)} %, ${Math.round(width)} Punkte`);
  }
  assert.ok(count >= least, `nur ${count} Ziele`);
  assert.deepEqual(hidden, []);
});
