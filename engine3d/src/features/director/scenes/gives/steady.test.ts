// Ruhiger Ort eines getragenen Gegenstands, ohne Bild (FA-E-41). Daran hängt das Licht (features/light/carried.ts).
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3 } from "three/webgpu";
import { lampPlace } from "../../../light/carried.ts";
import { createPass, type Hands } from "./pass.ts";
import { actor, holder, thing } from "./testBody.ts";

const FRAME = 1 / 60, ONE: Hands = { from: "links", to: "links" }, STAND = { shown: true, offers: false, given: false, stowed: false, raised: false };
/** Lampe 0,60 m vor und 0,30 m unter dem Gegenstand */
const LAMP = { give: "splitter", ahead: 0.6, up: -0.3 };
/** Höhe des Oberkörpers beim Gehen: zwei Schritte je Sekunde, 1,5 cm auf und ab */
const bob = (t: number) => 0.015 * Math.sin(2 * Math.PI * 2 * t);

test("FA-E-41: Der ruhige Ort bleibt beim Gehen und Drehen auf 3 cm am Gegenstand und wippt höchstens ein Drittel so stark, der Versatz dreht mit", () => {
  const a = actor(0, 0), item = thing([0.06, 0.09, 0.06]), pass = createPass(item, ONE, holder(a)), spine = a.root.getObjectByName("spine")!, height: { item: number; calm: number }[] = [], lamp = new Vector3();
  for (let t = 0; t < 6; t += FRAME) {
    a.rest();
    spine.position.y += bob(t);
    const yaw = Math.max(0, t - 3);
    a.root.position.z = t; a.root.rotation.y = yaw;
    pass.update(FRAME, STAND, t === 0);
    const calm = pass.calm!, off = lampPlace(LAMP, calm, lamp).sub(calm.at);
    assert.ok(calm.at.distanceTo(pass.at!) < 0.03, `${t.toFixed(2)} s: ${calm.at.distanceTo(pass.at!).toFixed(3)} m vom Gegenstand`);
    assert.ok(off.distanceTo(new Vector3(Math.sin(yaw) * 0.6, -0.3, Math.cos(yaw) * 0.6)) < 1e-6, `${t.toFixed(2)} s: Der Versatz zeigt nicht nach vorn`);
    if (t > 2) height.push({ item: pass.at!.y, calm: calm.at.y });
  }
  const swing = (of: "item" | "calm") => Math.max(...height.map((h) => h[of])) - Math.min(...height.map((h) => h[of]));
  assert.ok(swing("item") > 0.028 && swing("calm") < swing("item") * 0.34, `${swing("calm").toFixed(4)} statt ${swing("item").toFixed(4)} m`);
});

test("FA-E-41: Bei der Übergabe gleitet die Lampe samt Versatz vom Geber zum Nehmer, eingesteckt gibt es keinen Ort", () => {
  const a = actor(0, Math.PI / 2), b = actor(0.75, -Math.PI / 2), item = thing([0.06, 0.09, 0.06]), pass = createPass(item, ONE, holder(a), holder(b)), last = new Vector3(), lamp = new Vector3(), xs: number[] = [];
  for (let t = 0; t < 7; t += FRAME) {
    for (const x of [a, b]) { x.rest(); x.root.getObjectByName("spine")!.position.y += bob(t + x.root.position.x); }
    pass.update(FRAME, { ...STAND, given: t > 1, stowed: t > 5 }, t === 0);
    if (t > 6.5) { assert.equal(pass.calm, undefined); continue; }
    if (!pass.calm) continue;
    lampPlace(LAMP, pass.calm, lamp);
    assert.ok(t === 0 || lamp.distanceTo(last) < 0.035, `${t.toFixed(2)} s: springt ${lamp.distanceTo(last).toFixed(3)} m`);
    last.copy(lamp); xs.push(lamp.x);
  }
  assert.ok(xs[0]! > 0.75 && Math.min(...xs) < 0, "erst vor dem Geber, dann vor dem Nehmer");
});
