import assert from "node:assert/strict";
import { test } from "node:test";
import { Bone, BufferAttribute, BufferGeometry, Group, MeshBasicMaterial, Quaternion, Skeleton, SkinnedMesh, Vector3 } from "three/webgpu";
import { createBlink, createShine } from "./blink.ts";

const RADIUS = 0.0065, COUNT = 24;
/** Auge mit einer runden Scheibe 17 mm über dem Gelenk, wie bei Vita */
function face() {
  const root = new Group(), eye = new Bone(), at = Array.from({ length: COUNT }, (_, i) => (i / COUNT) * 2 * Math.PI), geometry = new BufferGeometry(), fill = (values: number[], size: number) => new BufferAttribute(new Float32Array(values), size);
  eye.name = "eye_r"; eye.position.set(0.045, 1.38, 0.084); root.add(eye); root.updateMatrixWorld(true);
  geometry.setAttribute("position", fill(at.flatMap((a) => [0.046 + RADIUS * Math.cos(a), 1.401 + RADIUS * Math.sin(a), 0.075]), 3)).setAttribute("normal", fill(at.flatMap(() => [0, 0, 1]), 3));
  geometry.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(COUNT * 4), 4)).setAttribute("skinWeight", fill(at.flatMap(() => [1, 0, 0, 0]), 4));
  const mesh = new SkinnedMesh(geometry, new MeshBasicMaterial()); root.add(mesh); mesh.bind(new Skeleton([eye]));
  const step = createBlink(root, [mesh], true);
  return { eye, /** Die Bewegung stellt das Auge nur, wenn sich sein Wert ändert, wie der Mixer von three. Gibt den Rand der Scheibe zurück. */ frame: (open?: number, dark = true) => { if (open !== undefined) eye.scale.setScalar(open); step(dark, true); root.updateMatrixWorld(true); return at.map((_, i) => mesh.getVertexPosition(i, new Vector3())); } };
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

const WIDE = 2.3, UP = 0.02;
/** Auge, das lächeln kann: Die Punkte der Scheibe hängen an beiden Gelenken, das neue ist zur Seite gedreht wie das Gesicht dort. */
function smiling() {
  const root = new Group(), [eye, smile] = ["eye_r", "smile_r"].map((name) => { const b = new Bone(); b.name = name; b.position.set(0.045, 1.38, 0.084); root.add(b); return b; }) as [Bone, Bone];
  smile.quaternion.setFromAxisAngle(new Vector3(0, 1, 0), 0.4); root.updateMatrixWorld(true);
  const at = Array.from({ length: COUNT }, (_, i) => (i / COUNT) * 2 * Math.PI), geometry = new BufferGeometry(), fill = (values: number[], size: number) => new BufferAttribute(new Float32Array(values), size), home = smile.position.clone(), turned = new Quaternion().copy(smile.quaternion);
  geometry.setAttribute("position", fill(at.flatMap((a) => [0.046 + RADIUS * Math.cos(a), 1.401 + RADIUS * Math.sin(a), 0.075]), 3)).setAttribute("normal", fill(at.flatMap(() => [0, 0, 1]), 3));
  geometry.setAttribute("skinIndex", new BufferAttribute(new Uint8Array(at.flatMap(() => [0, 1, 0, 0])), 4)).setAttribute("skinWeight", fill(at.flatMap((a) => { const w = 0.7 - 0.2 * Math.cos(a) ** 2; return [1 - w, w, 0, 0]; }), 4));
  const mesh = new SkinnedMesh(geometry, new MeshBasicMaterial()); root.add(mesh); mesh.bind(new Skeleton([eye, smile]));
  const step = createBlink(root, [mesh], true), shine = createShine(root)!;
  const rim = () => { root.updateMatrixWorld(true); return at.map((_, i) => mesh.getVertexPosition(i, new Vector3())); };
  /** Wie die Bewegung es stellt: `lid` am Auge, `m` Anteil des Lächelns am neuen Gelenk */
  const frame = (lid: number, m: number, { dark = true, smiles = true } = {}) => {
    eye.scale.set(1, lid, 1); smile.scale.set(1 + m * (WIDE - 1), (m > 0 ? 1 : lid) - m, 1 - m); smile.position.copy(home).setY(home.y + UP * m); smile.quaternion.copy(turned); eye.position.copy(home); eye.quaternion.identity();
    step(dark, smiles); return rim();
  };
  return { eye, smile, frame, shine };
}
const tall = (p: Vector3[]) => Math.max(...p.map((v) => v.y)) - Math.min(...p.map((v) => v.y));

test("FA-E-35: Auch die Scheibe, die lächeln kann, dreht sich vor dem Lidschlag ein Bild lang starr um ihre Mitte", () => {
  const { frame } = smiling(), before = frame(1, 0), held = frame(0.7, 0), after = frame(0.7, 0);
  assert.ok(least(before, held) > 0.35 * RADIUS, "der Rand steht still, sein Nachbild bliebe stehen");
  assert.ok(spread(held).off < 1e-5 && spread(held).c.distanceTo(spread(before).c) < 1e-5);
  assert.ok(Math.abs(tall(after) - 0.7 * tall(before)) < 1e-5, "danach ein gewöhnlicher Lidschlag");
});

test("FA-E-35: Im Lächeln folgt das Auge dem neuen Gelenk, ohne Sprung, auch wenn das Lid der Bewegung schon zu ist", () => {
  const { frame } = smiling();
  frame(1, 0); frame(1, 0.02);
  let last = frame(1, 0.02);
  for (let m = 0.04; m <= 1; m += 0.02) { const next = frame(m < 0.5 ? 1 : 0, m); assert.ok(farthest(last, next) < 0.0006, `Sprung bei ${m.toFixed(2)}: ${farthest(last, next)}`); last = next; }
  assert.ok(tall(last) > 0.002, "vom Auge bleibt ein Bogen, kein Strich");
});

test("FA-E-35: Fremde lächeln nicht mit den Augen, farbig bleibt das Auge, wie die Bewegung es stellt", () => {
  const { eye, smile, frame } = smiling();
  frame(1, 0); frame(0, 1, { smiles: false });
  assert.ok(tall(frame(0, 1, { smiles: false })) < 1e-6 && smile.position.distanceTo(eye.position) < 1e-5, "zu ist zu");
  frame(0, 1, { dark: false });
  assert.equal(eye.scale.y, 0);
});

test("FA-E-35: Wird eine Fremde nach dem Winken bekannt, ist ihr Auge gleich ganz offen und wartet nicht auf den nächsten Lidschlag", () => {
  const { smile, frame, shine } = smiling(), before = frame(1, 0), home = smile.position.clone();
  // Das Lid ist schon offen, das Lächeln klingt noch aus. Die nächsten Werte der Bewegung gleichen dann dem, was bei Fremden zu sehen ist
  frame(1, 0.1, { smiles: false }); frame(1, 0, { smiles: false });
  assert.ok(farthest(before, frame(1, 0)) < 1e-6 && smile.scale.y === 1 && smile.position.equals(home), `Lid bei ${smile.scale.y}`);
  assert.equal(shine(), 1);
});

test("FA-E-35: Ein lächelndes Auge gibt rund 30 % Licht, ein Lidschlag keins", () => {
  const { frame, shine } = smiling();
  frame(1, 0); assert.equal(shine(), 1);
  frame(0, 1); frame(0, 1); assert.ok(Math.abs(shine() - 0.3) < 1e-9);
  frame(1, 0); frame(0, 0); frame(0, 0); assert.equal(shine(), 0);
});
