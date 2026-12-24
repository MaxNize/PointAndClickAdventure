// Figur zur Laufzeit, ohne Browser: Beinrechnung, Blick, Griff, Schwungketten, Unabhängigkeit von der Bildrate.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Vector3 } from "three";
import type { CharacterRig } from "./characterRig.ts";
import { figure, spec } from "./testFigure.ts";

const at = (rig: CharacterRig, bone: string, local: [number, number, number] = [0, 0, 0]) => rig.bones.get(bone)!.localToWorld(new Vector3(...local));
const tip = (rig: CharacterRig, n: number) => at(rig, `coat_${n}_2`, rig.bones.get(`coat_${n}_2`)!.userData.tip as [number, number, number]);
const run = (rig: CharacterRig, seconds: number, fps: number, each: (t: number) => void = () => {}) => { const n = Math.round(seconds * fps); for (let i = 1; i <= n; i++) { each(i / fps); rig.update(1 / fps); } };

test("FA-E-31: Stoff in Ruhe hängt genau in der gebauten Form", () => {
  const { rig } = figure();
  const start = [0, 1, 2, 3].map((n) => tip(rig, n));
  run(rig, 3, 60);
  start.forEach((p, n) => assert.ok(tip(rig, n).distanceTo(p) < 0.002, `Kette ${n}: ${tip(rig, n).distanceTo(p)}`));
});

test("FA-E-31: Anfahren und Halten: Der Mantel bleibt zurück, schwingt nach vorn über und beruhigt sich. 30, 60 und 144 Bilder je Sekunde ergeben dasselbe", () => {
  const paths = [30, 60, 144].map((fps) => {
    const { root, rig } = figure(), seen: number[] = [], where = (t: number) => 0.8 * Math.min(t, 1);
    const probe = (seconds: number, from: number) => { run(rig, seconds, fps, (t) => root.position.setZ(where(from + t))); seen.push(tip(rig, 0).z - root.position.z); };
    probe(0.5, 0); probe(0.5, 0.5); probe(1 / 3, 1); probe(3, 4 / 3);
    return seen;
  });
  const [, [half, , after, still]] = paths, rest = tip(figure().rig, 0).z;
  assert.ok(half < rest - 0.02, `läuft: ${half} gegen Ruhe ${rest}`);
  assert.ok(after > half + 0.02, `nach dem Halten: ${after}`);
  assert.ok(Math.abs(still - rest) < 0.003);
  for (const p of paths) p.forEach((v, i) => assert.ok(Math.abs(v - paths[1][i]) < 0.008, `Zeitpunkt ${i}: ${v} gegen ${paths[1][i]}`));
});

test("FA-E-31: Beim Gehen steckt kein Glied im Bein, und die Längen bleiben fest", () => {
  const { rig } = figure();
  rig.springs.wind.set(0, 0, -1.6);
  rig.play("walk");
  let least = Infinity;
  run(rig, 2.2, 60, () => {
    for (const s of ["l", "r"]) {
      const a = at(rig, `thigh_${s}`), b = at(rig, `shin_${s}`), d = b.clone().sub(a);
      for (const n of [0, 1, 2, 3]) for (const k of [1, 2]) { const p = at(rig, `coat_${n}_${k}`), t = Math.min(1, Math.max(0, p.clone().sub(a).dot(d) / d.lengthSq())); least = Math.min(least, p.distanceTo(a.clone().addScaledVector(d, t))); }
    }
    assert.ok(Math.abs(at(rig, "coat_0_1").distanceTo(at(rig, "coat_0_2")) - new Vector3(0, 0.2, 0.02).length()) < 1e-3);
  });
  assert.ok(least > 0.04, `kleinster Abstand zur Beinachse ${least}`);
});

test("FA-E-31: Sprung an einen anderen Ort zieht keine Schleppe", () => {
  const { root, rig } = figure();
  run(rig, 0.5, 60);
  const before = tip(rig, 0);
  root.position.set(6, 0, 3);
  rig.update(1 / 60);
  assert.ok(tip(rig, 0).sub(root.position).distanceTo(before) < 0.002);
});

test("FA-E-31: Blick geht zum Ziel, hält die Grenze ein und kommt zurück", () => {
  const { rig } = figure(), gaze = () => { const v = at(rig, "head", [0, 0, 1]).sub(at(rig, "head")); return (Math.atan2(v.x, v.z) * 180) / Math.PI; };
  rig.lookAt(new Vector3(0.7, 1.3, 1.2));
  run(rig, 1.5, 60);
  assert.ok(gaze() > 20 && gaze() < 33, `Kopf bei ${gaze()} Grad, Ziel bei 30`);
  rig.lookAt(new Vector3(0.4, 1.3, -2));
  run(rig, 2, 60);
  assert.ok(gaze() > 50 && gaze() <= 71, `Grenze: ${gaze()}`);
  rig.lookAt();
  run(rig, 2, 60);
  assert.ok(Math.abs(gaze()) < 1);
});

