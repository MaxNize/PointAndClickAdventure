import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3, type Mesh, type Object3D } from "three";
import { GAMES } from "../../../tools/lib/games.mjs";
import { fullName } from "../../world/assets.ts";
import type { WorldContext } from "../../world/context.ts";
import { loadGame } from "../../world/loadGame.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import type { StageRoom } from "../../world/stage.ts";
import { put, readBuilt } from "../../world/testMeshes.ts";
import { createBeyond, insideOf, VIEWS } from "./beyond.ts";

const { worlds } = loadGame(GAMES.hauptspiel!), chamber = worlds.get("zimmer")!, plan = { frame: createRoomFrame(chamber.frame), world: chamber };

/** Dreiecke, die das Netz gerade zeichnet, und wie viele davon im Zimmer liegen */
function drawn(view: Object3D): { all: number; inside: number } {
  const within = insideOf(plan), sum = { all: 0, inside: 0 };
  view.traverse((o) => {
    if (!(o as Mesh).isMesh) return;
    const { geometry: { index, drawRange, attributes: { position } } } = o as Mesh;
    const at = (i: number) => new Vector3().fromBufferAttribute(position!, index!.getX(i)).applyMatrix4(o.matrixWorld);
    for (let i = 0; i < Math.min(index!.count, drawRange.count); i += 3) { sum.all++; if (within([at(i), at(i + 1), at(i + 2)])) sum.inside++; }
  });
  return sum;
}

test("FA-E-31: In der Türfahrt ragt nichts von der gemalten Aussicht des Korridors ins Zimmer, vom Korridor aus bleibt sie ganz", async () => {
  const root = put(await readBuilt("aussicht-korridor"), worlds.get("korridor")!, "aussicht-korridor"), views = new Map<string, Object3D>();
  root.traverse((o) => { views.set(fullName(o), o); });
  const group = { visible: false }, stage = { plan: () => plan, rooms: new Map([["zimmer", { group }]]) } as unknown as WorldContext["stage"];
  const before = VIEWS.map((name) => drawn(views.get(name)!));
  const part = createBeyond({ stage }).room!({ id: "korridor", node: (name: string) => views.get(name) } as unknown as StageRoom)!;
  for (const [i, name] of VIEWS.entries()) {
    const { all, inside } = before[i]!, now = (visible: boolean) => { group.visible = visible; part.update!({ dt: 0, time: 0 }); return drawn(views.get(name)!); };
    assert.ok(inside > 0 && inside < 10, `${name}: ${inside} Dreiecke im Zimmer. Ragt nichts mehr hinein, kann beyond.ts weg`);
    assert.deepEqual(now(true), { all: all - inside, inside: 0 }, name);
    assert.deepEqual(now(false), { all, inside }, name);
  }
});
