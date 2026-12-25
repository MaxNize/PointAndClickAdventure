// Verzug der Spiegelung je Figur: im Stillstand deckungsgleich, Füße und Hände immer, der Kopf genau um den Verzug später.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import test from "node:test";
import { Matrix4, Object3D, Quaternion, Vector3, type Skeleton, type SkinnedMesh } from "three";
import { createLagPose, elbowFor } from "./lagPose.ts";
import { figure, spec } from "./testFigure.ts";

const DELAY = 0.15, RAD = Math.PI / 180;

function setup() {
  const { root, rig } = figure(), lag = createLagPose(root, DELAY);
  let skeleton!: Skeleton;
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) ({ skeleton } = o as SkinnedMesh); });
  skeleton.computeBoneTexture();
  const bone = (name: string) => rig.bones.get(name)!, index = (name: string) => skeleton.bones.findIndex((b) => b.name === name);
  const main = (name: string) => bone(name).matrixWorld.clone();
  /** Weltmatrix im Spiegelbild, aus dem zurückgerechnet, was die Grafikkarte bekommt */
  const seen = (name: string) => {
    lag.show();
    const m = new Matrix4().fromArray(skeleton.boneTexture!.image.data as unknown as number[], index(name) * 16).multiply(skeleton.boneInverses[index(name)]!.clone().invert());
    lag.hide();
    return m;
  };
  const note = (dt: number) => { root.updateMatrixWorld(true); lag.note(dt); };
  return { root, rig, lag, skeleton, bone, main, seen, note, step(dt: number) { rig.update(dt); note(dt); } };
}
const apart = (a: Matrix4, b: Matrix4) => Math.max(...a.elements.map((v, i) => Math.abs(v - b.elements[i]!)));
const turnOf = (m: Matrix4) => new Quaternion().setFromRotationMatrix(m);
const FIXED = ["hips", "thigh_l", "shin_r", "foot_l", "foot_r", "hand_l", "hand_r"];

for (const fps of [30, 60, 144]) test(`FA-E-35: Hebt die Figur den Kopf, hebt ihn das Spiegelbild ${DELAY * 1000} ms später genauso, mit ${fps} Bildern je Sekunde`, () => {
  const s = setup(), head = s.bone("head"), rest = head.quaternion.clone(), pitch = (t: number) => 30 * RAD * (1 - Math.min(1, Math.max(0, (t - 0.5) / 0.3)));
  const at = (t: number) => rest.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), pitch(t)));
  let most = 0, t = 0;
  while (t < 1.2) {
    t += 1 / fps;
    head.quaternion.copy(at(t)); s.note(1 / fps);
    const expected = turnOf(head.parent!.matrixWorld).multiply(at(t - DELAY)), seen = turnOf(s.seen("head"));
    assert.ok(seen.angleTo(expected) < 2.5 * RAD * (30 / fps), `bei ${t.toFixed(2)} s ${(seen.angleTo(expected) / RAD).toFixed(2)}° daneben`);
    most = Math.max(most, seen.angleTo(turnOf(s.main("head"))) / RAD);
  }
  assert.ok(most > 13 && most < 16, `größter Abstand ${most.toFixed(1)}°`);
  assert.ok(apart(s.seen("head"), s.main("head")) < 1e-5, "danach wieder deckungsgleich");
});

test("FA-E-35: Beim Gehen und Greifen stehen Becken, Beine und Hände im Spiegelbild genau wie im Raum, nur der Rumpf und der Kopf hängen nach", () => {
  const s = setup();
  let head = 0;
  s.rig.setSpeed(1.6); s.rig.play("walk");
  for (let i = 0; i < 120; i++) {
    if (i === 60) s.rig.reach(new Vector3(0.3, 1.2, 0.4));
    s.root.position.z += 1.6 / 60; s.root.rotation.y += 0.01;
    s.rig.lookAt(new Vector3(Math.sin(i / 8) * 3, 1, s.root.position.z + 1));
    s.step(1 / 60);
    for (const name of FIXED) assert.ok(apart(s.seen(name), s.main(name)) < 1e-5, `${name} in Bild ${i}`);
    head = Math.max(head, turnOf(s.seen("head")).angleTo(turnOf(s.main("head"))) / RAD);
  }
  assert.ok(head > 3, `Kopf ${head.toFixed(1)}°`);
});