test("FA-E-31: Griff: Die Handfläche liegt in der Haltephase am Ziel, danach läuft der alte Clip weiter", () => {
  const { rig } = figure(), palm = () => at(rig, "hand_r", [0, -0.075, 0]), goal = new Vector3(0.22, 1.02, 0.38);
  rig.reach(goal);
  run(rig, 0.35, 60);
  assert.ok(palm().distanceTo(goal) < 0.01, `Abstand ${palm().distanceTo(goal)}`);
  run(rig, 1, 60);
  assert.ok(palm().distanceTo(goal) > 0.3);
  assert.ok(palm().y < 0.7);
});

test("FA-E-31: Griff mit links: Hand, Ellbogen und Reichweite spiegeln sich, die Rechte bleibt frei", () => {
  const { rig } = figure({ reach: "l" }), palm = () => at(rig, "hand_l", [0, -0.075, 0]), goal = new Vector3(-0.22, 1.02, 0.38), marked: string[] = [];
  rig.bones.get("root")!.traverse((o) => { if (o.userData.grip) marked.push(o.parent!.name); });
  rig.reach(goal);
  const right = at(rig, "hand_r");
  run(rig, 0.35, 60);
  assert.ok(palm().distanceTo(goal) < 0.01, `Abstand ${palm().distanceTo(goal)}`);
  assert.ok(at(rig, "forearm_l").x < at(rig, "upperarm_l").x - 0.01, "Ellbogen nach außen");
  assert.ok(at(rig, "hand_r").distanceTo(right) > 0, "Der Clip läuft");
  assert.deepEqual(marked, ["hand_l"]);
});

test("FA-E-31: Griff zu einem unerreichbaren Ort: Der Arm streckt sich dorthin, auch wenn er hinter der Figur liegt. Ein anderer Clip bricht ihn ohne Ruck ab", () => {
  const { rig } = figure(), palm = () => at(rig, "hand_r", [0, -0.075, 0]);
  rig.reach(new Vector3(0.5, 1.4, 1.9));
  run(rig, 0.35, 60);
  const shoulder = at(rig, "upperarm_r"), arm = palm().sub(shoulder), wanted = new Vector3(0.5, 1.4, 1.9).sub(shoulder);
  assert.ok(arm.angleTo(wanted) < 0.03 && arm.length() > 0.5 && arm.length() < 0.62, `${arm.angleTo(wanted)} ${arm.length()}`);
  rig.play("idle");
  assert.equal(rig.reaching, false);
  let last = palm(), jump = 0;
  run(rig, 0.4, 60, () => { const p = palm(); jump = Math.max(jump, p.distanceTo(last)); last = p; });
  // Der Arm fällt fast einen Meter in 0,2 s, ein Sprung wäre alles in einem Bild
  assert.ok(jump < 0.2, `Hand springt ${jump}`);
  assert.ok(palm().y < 0.75);
  const back = figure().rig;
  back.reach(new Vector3(-0.3, 1.1, -1));
  run(back, 0.35, 60);
  assert.ok(at(back, "hand_r").z > 0, "greift nicht nach hinten durch den Körper");
});

test("FA-E-31: Abgebrochene Übergänge springen nicht", () => {
  const { rig } = figure(), foot = () => at(rig, "foot_l");
  rig.play("walk"); run(rig, 0.1, 60);
  let last = foot(), jump = 0;
  for (const clip of ["idle", "walk", "idle"]) { rig.play(clip); run(rig, 0.067, 60, () => { const p = foot(); jump = Math.max(jump, p.distanceTo(last)); last = p; }); }
  assert.ok(jump < 0.05, `Fuß springt ${jump}`);
});

test("FA-E-31: Schritte melden sich je Zyklus einmal je Fuß, das Tempo folgt der Geschwindigkeit", () => {
  const { rig } = figure(), steps: string[] = [];
  rig.onStep = (foot) => steps.push(foot);
  rig.play("walk", { fade: 0 });
  rig.setSpeed(1.15 / 0.72 / 2);
  run(rig, 0.72 * 4 - 0.02, 60);
  assert.deepEqual(steps, ["l", "r", "l", "r"]);
});

test("FA-E-31: Unbekannte Clips, Gelenke und Ketten sind Fehler mit Namen", () => {
  assert.throws(() => figure().rig.play("tanzen"), /kein Clip „tanzen“/);
  assert.throws(() => figure({ capsules: [{ from: "schwanz", to: "hips", radius: 0.1 }] }), /kein Gelenk „schwanz“/);
  assert.throws(() => figure({ chains: [{ ...spec().chains[0], name: "skirt" }] }), /keine Kette „skirt“/);
});
