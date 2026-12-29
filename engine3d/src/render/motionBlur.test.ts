import assert from "node:assert/strict";
import test from "node:test";
import { Matrix4, PerspectiveCamera, Vector2, Vector3, Vector4, WebGLCoordinateSystem, WebGPUCoordinateSystem } from "three/webgpu";
import { uniform } from "three/tsl";
import { evalNode } from "../../tools/lib/evalNode.ts";
import { backProjection, blurWay, SHUTTER, shutterShare } from "./motionBlur.ts";

const eye = (system: typeof WebGPUCoordinateSystem | typeof WebGLCoordinateSystem) => {
  const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 60);
  camera.coordinateSystem = system;
  camera.position.set(1, 1.6, 7);
  camera.rotation.set(-0.1, 0.05, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
};
/** Der Weg, der verwischt, gerechnet mit dem Ausdruck aus dem Shader */
const blurred = (own: Vector2, seen: Vector2) => new Vector2(...(evalNode(blurWay(uniform(own), uniform(seen))) as [number, number]));
const onScreen = (p: Vector3, view: Matrix4, projection: Matrix4) => { const c = new Vector4(p.x, p.y, p.z, 1).applyMatrix4(view).applyMatrix4(projection); return new Vector3(c.x / c.w, c.y / c.w, c.z / c.w); };

for (const [name, system] of [["WebGPU", WebGPUCoordinateSystem], ["WebGL2", WebGLCoordinateSystem]] as const) {
  // `before` und `now` sind derselbe Punkt eines Netzes im vorigen und in diesem Bild. Ohne Angabe fährt und dreht sich die Kamera zugleich.
  const drive = (camera: PerspectiveCamera) => { camera.position.x += 0.3; camera.position.z -= 0.2; camera.rotation.y += 0.04; };
  const ownMotion = (before: Vector3, now: Vector3, move = drive) => {
    const camera = eye(system), lastView = camera.matrixWorldInverse.clone(), lastProjection = camera.projectionMatrix.clone();
    move(camera); camera.updateMatrixWorld();
    const here = onScreen(now, camera.matrixWorldInverse, camera.projectionMatrix), there = onScreen(before, lastView, lastProjection);
    const depth = system === WebGLCoordinateSystem ? (here.z + 1) / 2 : here.z, back = new Vector4(here.x, here.y, depth, 1).applyMatrix4(backProjection(new Matrix4(), camera, lastView, lastProjection));
    // Wie im Shader: gemessene Bewegung minus die der Kamera
    const seen = new Vector2(here.x - there.x, here.y - there.y), own = new Vector2(seen.x - (here.x - back.x / back.w), seen.y - (here.y - back.y / back.w)), expected = onScreen(now, lastView, lastProjection).sub(there);
    return { own, seen, way: blurred(own, seen), expected: new Vector2(expected.x, expected.y) };
  };
  test(`FA-E-33: ${name}: Unschärfe lässt von Fahrt und Drehung der Kamera nichts übrig`, () => {
    for (const p of [new Vector3(0, 1, 0), new Vector3(-3, 2.5, -4), new Vector3(2, 0, 3)]) { const { own, way } = ownMotion(p, p); assert.ok(own.length() < 1e-9); assert.ok(way.length() < 1e-9); }
  });
  test(`FA-E-33: ${name}: Während die Kamera fährt, zählt die eigene Bewegung, höchstens so weit, wie sie im Bild zu sehen ist`, () => {
    const from = new Vector3(0, 1, 0), to = new Vector3(0.2, 1.1, 0), { own, seen, way, expected } = ownMotion(from, to);
    assert.ok(expected.x > 0.04);
    assert.ok(own.distanceTo(expected) < 1e-9, "die Kamera ist genau abgezogen");
    assert.ok(way.length() > 0 && way.length() <= Math.min(own.length(), seen.length()) + 1e-9);
    assert.ok(Math.abs(way.cross(seen)) < 1e-9, "verwischt in der Richtung, in der sich der Punkt im Bild bewegt");
    const against = ownMotion(from, to, (camera) => { camera.position.x -= 0.3; });
    assert.ok(against.seen.length() > against.own.length(), "die Kamera kommt entgegen");
    assert.ok(Math.abs(against.way.length() - against.own.length()) < 1e-9, "die Fahrt verlängert den Weg nicht");
  });
  test(`FA-E-33: ${name}: Geht die Kamera mit einer Figur mit, bleibt sie scharf`, () => {
    const step = new Vector3(0.2, 0, 0.1), from = new Vector3(0, 1, 0), { own, way } = ownMotion(from, from.clone().add(step), (camera) => { camera.position.add(step); });
    assert.ok(own.length() > 0.04, "sie bewegt sich selbst");
    assert.ok(way.length() < 1e-9);
  });
  test(`FA-E-33: ${name}: Steht die Kamera, verwischt der ganze eigene Weg`, () => {
    const { own, way } = ownMotion(new Vector3(0, 1, 0), new Vector3(0.2, 1.1, 0), () => {});
    assert.ok(own.length() > 0.04);
    assert.ok(way.distanceTo(own) < 1e-9);
  });
}

test("FA-E-33: Geht die Kamera mit, bleibt das Nicken einer gehenden Figur scharf, ein schwingender Arm verwischt", () => {
  // Weg der gehenden Figur ist 1, die Kamera fängt ihn ganz auf. Im Bild bleibt nur, was sich gegen den Körper bewegt.
  const left = (x: number, y: number) => blurred(new Vector2(1 + x, y), new Vector2(x, y)).length();
  assert.equal(left(0, 0.25), 0, "Kopf");
  assert.ok(left(0, 0.4) < 0.05, "Kopf im schnellen Schritt");
  assert.ok(left(-1.2, 0) > 0.19, "Arm nach hinten: im Raum fast still");
  assert.ok(left(1.5, 0) > 0.6, "Arm nach vorn");
});

test("FA-E-33: Nimmt die Kamera die Fahrt auf, ändert sich die Unschärfe ohne Sprung, auch in der Richtung", () => {
  // Weg der Figur ist 1. Die Kamera wird in kleinen Schritten schneller, bis sie die Figur überholt, in jeder Richtung zur Bewegung.
  const own = new Vector2(1, 0), step = 0.01;
  for (let angle = 0; angle < 360; angle += 15) {
    const to = new Vector2(Math.cos((angle * Math.PI) / 180), Math.sin((angle * Math.PI) / 180)), at = (speed: number) => blurred(own, own.clone().addScaledVector(to, speed));
    // Verwischt wird nach beiden Seiten gleich. Ein Weg und sein Gegenteil sind dasselbe.
    for (let speed = 0; speed < 3; speed += step) { const a = at(speed), b = at(speed + step); assert.ok(Math.min(a.distanceTo(b), a.distanceTo(b.negate())) < 3.5 * step, `${angle}°, Tempo ${speed.toFixed(2)}`); }
  }
});

test("FA-E-33: Verschluss ist gleich lang bei 30 und 60 Bildern je Sekunde", () => {
  const speed = 0.4; // Bildhöhen je Sekunde
  for (const fps of [30, 60, 120]) assert.ok(Math.abs((speed / fps) * shutterShare(1 / fps, false) - speed * SHUTTER) < 1e-9);
});
test("FA-E-33: Verschluss bleibt zu, wenn die Zeit steht oder Bewegung verringert ist", () => { assert.equal(shutterShare(0, false), 0); assert.equal(shutterShare(1 / 60, true), 0); });
