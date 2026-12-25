// Türloch in der zweiten Haut des Prüfungssaals, an den gebauten Netzen: offen für den Blick in den Korridor, dicht für die Sonne.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Ray, Vector3, type Triangle } from "three";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "../../src/world/loadGame.ts";
import { put, readBuilt, trianglesOf } from "../../src/world/testMeshes.ts";
import { createRoomFrame, METERS_PER_UNIT } from "../../src/world/roomFrame.ts";
import { DOOR, ROOM } from "./measures.ts";

type V3 = readonly [number, number, number];
const ID = "pruefungssaal", world = loadGame(GAMES.hauptspiel!).worlds.get(ID)!, frame = createRoomFrame(world.frame);
/** Raumlokale Meter → Welt */
const at = ([x, y, z]: V3): Vector3 => frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
/** Alles rund um die Tür, vom Saal bis hinter die zweite Haut */
const NEAR = new Box3().setFromPoints([at([ROOM.w - 0.5, -0.4, DOOR.z - 2]), at([ROOM.w + 1.2, 4.5, DOOR.z + 2])]);
const built = async (id: string): Promise<Triangle[]> => trianglesOf(put(await readBuilt(id), world, id), id, NEAR).map((s) => s.triangle);
const shell = await built("pruefungssaal-huelle"), closed = [...shell, ...await built("tuer-pruefungssaal")];

/** Trifft die Strecke eine der Flächen, gleich von welcher Seite? */
function blocked(solid: readonly Triangle[], from: Vector3, to: Vector3): boolean {
  const way = to.clone().sub(from), ray = new Ray(from, way.clone().normalize()), hit = new Vector3();
  return solid.some(({ a, b, c }) => ray.intersectTriangle(a, b, c, false, hit) !== null && hit.distanceTo(from) < way.length());
}
/** Punkte der Türöffnung, `grow` Meter über ihren Rand hinaus */
const points = (x: number, grow: number, step: number): V3[] => {
  const out: V3[] = [];
  for (let z = DOOR.z - DOOR.half - grow; z <= DOOR.z + DOOR.half + grow + 1e-6; z += step) for (let y = 0.05; y <= DOOR.height + grow; y += step) out.push([x, y, z]);
  return out;
};

test("FA-E-31: Hinter der offenen Tür des Prüfungssaals steht keine Wand der Hülle", () => {
  assert.ok(shell.length > 1000, `nur ${shell.length} Dreiecke an der Tür`);
  for (const [x, y, z] of points(ROOM.w + 0.3, -0.1, 0.2)) assert.ok(!blocked(shell, at([x, y, z]), at([x + 0.9, y, z])), `zu bei Höhe ${y.toFixed(2)}, z ${z.toFixed(2)}`);
});

test("FA-E-31: Durch das Türloch fällt bei geschlossener Tür in keinem Stand Sonne in den Saal", () => {
  const suns = Object.entries(world.lights).filter(([name]) => /^sonne(-\d)?$/.test(name)).map(([name, l]) => ({ name, ...(l as unknown as { position: V3; target: V3 }) }));
  assert.equal(suns.length, 4);
  for (const { name, position, target } of suns) {
    const way = at(target).sub(at(position)).normalize(), into = target[0] - position[0];
    if (into >= 0) continue; // Die Sonne steht links, sie scheint von innen gegen die Tür.
    // Von hinter der Haut bis in den Saal, mit reichlich Rand um das Loch
    for (const p of points(ROOM.w + 0.6, 0.3, 0.07)) assert.ok(blocked(closed, at(p), at(p).addScaledVector(way, (1.1 / Math.abs(into)) * Math.hypot(...target.map((v, i) => v - position[i]!)))), `${name} scheint durch bei Höhe ${p[1].toFixed(2)}, z ${p[2].toFixed(2)}`);
  }
});
