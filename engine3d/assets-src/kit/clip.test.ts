// Clips und Gang: Füße stehen, wo sie stehen sollen, Schleifen schließen sich, Angaben überstehen Export und Laden.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationMixer, Vector3 } from "three";
import { loadFigure, measureSteps } from "../../tools/check/figure.ts";
import { keyed, type ClipSpec } from "./clip.ts";
import { buildAsset } from "./export.ts";
import { footPath, type Gait } from "./gait.ts";
import { createKit } from "./index.ts";
import type { Measures } from "./rig.ts";

const MEASURES: Measures = {
  hips: 0.6, knee: 0.31, ankle: 0.07, spine: 0.73, chest: 0.93, neck: 1.22, head: 1.27, jaw: [0, 1.37, 0.03], leg: 0.054, collar: 0.054, shoulder: 0.168, shoulderHeight: 1.184,
  elbow: 0.285, wrist: 0.535, toe: 0.062, toeHeight: 0.018,
};
const GAIT: Gait = { seconds: 0.8, stride: 1, heel: 0.045, ball: 0.062, ballHeight: 0.018, drop: 0.045 };
const { kit } = createKit("clip-test"), rig = kit.rig(kit.humanoid(MEASURES));

/** Strichfigur: nur Sohlen aus Kästen, das genügt zum Messen. */
const stick = (clips: ClipSpec[]) => buildAsset({
  id: "strich", budget: { triangles: 1000, size: [1, 1, 1] },
  build(k) {
    k.ambient(false);
    const r = k.rig(k.humanoid(MEASURES)), box = (x: number, from: number, to: number) => k.place(k.bevelBox(0.05, 0.02, to - from, { bevel: 0 }), { at: [x, 0.01, (from + to) / 2] });
    return r.build((["l", "r"] as const).flatMap((s, i) => { const x = i ? 0.054 : -0.054; return [[r.attach(box(x, -0.045, 0.06), `foot_${s}`), "figur"], [r.attach(box(x, 0.064, 0.108), `toe_${s}`), "figur"]] as [ReturnType<typeof box>, "figur"][]; }));
  },
  clips: (_, k) => clips.map((c) => k.clip(k.rig(k.humanoid(MEASURES)), c)),
});

test("FA-E-32: keyed: trifft die Stützstellen, schwingt nicht über, ruht an den Enden", () => {
  const keys = [[0, 0], [0.4, 1], [0.6, 1], [1, 0]] as const;
  for (const [t, v] of keys) assert.ok(Math.abs(keyed(t, keys) - v) < 1e-9);
  for (let t = 0; t <= 1; t += 0.01) assert.ok(keyed(t, keys) >= 0 && keyed(t, keys) <= 1 + 1e-9);
  assert.ok(keyed(0.01, keys) < 0.01);
});

test("FA-E-32: Fußweg: am Boden genau so schnell wie die Figur, im Schwung über dem Boden, ohne Sprung", () => {
  const speed = GAIT.stride / GAIT.seconds, dt = GAIT.seconds / 1000, flat = (ph: number) => footPath(GAIT, 0.07, ph);
  assert.ok(Math.abs((flat(0.2).z - flat(0.12).z) / (0.08 * GAIT.seconds) + speed) < 1e-6, "flacher Fuß läuft mit dem Boden");
  for (let i = 0; i < 1000; i++) { const a = flat(i / 1000), b = flat((i + 1) / 1000); assert.ok(Math.abs(b.z - a.z) / dt < speed * 3.2 && Math.abs(b.y - a.y) < 0.004, `Sprung bei ${i / 1000}`); assert.ok(a.y >= 0.069); }
});

test("FA-E-32: Gang rutscht höchstens 1 cm, mit falscher Schrittlänge fällt er auf", async () => {
  const { glb } = await stick([{ name: "walk", seconds: 0.8, fps: 50, extras: { stride: 1 }, pose: (p, _, phase) => kit.walk(p, phase, GAIT) }]), figure = await loadFigure(glb), [walk] = figure.clips;
  assert.equal(walk.userData.stride, 1);
  const good = measureSteps(figure, "walk", 0.8, 1);
  assert.ok(good.slip < 0.01, `rutscht ${good.slip}`);
  assert.ok(good.sink < 0.004, `sinkt ein ${good.sink}`);
  assert.ok(measureSteps(figure, "walk", 0.8, 1.2).slip > 0.03);
});

test("FA-E-32: Fuß und Hand landen am Ziel, die Schleife schließt sich, Ruhendes bekommt keine Spur", () => {
  const clip = kit.clip(rig, { name: "probe", seconds: 1, pose(p, _t, phase) { p.move("hips", 0.02 * kit.wave(phase), -0.05, 0); p.turn("chest", 10, 20 * kit.wave(phase), 0); p.foot("l", { at: [-0.06, 0.12, 0.1], yaw: 20 }); p.hand("r", { at: [0.1, 1.1, 0.3], turn: [-90, 0, 0] }); } });
  assert.ok(!clip.tracks.some((t) => t.name.startsWith("head.")));
  const bones = rig.skeleton(), root = bones.get("root")!, mixer = new AnimationMixer(root);
  mixer.clipAction(clip).play();
  const ends = [0, 0.37, 0.999999].map((t) => { mixer.setTime(t); root.updateMatrixWorld(true); const hand = bones.get("hand_r")!; return { foot: bones.get("foot_l")!.getWorldPosition(new Vector3()), palm: hand.localToWorld(new Vector3(0, -0.075, 0.012)) }; });
  for (const e of ends) { assert.ok(e.foot.distanceTo(new Vector3(-0.06, 0.12, 0.1)) < 0.002); assert.ok(e.palm.distanceTo(new Vector3(0.1, 1.1, 0.3)) < 0.003, `${e.palm.toArray()}`); }
});

test("FA-E-32: Unerreichbare Füße und unbekannte Gelenke brechen den Bau ab", () => {
  assert.throws(() => kit.clip(rig, { name: "x", seconds: 1, pose: (p) => p.foot("l", { at: [0, 0.07, 0.6] }) }), /zu weit weg/);
  assert.throws(() => kit.clip(rig, { name: "x", seconds: 1, pose: (p) => p.turn("schwanz", 1) }), /kein Gelenk/);
});
