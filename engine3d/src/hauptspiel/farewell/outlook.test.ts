// Hinter der Zimmertür liegt das Zimmer dort, wo die gemalte Aussicht des Korridors (`aussicht-korridor`) ihre rechten Dächer hat. Ragt
// eines durch die Wand, steht es in der Türfahrt als dunkle Fläche mit hellem Strich im Bild. Dann endet es in `roofs()` zu weit rechts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Triangle, Vector3, type Mesh } from "three";
import { GAMES } from "../../../tools/lib/games.mjs";
import { fullName } from "../../world/assets.ts";
import { loadGame } from "../../world/loadGame.ts";
import { createRoomFrame, METERS_PER_UNIT } from "../../world/roomFrame.ts";
import { put, readBuilt } from "../../world/testMeshes.ts";

/** Bis zur Vorderwand des Zimmers samt Putz (m). Der Grundriss endet früher, dort beginnt nur der Platz der Kamera. */
const DEPTH = 6.4;
const { worlds } = loadGame(GAMES.hauptspiel!), { frame } = worlds.get("zimmer")!, plan = createRoomFrame(frame), xs = frame.outline!.map(([x]) => x * METERS_PER_UNIT);
const room = new Box3(new Vector3(Math.min(...xs), 0, 0), new Vector3(Math.max(...xs), frame.height, DEPTH)), inRoom = (v: Vector3) => { const [x, y] = plan.toPlan(v); return new Vector3(x * METERS_PER_UNIT, v.y - frame.position[1], y * METERS_PER_UNIT); };

test("FA-E-31: Nichts von der gemalten Aussicht des Korridors ragt ins Zimmer", async () => {
  const root = put(await readBuilt("aussicht-korridor"), worlds.get("korridor")!, "aussicht-korridor"), seen: string[] = [], inside: string[] = [];
  root.traverse((o) => {
    if (!(o as Mesh).isMesh) return;
    const { geometry: { index, attributes: { position } } } = o as Mesh, at = (i: number) => inRoom(new Vector3().fromBufferAttribute(position!, index!.getX(i)).applyMatrix4(o.matrixWorld));
    seen.push(fullName(o));
    for (let i = 0; i < index!.count; i += 3) if (room.intersectsTriangle(new Triangle(at(i), at(i + 1), at(i + 2)))) inside.push(`${fullName(o)} ${i / 3}`);
  });
  assert.ok(seen.length >= 2, "Aussicht nicht gefunden");
  assert.deepEqual(inside, []);
});