test("FA-E-35: Hält die Figur still, deckt sich ihr Spiegelbild nach dem Verzug mit ihr, nach einem Sprung sofort", () => {
  const s = setup(), all = () => Math.max(...s.skeleton.bones.map((b) => apart(s.seen(b.name), b.matrixWorld)));
  s.bone("chest").rotation.y = 0.4; s.note(0.05);
  assert.ok(all() < 1e-5, "ohne Vergangenheit gibt es nichts nachzuholen");
  s.bone("chest").rotation.y = -0.4; s.note(0.02);
  assert.ok(all() > 0.05);
  for (let i = 0; i < 4; i++) s.note(0.05);
  assert.ok(all() < 1e-5);
  s.bone("chest").rotation.y = 0.4; s.lag.reset(); s.note(0.02);
  assert.ok(all() < 1e-5);
});

test("FA-E-35: Der Arm behält seine Längen und beugt sich in dieselbe Richtung, wenn nur die Schulter wandert", () => {
  const [a, b, c] = [new Vector3(0, 1.3, 0), new Vector3(0.1, 1.1, -0.1), new Vector3(0, 1, 0.1)], then = new Vector3(0.03, 1.31, 0.02), e = elbowFor(a, b, c, then, new Vector3());
  assert.ok(Math.abs(e.distanceTo(then) - a.distanceTo(b)) < 1e-9 && Math.abs(e.distanceTo(c) - b.distanceTo(c)) < 1e-9);
  assert.ok(e.distanceTo(b) < 0.05);
  const far = elbowFor(a, b, c, new Vector3(0, 2, 0.1), new Vector3());
  assert.ok(far.x === 0 && far.y > 1 && far.y < 2, "außer Reichweite liegt er auf der Strecke");
});

test("FA-E-35: Der Hauptpass merkt nichts: gleiche Texturen, gleiche Daten, gleiche Größe im Spiegelbild", () => {
  const s = setup(), main = s.skeleton.boneTexture!, data = Array.from(s.skeleton.boneMatrices!), bones = s.skeleton.bones.map((b) => b.matrix.toArray().concat(b.matrixWorld.toArray()));
  s.bone("neck").rotation.x = 0.3; s.note(0.1);
  const before = s.skeleton.bones.map((b) => b.matrix.toArray().concat(b.matrixWorld.toArray()));
  s.lag.show();
  const swapped = s.skeleton.boneTexture!;
  assert.ok(swapped !== main && swapped.type === main.type && swapped.format === main.format && swapped.image.width === main.image.width && swapped.minFilter === main.minFilter);
  s.lag.hide();
  assert.equal(s.skeleton.boneTexture, main);
  assert.deepEqual(Array.from(s.skeleton.boneMatrices!), data);
  assert.deepEqual(s.skeleton.bones.map((b) => b.matrix.toArray().concat(b.matrixWorld.toArray())), before);
  assert.notDeepEqual(before, bones);
  let freed = 0;
  swapped.addEventListener("dispose", () => freed++);
  s.lag.dispose();
  assert.equal(freed, 1);
});

test("FA-E-35: Ohne Rumpf meldet die Figur den Fehler, und höchstens eine Figur nennt einen Verzug", () => {
  assert.throws(() => createLagPose(new Object3D(), DELAY), /figure\.joint-missing/);
  assert.throws(() => spec({ mirrorDelay: DELAY, acquaintance: { soul: "#ffffff", met: { flag: "a.b" } } }), /sofort kennt/);
  assert.equal(spec({ mirrorDelay: DELAY, acquaintance: { soul: "#ffffff" } }).mirrorDelay, DELAY);
  const dir = new URL("../../world3d/figuren/", import.meta.url), late = readdirSync(dir).filter((f) => "mirrorDelay" in (JSON.parse(readFileSync(new URL(f, dir), "utf8")) as object));
  assert.deepEqual(late, ["domus-lignum-hausmeister.json"]);
});
