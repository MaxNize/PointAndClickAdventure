import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BufferAttribute, BufferGeometry, Group, MeshBasicMaterial, Skeleton, SkinnedMesh, Vector3 } from "three/webgpu";
import { createBlink } from "./blink.ts";

const RADIUS = 0.0065, COUNT = 24;
/** Auge mit einer runden Scheibe 17 mm über dem Gelenk, wie bei Vita */
function face() {
  const root = new Group(), eye = new Bone(), at = Array.from({ length: COUNT }, (_, i) => (i / COUNT) * 2 * Math.PI), geometry = new BufferGeometry(), fill = (values: number[], size: number) => new BufferAttribute(new Float32Array(values), size);
  eye.name = "eye_r"; eye.position.set(0.045, 1.38, 0.084); root.add(eye); root.updateMatrixWorld(true);
  geometry.setAttribute("position", fill(at.flatMap((a) => [0.046 + RADIUS * Math.cos(a), 1.401 + RADIUS * Math.sin(a), 0.075]), 3)).setAttribute("normal", fill(at.flatMap(() => [0, 0, 1]), 3));
  geometry.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(COUNT * 4), 4)).setAttribute("skinWeight", fill(at.flatMap(() => [1, 0, 0, 0]), 4));
  const mesh = new SkinnedMesh(geometry, new MeshBasicMaterial()); root.add(mesh); mesh.bind(new Skeleton([eye]));
  const step = createBlink(root, [mesh], true);
  return { eye, /** Die Bewegung stellt das Auge nur, wenn sich sein Wert ändert, wie der Mixer von three. Gibt den Rand der Scheibe zurück. */ frame: (open?: number, dark = true) => { if (open !== undefined) eye.scale.setScalar(open); step(dark); root.updateMatrixWorld(true); return at.map((_, i) => mesh.getVertexPosition(i, new Vector3())); } };
}
const farthest = (a: Vector3[], b: Vector3[]) => Math.max(...a.map((p, i) => p.distanceTo(b[i]!))), least = (a: Vector3[], b: Vector3[]) => Math.min(...a.map((p, i) => p.distanceTo(b[i]!)));
const spread = (rim: Vector3[]) => { const c = rim.reduce((s, p) => s.add(p), new Vector3()).divideScalar(rim.length); return { c, off: Math.max(...rim.map((p) => Math.abs(p.distanceTo(c) - RADIUS))) }; };

test("FA-E-35: Bevor sich das Lid senkt, bewegt sich ein Bild lang der ganze Rand der Augenscheibe, ohne dass sie sich verformt oder verschiebt", () => {
  const { frame } = face(), before = frame(1), held = frame(0.7);
  assert.ok(least(before, held) > 0.35 * RADIUS, "der Rand steht still, sein Nachbild bliebe stehen");
  assert.ok(spread(held).off < 1e-5 && spread(held).c.distanceTo(spread(before).c) < 1e-5);
});

test("FA-E-35: Danach folgt das Auge der Bewegung genau, auch wenn sie den Wert nicht noch einmal setzt", () => {
  const { eye, frame } = face(), turned = eye.quaternion.clone(), place = eye.position.clone();
  frame(1); frame(0.7); frame();
  assert.deepEqual([eye.scale.y, eye.quaternion.equals(turned), eye.position.equals(place)], [0.7, true, true]);
  frame(0); assert.equal(eye.scale.y, 0);
});

test("FA-E-35: Geht das Auge im nächsten Bild wieder auf, bleibt es offen", () => {
  const { eye, frame } = face(), before = frame(1);
  frame(0.9); const after = frame(1);
  assert.equal(eye.scale.y, 1);
  assert.ok(farthest(before, after) < 1e-9);
});

test("FA-E-35: Farbig folgt das Auge sofort, dort sähe man die Iris mitdrehen", () => {
  const { eye, frame } = face(), turned = eye.quaternion.clone();
  frame(1, false); frame(0.7, false);
  assert.ok(eye.scale.y === 0.7 && eye.quaternion.equals(turned));
});
