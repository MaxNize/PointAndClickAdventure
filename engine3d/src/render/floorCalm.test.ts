// Das ruhige Spiegelbild ohne Grafikkarte: Wann gilt es, was vergisst es, und deckt es sich mit dem Bild? Das Flackern selbst sieht nur eine Grafikkarte.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, RenderTarget, Texture, Vector2, Vector3, type WebGPURenderer } from "three/webgpu";
import { FloorCalm } from "./floorCalm.ts";
import { aimFloorEye } from "./floorEye.ts";

const W = 1460, H = 820;
function setup() {
  const raw = new RenderTarget(W / 2, H / 2), calm = new FloorCalm(raw, 3, {}), camera = new PerspectiveCamera(42, W / H, 0.1, 60), eye = new PerspectiveCamera(), offset = new Vector2(), motion = new Texture(), known: number[] = [];
  camera.position.set(3.4, 0.7, 9.4); camera.lookAt(4.3, 1.2, 4.6); camera.updateMatrixWorld();
  const inner = calm as unknown as { known: { value: number }; jitter: { value: Vector2 } };
  const renderer = new Proxy({ render() { known.push(inner.known.value); } } as Record<string, unknown>, { get: (o, key: string) => o[key] ?? (() => null) }) as unknown as WebGPURenderer;
  const frame = ({ jitter = [0, 0], warm = false }: { jitter?: readonly [number, number]; warm?: boolean } = {}) => {
    camera.updateProjectionMatrix(); camera.projectionMatrix.elements[8]! += (2 * jitter[0]) / W; camera.projectionMatrix.elements[9]! += (2 * jitter[1]) / H;
    aimFloorEye(eye, camera, 0, 0.5, offset);
    return calm.update(renderer, camera, eye.projectionMatrix, offset, raw, motion, warm);
  };
  return { raw, calm, camera, eye, offset, known, inner, frame };
}

test("FA-E-33: Steht die Kamera, zeigt der Boden das gemittelte Spiegelbild, auch wenn der Versatz der Kantenglättung wechselt. In der Fahrt das neue", () => {
  const { raw, camera, known, frame } = setup();
  assert.equal(frame(), raw.texture, "noch kein voriges Bild");
  assert.notEqual(frame({ jitter: [0.4, -0.3] }), raw.texture);
  assert.notEqual(frame({ jitter: [-0.2, 0.1] }), raw.texture);
  camera.position.x += 0.0002; camera.updateMatrixWorld();
  assert.notEqual(frame(), raw.texture, "Sie rollt nur noch aus");
  camera.position.x += 0.01; camera.updateMatrixWorld();
  assert.equal(frame(), raw.texture);
  camera.fov = 30;
  assert.equal(frame(), raw.texture, "Zoomen ist auch eine Fahrt");
  frame(); frame();
  assert.deepEqual(known, [0, 1, 1, 0, 1], "nach der Fahrt zählt nichts von davor");
});

test("FA-E-33: Nach einem Schnitt und in neuer Größe beginnt das Mitteln von vorn", () => {
  const { raw, calm, known, frame } = setup();
  frame(); frame(); frame();
  calm.forget(); frame(); frame();
  raw.setSize(400, 300); frame(); frame();
  assert.deepEqual(known, [0, 1, 0, 1, 0, 1]);
});

test("FA-E-33: Beim Aufwärmen übersetzt das Mitteln mit, sonst stockt das Bild, sobald die Kamera zum ersten Mal steht", () => {
  const { known, frame } = setup();
  frame({ warm: true });
  assert.equal(known.length, 1);
});

test("FA-E-33: Das gemittelte Spiegelbild steht ohne Versatz da und deckt sich mit dem Bild", () => {
  const { camera, eye, offset, calm, inner, frame } = setup(), jitter = [0.4, -0.3] as const, p = new Vector3(4, 1.6, 6);
  const uv = (c: PerspectiveCamera, v: Vector3) => { const n = v.clone().applyMatrix4(c.matrixWorldInverse).applyMatrix4(c.projectionMatrix); return new Vector2((n.x + 1) / 2, (1 - n.y) / 2); };
  camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  frame();
  const steady = uv(eye, p); // Der Versatz ist hier null.
  frame({ jitter });
  assert.ok(uv(eye, p).sub(inner.jitter.value).distanceTo(steady) * W < 0.01, "Hier liegt der Punkt im versetzten Bild");
  const seen = uv(camera, new Vector3(p.x, -p.y, p.z)), at = new Vector2(1 - seen.x, seen.y).add(offset).add(calm.shift.value);
  assert.ok(at.distanceTo(steady) * W < 0.01, `${at.toArray()} statt ${steady.toArray()}`);
});
