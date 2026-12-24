import assert from "node:assert/strict";
import test from "node:test";
import { Matrix4, PerspectiveCamera, Vector3, Vector4, WebGLCoordinateSystem, WebGPUCoordinateSystem } from "three/webgpu";
import { backProjection, SHUTTER, shutterShare } from "./motionBlur.ts";

const eye = (system: typeof WebGPUCoordinateSystem | typeof WebGLCoordinateSystem) => {
  const camera = new PerspectiveCamera(40, 16 / 9, 0.1, 60);
  camera.coordinateSystem = system;
  camera.position.set(1, 1.6, 7);
  camera.rotation.set(-0.1, 0.05, 0);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  return camera;
};
const onScreen = (p: Vector3, view: Matrix4, projection: Matrix4) => { const c = new Vector4(p.x, p.y, p.z, 1).applyMatrix4(view).applyMatrix4(projection); return new Vector3(c.x / c.w, c.y / c.w, c.z / c.w); };

for (const [name, system] of [["WebGPU", WebGPUCoordinateSystem], ["WebGL2", WebGLCoordinateSystem]] as const) {
  // Fahrt und Drehung zugleich. `before` und `now` sind derselbe Punkt eines Netzes im vorigen und in diesem Bild.
  const ownMotion = (before: Vector3, now: Vector3) => {
    const camera = eye(system), lastView = camera.matrixWorldInverse.clone(), lastProjection = camera.projectionMatrix.clone();
    camera.position.x += 0.3; camera.position.z -= 0.2; camera.rotation.y += 0.04; camera.updateMatrixWorld();
    const here = onScreen(now, camera.matrixWorldInverse, camera.projectionMatrix), there = onScreen(before, lastView, lastProjection);
    const depth = system === WebGLCoordinateSystem ? (here.z + 1) / 2 : here.z, back = new Vector4(here.x, here.y, depth, 1).applyMatrix4(backProjection(new Matrix4(), camera, lastView, lastProjection));
    // Wie im Shader: gemessene Bewegung minus die der Kamera
    return { x: here.x - there.x - (here.x - back.x / back.w), y: here.y - there.y - (here.y - back.y / back.w), expected: onScreen(now, lastView, lastProjection).sub(there) };
  };
  test(`FA-E-33: ${name}: Unschärfe lässt von Fahrt und Drehung der Kamera nichts übrig`, () => {
    for (const p of [new Vector3(0, 1, 0), new Vector3(-3, 2.5, -4), new Vector3(2, 0, 3)]) { const { x, y } = ownMotion(p, p); assert.ok(Math.hypot(x, y) < 1e-9); }
  });
  test(`FA-E-33: ${name}: Unschärfe behält die eigene Bewegung, während die Kamera fährt`, () => {
    const { x, y, expected } = ownMotion(new Vector3(0, 1, 0), new Vector3(0.2, 1.1, 0));
    assert.ok(expected.x > 0.04);
    assert.ok(Math.abs(x - expected.x) < 1e-9);
    assert.ok(Math.abs(y - expected.y) < 1e-9);
  });
}

test("FA-E-33: Verschluss ist gleich lang bei 30 und 60 Bildern je Sekunde", () => {
  const speed = 0.4; // Bildhöhen je Sekunde
  for (const fps of [30, 60, 120]) assert.ok(Math.abs((speed / fps) * shutterShare(1 / fps, false) - speed * SHUTTER) < 1e-9);
});
test("FA-E-33: Verschluss bleibt zu, wenn die Zeit steht oder Bewegung verringert ist", () => { assert.equal(shutterShare(0, false), 0); assert.equal(shutterShare(1 / 60, true), 0); });
