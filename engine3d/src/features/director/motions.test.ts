// Uhrwerkvogel und Lupe in der Rotunde, ohne Browser: Die Bahn ist frei und glatt, die Lupe hebt sich nur vor Besuch.
import assert from "node:assert/strict";
import test from "node:test";
import { Object3D, Vector3 } from "three";
import type { WorldContext } from "../../world/context.ts";
import { insideBox, PLAN, planBox } from "../../world/planWorld.ts";
import { createRoomFrame } from "../../world/roomFrame.ts";
import { standardView } from "../../world/standardView.ts";
import { content, newRuntime, worlds } from "../../world/testWorld.ts";
import { birdAt, createBird, FLIGHT, HEAD_START } from "./bird.ts";
import { FINALE } from "./finale.ts";
import { inWall } from "./follow.ts";
import { createLens, VISITOR } from "./lens.ts";

const world = worlds.get("foyer")!, frame = createRoomFrame(world.frame), node = new Object3D(), parent = new Object3D().add(node), runtime = newRuntime("foyer"), { state } = runtime;
parent.position.set(6, 4, 5);
const ctx = { host: { runtime }, stage: { active: { id: "foyer", def: content.rooms.get("foyer")!.def, world, frame, node: () => node } } } as unknown as Pick<WorldContext, "host" | "stage">;

test("FA-E-37: Vogelflug: durch das offene Tor, nie an Wand, Säule, Leuchter oder Kamera, ohne Ruck", () => {
  let last: Vector3 | undefined, speed: Vector3 | undefined, gate = false;
  const cameras = Object.values(FINALE).map((v) => new Vector3(...v.position));
  for (let t = 0; t < 30; t += 1 / 60) {
    const [x, y, z] = birdAt(t), p = new Vector3(x, y, z), where = `${t.toFixed(2)} s: ${[x, y, z].map((v) => v.toFixed(2)).join(" / ")}`;
    if (z < 0.3) { assert.ok(Math.abs(x - 6) < 0.8 && y > 1.6 && y < 2.6, `am Tor vorbei: ${where}`); gate = true; } else {
      assert.ok(z < 1 || !inWall(frame, standardView(world), frame.toWorld([x * 200, z * 200], y)), `in der Wand: ${where}`);
      for (const [what, box] of Object.entries(PLAN.foyer!.objekte)) assert.ok(!insideBox(planBox(box), [x * 200, z * 200, y * 100], 30), `in „${what}“: ${where}`);
    }
    for (const c of cameras) assert.ok(c.distanceTo(p) > 0.5, `in der Kamera: ${where}`);
    if (last) {
      const now = p.clone().sub(last).multiplyScalar(60);
      assert.ok(now.length() > 1.5 && now.length() < 6, `${now.length().toFixed(1)} m/s: ${where}`);
      if (speed) assert.ok(now.distanceTo(speed) * 60 < 16, `Ruck: ${where}`);
      speed = now;
    }
    last = p;
  }
  assert.ok(gate);
});

test("FA-E-37: Vogelflug: erst mit dem Funkenpulver, Nase in Flugrichtung, in der Kurve geneigt", () => {
  const bird = createBird(ctx);
  bird.update(1);
  assert.equal(node.position.length(), 0);
  state.flags.add("foyer.feuerwerk-gross");
  bird.update(0.5);
  const at = node.getWorldPosition(new Vector3()), start = birdAt(HEAD_START);
  assert.ok(at.distanceTo(frame.toWorld([start[0] * 200, start[2] * 200], start[1])) < 1e-6, "die Bahn beginnt mit dem Flag");
  for (let t = 0; t < 8; t += 1 / 30) bird.update(1 / 30);
  const before = node.getWorldPosition(new Vector3());
  bird.update(1 / 30);
  const way = node.getWorldPosition(new Vector3()).sub(before).normalize(), nose = new Vector3(1, 0, 0).transformDirection(node.matrixWorld), up = new Vector3(0, 1, 0).transformDirection(node.matrixWorld);
  assert.ok(nose.dot(way) > 0.99, `${nose.dot(way)}`);
  assert.ok(up.y > 0.85 && up.y < 0.97, "in der Kurve liegt er schräg, aber nicht auf der Seite");
  const inward = frame.toWorld([FLIGHT.ring.x * 200, FLIGHT.ring.z * 200]).sub(before).setY(0).normalize();
  assert.ok(up.dot(inward) > 0.2, "er neigt sich nach innen");
});

test("FA-E-37: Lupe: hebt sich, wenn Lio vor dem Brunnen steht, und sinkt genau zurück", () => {
  const lens = createLens(ctx), run = (sec: number) => { for (let t = 0; t < sec; t += 1 / 30) lens.update(1 / 30); }, rest = node.quaternion.clone();
  [state.player.x, state.player.y] = [VISITOR.x, VISITOR.y];
  run(3);
  assert.ok(node.quaternion.angleTo(rest) > 0.2);
  [state.player.x, state.player.y] = [1420, 660];
  run(4);
  assert.ok(node.quaternion.angleTo(rest) < 1e-6);
});
