// Das Auge unter dem Boden: gleiche Programme wie der Hauptpass (keine Spiegelung in der Matrix), und jeder Punkt des Bodens deckt
// sich im Spiegelbild mit seiner Stelle im Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector2, Vector3, Vector4, WebGLCoordinateSystem, WebGPUCoordinateSystem } from "three/webgpu";
import { aimFloorEye } from "./floorEye.ts";

const HEIGHT = 0.3, W = 1459, H = 820;

function setup(system: typeof WebGLCoordinateSystem | typeof WebGPUCoordinateSystem, scale = 0.5, jitter: readonly [number, number] = [0, 0]) {
  const camera = new PerspectiveCamera(42, W / H, 0.1, 60), eye = new PerspectiveCamera(), shift = new Vector2();
  camera.coordinateSystem = system as never;
  camera.position.set(3.4, 0.7, 9.4); camera.lookAt(4.3, 1.2, 4.6);
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  camera.projectionMatrix.elements[8]! += (2 * jitter[0]) / W; camera.projectionMatrix.elements[9]! += (2 * jitter[1]) / H;
  aimFloorEye(eye, camera, HEIGHT, scale, shift);
  return { camera, eye, shift };
}
const clip = (c: PerspectiveCamera, p: Vector3) => { const v = new Vector4(p.x, p.y, p.z, 1).applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix); return new Vector3(v.x, v.y, v.z).divideScalar(v.w); };
const uvOf = (n: Vector3) => [(n.x + 1) / 2, (1 - n.y) / 2] as const;

for (const [name, system, near] of [["WebGPU", WebGPUCoordinateSystem, 0], ["WebGL2", WebGLCoordinateSystem, -1]] as const) {
  test(`FA-E-33: Das gespiegelte Auge ist eine reine Drehung, sonst bräuchte jedes Material ein eigenes Programm (${name})`, () => {
    assert.ok(Math.abs(setup(system).eye.matrixWorld.determinant() - 1) < 1e-6);
  });

  test(`FA-E-33: Ein Punkt über dem Boden steht im Spiegelbild, wo das Bild seinen Spiegelpunkt hätte, auch mit Versatz (${name})`, () => {
    const { camera, eye, shift } = setup(system, 0.5, [0.4, -0.3]);
    for (const p of [new Vector3(4, 1.6, 6), new Vector3(3.6, HEIGHT + 0.05, 8), new Vector3(5, 3, 2)]) {
      const [u, v] = uvOf(clip(camera, new Vector3(p.x, 2 * HEIGHT - p.y, p.z))), [x, y] = uvOf(clip(eye, p));
      assert.ok(Math.hypot((1 - u + shift.x - x) * W, (v + shift.y - y) * H) < 0.01, `${1 - u + shift.x} ${x}, ${v + shift.y} ${y}`);
    }
  });

  test(`FA-E-33: Die Nahebene liegt auf dem Boden, darunter ist nichts zu sehen, darüber wächst die Tiefe mit dem Abstand (${name})`, () => {
    const { eye } = setup(system), z = (y: number, d: number) => clip(eye, new Vector3(3.4 + d * 0.18, y, 9.4 - d)).z;
    assert.ok(z(HEIGHT - 0.1, 3) < near);
    assert.ok(z(HEIGHT + 0.1, 3) > near && z(HEIGHT + 0.1, 3) < 1);
    const ray = [1, 3, 8].map((t) => { const from = new Vector3().setFromMatrixPosition(eye.matrixWorld), p = from.lerp(new Vector3(4, 0.8, 5), t); return clip(eye, p).z; });
    assert.ok(ray[0]! < ray[1]! && ray[1]! < ray[2]! && ray[2]! <= 1, ray.join());
  });
}
