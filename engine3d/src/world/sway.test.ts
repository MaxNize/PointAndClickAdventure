// Schwanken: Grenzen, Schleife, Wechsel des Umlaufs, „Bewegung verringern“ und die Türfahrt.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector3 } from "three";
import { SWAY_MAX } from "./effects.ts";
import { applySway, createSway, EASE_SEC, swayAt, type SwayPose } from "./sway.ts";

const FULL = { roll: SWAY_MAX.roll, drift: SWAY_MAX.drift, zoom: SWAY_MAX.zoom, sec: 6 }, STILL = { roll: 0, drift: 0, zoom: 0, sec: 6 }, never = () => false;
const step = (a: SwayPose, b: SwayPose) => Math.max(...(["roll", "yaw", "pitch"] as const).map((k) => Math.abs(a[k] - b[k])), Math.abs(a.fov - b.fov) * 20);

test("FA-E-31: Schwanken bleibt in seinen Grenzen und schließt sich ohne Sprung", () => {
  for (let p = 0; p < 1; p += 0.001) {
    const s = swayAt(FULL, p);
    assert.ok(Math.abs(s.roll) <= SWAY_MAX.roll && Math.abs(s.yaw) <= SWAY_MAX.drift && Math.abs(s.pitch) <= SWAY_MAX.drift && Math.abs(s.fov - 1) <= SWAY_MAX.zoom);
  }
  assert.ok(step(swayAt(FULL, 0), swayAt(FULL, 1)) < 1e-9);
});

test("FA-E-31: Schwanken: Nach zehn Minuten rüttelt ein anderer Umlauf nicht", () => {
  const sway = createSway(never);
  let last = sway.update(0, FULL, "frei")!;
  for (let t = 0; t < 600; t += 0.05) last = sway.update(0.05, FULL, "frei")!;
  for (let i = 0; i <= 60; i++) {
    const next = sway.update(1 / 60, { ...FULL, sec: 6 - i / 60 }, "frei")!;
    assert.ok(step(last, next) < 0.04, `Sprung um ${step(last, next)}`);
    last = next;
  }
});

test("FA-E-31: Schwanken ist bei „Bewegung verringern“ genau null, ebenso ohne Werte", () => {
  let calm = false;
  const sway = createSway(() => calm);
  assert.ok(sway.update(1, FULL, "frei"));
  calm = true;
  assert.equal(sway.update(0.01, FULL, "frei"), undefined, "sofort, ohne Ausklang");
  assert.equal(createSway(never).update(1, STILL, "frei"), undefined);
});

test("FA-E-31: Schwanken klingt in die Türfahrt hinein weich aus, der Drift steckt schon in ihrem Anfang", () => {
  const sway = createSway(never);
  sway.update(1.7, FULL, "frei");
  const before = sway.update(1 / 60, FULL, "frei")!, first = sway.update(1 / 60, FULL, "fahrt")!;
  assert.ok(Math.abs(before.roll - first.roll) < 0.05 && Math.abs(before.fov - first.fov) < 1e-3);
  assert.deepEqual([first.yaw, first.pitch], [0, 0]);
  assert.equal(sway.update(EASE_SEC, FULL, "fahrt"), undefined);
  const back = sway.update(1 / 60, FULL, "frei")!;
  assert.ok(Math.abs(back.roll) < 0.01, "danach kommt es weich zurück");
});

test("FA-E-31: Schwanken dreht nur die Kamera, sie bleibt an ihrem Ort", () => {
  const camera = new PerspectiveCamera(34, 16 / 9), at = new Vector3(1, 2, 3), look = new Vector3();
  camera.position.copy(at);
  camera.lookAt(0, 1, 0);
  const before = camera.getWorldDirection(look).clone(), pose = swayAt(FULL, 0.2);
  applySway(camera, pose);
  assert.ok(camera.position.equals(at));
  assert.ok(before.angleTo(camera.getWorldDirection(look)) * (180 / Math.PI) <= SWAY_MAX.drift * 1.3);
  assert.ok(Math.abs(camera.fov - 34 * pose.fov) < 1e-9);
});
