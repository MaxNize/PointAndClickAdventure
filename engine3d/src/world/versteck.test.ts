// Das Versteck (`druckerei`): Niemand läuft durch die Presse, und nichts, was an der Wand hängt, steckt im Gewölbe. Ohne Browser.
import assert from "node:assert/strict";
import test from "node:test";
import { findPath } from "@engine/core/pathfinding/findPath.ts";
import { isInWalkable } from "@engine/core/geometry/polygon.ts";
import { Box3, Ray, Vector3 } from "three";
import { GAMES } from "../../tools/lib/games.mjs";
import { LIME, roofAt } from "../../assets-src/druckerei-huelle/index.ts";
import { loadGame } from "./loadGame.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import { readBuilt, trianglesOf } from "./testMeshes.ts";

const game = loadGame(GAMES.kapitel3), room = game.worlds.get("druckerei")!, { walkable, hotspots, characters, spawns } = game.content.rooms.get("druckerei")!.def;
/** Größte Beule im Gewölbe, siehe `barrel` in der Hülle */
const BUMP = 0.018;

/** Dreiecke eines gebauten Assets in den Maßen des Raums (m) */
async function built(id: string): Promise<{ corners: Vector3[]; box: Box3 }> {
  const { at, elevation = 0 } = room.assets.find((a) => a.id === id)!, root = await readBuilt(id);
  root.position.set(at![0] * U, elevation, at![1] * U);
  root.updateMatrixWorld(true);
  const corners = trianglesOf(root, id).flatMap(({ triangle: { a, b, c } }) => [a, b, c].map((v) => v.clone()));
  return { corners, box: new Box3().setFromPoints(corners) };
}

test("FA-E-31: Im Versteck führt kein Weg zwischen zwei Laufzielen durch die Presse oder die zwei Leute", async () => {
  const goals = [...Object.values(hotspots!), ...characters!].map((h) => h.walkTo!).concat(Object.values(spawns)).map(({ x, y }) => [x, y] as [number, number]);
  assert.deepEqual(goals.filter((p) => !isInWalkable(walkable, p)), []);
  const solid = await Promise.all(["druckerei-presse", "druckerei-leute"].map(async (id) => (await built(id)).box)), hit: string[] = [];
  let count = 0;
  const inside = ([x, y]: [number, number]) => solid.some(({ min, max }) => x * U > min.x && x * U < max.x && y * U > min.z && y * U < max.z);
  for (const from of goals) for (const to of goals) {
    const found = findPath(walkable, from, to);
    assert.ok(found.ok, `${from} → ${to}`);
    for (const [i, b] of found.path.entries()) {
      const a = found.path[i - 1] ?? from, steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 10);
      for (let k = 1; k <= steps; k++, count++) if (inside([a[0] + ((b[0] - a[0]) * k) / steps, a[1] + ((b[1] - a[1]) * k) / steps])) hit.push(`${from} → ${to}`);
    }
  }
  assert.ok(count > 500, `nur ${count} Punkte`);
  assert.deepEqual([...new Set(hit)], []);
});
test("FA-E-32: Zettel, Leine, Tür und Laterne enden unter dem Gewölbe, die Zettel hängen auf dem Kalk", async () => {
  for (const id of ["druckerei-wandzettel", "druckerei-leine", "druckerei-tuer", "druckerei-laterne", "druckerei-presse"]) {
    const { corners } = await built(id), high = corners.filter((v) => v.y > roofAt(Math.max(0, v.z)) - BUMP);
    assert.ok(corners.length > 100, id);
    assert.equal(high.length, 0, `${id} steckt im Gewölbe`);
  }
  const { box } = await built("druckerei-wandzettel");
  assert.ok(box.min.x > LIME[0] && box.max.x < LIME[1], `Zettel von ${box.min.x.toFixed(2)} bis ${box.max.x.toFixed(2)}`);
});
test("FA-E-34: Die zwei Leute stehen im Schatten der Presse, die Wand hinter ihnen bekommt noch Licht der Laterne", async () => {
  const lamp = new Vector3(...room.lights!.laterne!.position!), { corners } = await built("druckerei-presse"), { box } = await built("druckerei-leute");
  /** Anteil der Punkte, zu denen die Presse das Licht verstellt */
  const shaded = (points: Vector3[]) => points.filter((p) => { const ray = new Ray(lamp, p.clone().sub(lamp).normalize()), reach = p.distanceTo(lamp), hit = new Vector3(); for (let i = 0; i < corners.length; i += 3) if (ray.intersectTriangle(corners[i]!, corners[i + 1]!, corners[i + 2]!, false, hit) && hit.distanceTo(lamp) < reach) return true; return false; }).length / points.length;
  const grid = (x: [number, number], y: [number, number], z: number) => Array.from({ length: 80 }, (_, i) => new Vector3(x[0] + ((x[1] - x[0]) * (i % 10)) / 9, y[0] + ((y[1] - y[0]) * Math.floor(i / 10)) / 7, z));
  const people = shaded(grid([box.min.x + 0.1, box.max.x - 0.1], [0.3, 1.6], (box.min.z + box.max.z) / 2)), wall = shaded(grid([0.9, 2.6], [1.7, 2.4], 0.05));
  assert.ok(people > 0.65, `Leute nur zu ${(100 * people).toFixed(0)} % im Schatten`);
  assert.ok(wall < 0.4, `Wand zu ${(100 * wall).toFixed(0)} % im Schatten`);
});
