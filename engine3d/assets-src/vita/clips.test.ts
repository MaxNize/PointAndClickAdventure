// Vitas Clips: Der Gang ist der Gang der Vorlage mit stehenden Füßen, `klatschen` und `reach` schließen an seine Haltungen an.
import assert from "node:assert/strict";
import { test } from "node:test";
import { AnimationMixer, Quaternion, Vector3, type AnimationClip } from "three";
import { measureSteps, type Figure } from "../../tools/check/figure.ts";
import { boxAt, boxTilt, SECONDS, STAND } from "../nachttisch/ablegen.ts";
import { allClips, CLAP, demoClips } from "./clips.ts";
import { HANGS } from "./belt.ts";
import { JOINTS, THICK } from "../kit/figur/hand.ts";
import { plantWalk } from "../kit/import/gait.ts";
import { bend, poser } from "../kit/import/pose.ts";
import { readSource, type SourcePart } from "./source.ts";

type Points = Pick<SourcePart, "position" | "normal" | "joint" | "weight">;
const source = await readSource(), clips = demoClips(source), get = (name: string, list: readonly AnimationClip[] = clips) => list.find((c) => c.name === name)!, old = get("walk", source.clips);
const LEGS = ["thigh", "shin", "foot"].flatMap((b) => [`${b}_l.quaternion`, `${b}_r.quaternion`]);
/** Nur diese Punkte eines Teils */
const cut = (p: SourcePart, list: readonly number[]): Points => ({ position: Float32Array.from(list.flatMap((i) => [...p.position.subarray(i * 3, i * 3 + 3)])), normal: new Float32Array(0), joint: Uint16Array.from(list.flatMap((i) => [...p.joint.subarray(i * 4, i * 4 + 4)])), weight: Float32Array.from(list.flatMap((i) => [...p.weight.subarray(i * 4, i * 4 + 4)])) });
const every = (p: SourcePart, test: (i: number) => boolean) => Array.from({ length: p.position.length / 3 }, (_, i) => i).filter(test);

/** So viel von einer Figur, wie die Messung der Füße braucht: die Sohlen. */
function soles(walk: AnimationClip): Figure {
  const pose = poser({ ...source, clips: [walk] }), still = pose(), parts = [...source.parts.values()].flatMap((p) => { const at = bend(p, still), low = every(p, (i) => at[i * 3 + 1] < 0.004); return low.length ? [cut(p, low)] : []; });
  return { points: (name?: string, t = 0) => { const at = pose(name === undefined ? undefined : { clip: name, at: t / walk.duration }); return Float64Array.from(parts.flatMap((p) => [...bend(p, at)])); } } as unknown as Figure;
}

test("FA-E-35: Gang: Der Fuß steht, bis er sich löst. In der Quelle rutschte er fast 4 cm", () => {
  const steps = (c: AnimationClip) => measureSteps(soles(c), "walk", c.duration, old.userData.stride as number, 96), before = steps(old), after = steps(get("walk"));
  assert.ok(before.slip > 0.03, `vorher ${before.slip}`);
  assert.ok(after.slip < 0.005 && after.sink < 0.001, `rutscht ${(after.slip * 1000).toFixed(1)} mm, im Boden ${(after.sink * 1000).toFixed(1)} mm`);
});

test("FA-E-35: Gang: Nur die Beine weichen ab, und nur wenig. Alles andere ist die Spur der Vorlage", () => {
  const walk = get("walk"), { change } = plantWalk(source);
  assert.equal(walk.duration, old.duration);
  assert.deepEqual(walk.userData, old.userData);
  assert.deepEqual(walk.tracks.map((t) => t.name), old.tracks.map((t) => t.name));
  walk.tracks.forEach((t, i) => { if (!LEGS.includes(t.name)) assert.equal(t, old.tracks[i], `${t.name} ist nicht mehr die alte Spur`); });
  assert.ok(change.shift < 0.013 && change.lift < 0.006 && change.turn < 4, JSON.stringify(change));
  // Kein Gelenk zuckt stärker als vorher: größte Änderung der Drehgeschwindigkeit von Bild zu Bild
  for (const name of LEGS) {
    const jolt = (c: AnimationClip) => { const v = c.tracks.find((t) => t.name === name)!.values, a: number[] = []; for (let i = 0; i < v.length; i += 4) a.push((2 * Math.atan2(v[i], v[i + 3]) * 180) / Math.PI); return Math.max(...a.slice(1, -1).map((x, i) => Math.abs(a[i] - 2 * x + a[i + 2]))); };
    assert.ok(jolt(walk) < jolt(old) * 1.25, `${name}: ${jolt(walk).toFixed(2)} gegen ${jolt(old).toFixed(2)}`);
  }
});

test("FA-E-35: Die übrigen Clips sind die Spuren der Vorlage, nur der Trank steht im Stand waagerecht", () => {
  assert.equal(get("kolben"), get("kolben", source.clips));
  for (const name of ["idle", "talk", "winken", "jubeln"]) {
    const own = get(name), from = get(name, source.clips);
    assert.deepEqual(own.userData, from.userData);
    own.tracks.forEach((t, i) => { if (t.name !== "liquid.quaternion") assert.equal(t, from.tracks[i], `${name}: ${t.name}`); });
  }
  const tilt = (clip: AnimationClip, t: number) => (Math.acos(Math.min(1, new Vector3(0, 1, 0).applyQuaternion(place(clip, t, ["liquid"])[0].turn).y)) * 180) / Math.PI;
  assert.ok(tilt(get("idle", source.clips), 0) > 7, "in der Quelle steht er schräg");
  for (const name of ["idle", "talk", "reach"]) for (let t = 0; t < get(name).duration; t += 0.31) assert.ok(tilt(get(name), t) < 1, `${name} bei ${t.toFixed(2)} s: ${tilt(get(name), t).toFixed(1)}°`);
  for (const name of ["winken", "jubeln", "klatschen"]) for (const t of [0, get(name).duration]) assert.ok(tilt(get(name), t) < 1, `${name} bei ${t} s`);
  assert.deepEqual(clips.map((c) => c.name), [...source.clips.map((c) => c.name), "klatschen"]);
  assert.deepEqual(allClips(source).map((c) => c.name), [...clips.map((c) => c.name), "box-ablegen"]);
});

/** Weltlage von Gelenken in einem Clip */
function place(clip: AnimationClip, t: number, names: readonly string[]) {
  const mixer = new AnimationMixer(source.root);
  mixer.clipAction(clip).play(); mixer.setTime(Math.min(t, clip.duration - 1e-6)); source.root.updateMatrixWorld(true);
  const out = names.map((n) => { const b = source.bones.find((k) => k.name === n)!; return { n, at: b.getWorldPosition(new Vector3()), turn: b.getWorldQuaternion(new Quaternion()) }; });
  mixer.stopAllAction();
  return out;
}
const BODY = source.bones.map((b) => b.name).filter((n) => !/^(eye|lid|mouth|skirt|train|hair)/.test(n));

test("FA-E-35: klatschen und reach: alle Spuren, Anfang und Ende wie im Stehen, die Füße bleiben am Ort", () => {
  const stand = place(get("idle"), 0, BODY);
  for (const [name, seconds] of [["klatschen", 2], ["reach", 0.7]] as const) {
    const clip = get(name);
    assert.ok(Math.abs(clip.duration - seconds) < 1e-3);
    assert.deepEqual(clip.tracks.map((t) => t.name).sort(), get("idle").tracks.map((t) => t.name).sort());
    for (const t of [0, seconds]) place(clip, t, BODY).forEach((b, i) => assert.ok(b.at.distanceTo(stand[i].at) < 0.004 && b.turn.angleTo(stand[i].turn) < 0.06, `${name} bei ${t} s: ${b.n} liegt ${(b.at.distanceTo(stand[i].at) * 1000).toFixed(1)} mm und ${(b.turn.angleTo(stand[i].turn) * 57.3).toFixed(1)}° neben dem Stand`));
    for (let t = 0; t < seconds; t += 0.05) for (const f of place(clip, t, ["foot_l", "foot_r"])) assert.ok(f.at.distanceTo(stand.find((s) => s.n === f.n)!.at) < 0.003, `${name} bei ${t.toFixed(2)} s: ${f.n} rutscht`);
  }
  assert.deepEqual(get("reach").userData.hold, [0.28, 0.42]);
});

test("FA-E-35: reach: Die freie Hand geht vor, die mit dem Kolben bleibt unten", () => {
  const [free, flask] = place(get("reach"), 0.35, ["hand_l", "hand_r"]), [, before] = place(get("reach"), 0, ["hand_l", "hand_r"]);
  assert.ok(free.at.z > 0.25 && free.at.y > 1.1, free.at.toArray().join());
  assert.ok(flask.at.distanceTo(before.at) < 0.06, `${flask.at.distanceTo(before.at)}`);
});

test("FA-E-35: klatschen: Bei jedem Schlag liegt die freie Hand auf dem Handrücken, dazwischen ist sie weg, und der Trank steht waagerecht", () => {
  const clip = get("klatschen"), skin = source.parts.get("haut")!, hand = (s: string) => cut(skin, every(skin, (i) => i % 5 === 0 && new RegExp(`_${s}(_|$)`).test(source.bones[skin.joint[i * 4]].name))), l = hand("l"), r = hand("r");
  const pose = poser({ ...source, clips: [clip] }), gap = (t: number) => { const at = pose({ clip: "klatschen", at: t / clip.duration }), a = bend(l, at), b = bend(r, at); let best = Infinity; for (let i = 0; i < a.length; i += 3) for (let j = 0; j < b.length; j += 3) best = Math.min(best, Math.hypot(a[i] - b[j], a[i + 1] - b[j + 1], a[i + 2] - b[j + 2])); return best * 1000; };
  for (let k = 0; k < CLAP.count; k++) { const t = CLAP.first + k * CLAP.beat, touch = gap(t), away = gap(t - CLAP.beat * 0.45); assert.ok(touch < 5, `Schlag bei ${t.toFixed(2)} s: ${touch.toFixed(1)} mm Abstand`); assert.ok(away > 25, `vor ${t.toFixed(2)} s nur ${away.toFixed(1)} mm weg`); }
  for (const t of [0.6, 0.9, 1.5]) { const [liquid] = place(clip, t, ["liquid"]); assert.ok(new Vector3(0, 1, 0).applyQuaternion(liquid.turn).y > 0.9998); }
});

test("FA-E-35: box-ablegen: beginnt mit der Box in den Händen, endet im Stand, und die Finger liegen an der Box, solange sie sie trägt", () => {
  const all = allClips(source), clip = get("box-ablegen", all), last = place(clip, SECONDS, BODY), stand = place(get("idle", all), 0, BODY);
  assert.ok(Math.abs(clip.duration - SECONDS) < 2e-3);
  last.forEach((b, i) => assert.ok(b.at.distanceTo(stand[i]!.at) < 0.004, `Ende ${b.n}: ${b.at.distanceTo(stand[i]!.at)}`));
  /** Abstand der Haut der letzten Glieder von der Box, in mm */
  const tips = (["l", "r"] as const).flatMap((s) => (["index", "middle", "ring"] as const).map((f) => ({ s, bone: `${f}_${s}_2`, tip: JOINTS[f][3].clone().sub(JOINTS[f][2]), r: THICK[f][3] })));
  for (const t of [0.5, 2, 4, 5.6, 6.7, 8.6, 9.2, 10]) {
    const turn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), (-boxTilt(t) * Math.PI) / 180).invert(), [x, y, z] = boxAt(t), origin = new Vector3(STAND.x - x, y, STAND.z - z);
    place(clip, t, tips.map((b) => b.bone)).forEach((b, i) => {
      const { s, tip, r } = tips[i]!, p = tip.clone().setX(s === "r" ? tip.x : -tip.x).applyQuaternion(b.turn).add(b.at).sub(origin).applyQuaternion(turn), [dx, dy, dz] = [Math.abs(p.x) - 0.0772, Math.abs(p.y - 0.0705) - 0.0705, Math.abs(p.z) - 0.1065];
      const gap = (Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(0, Math.max(dx, dy, dz))) * 1000 - r;
      assert.ok(gap > -1.5 && gap < 4, `${b.n} bei ${t} s: ${gap.toFixed(1)} mm von der Box`);
    });
  }
});

test("FA-E-35: box-ablegen: Der Kolben hängt in der Schlaufe am Gürtel, bis die Hand ihn dort abholt", () => {
  const clip = get("box-ablegen", allClips(source)), hips = source.bones.findIndex((b) => b.name === "hips");
  for (const t of [0, 3, 7, 9, 11, 13.5]) {
    const mixer = new AnimationMixer(source.root); mixer.clipAction(clip).play(); mixer.setTime(t); source.root.updateMatrixWorld(true);
    const loop = HANGS.at.clone().applyMatrix4(source.inverses[hips]!).applyMatrix4(source.bones[hips]!.matrixWorld), flask = source.bones.find((b) => b.name === "prop_r")!.getWorldPosition(new Vector3());
    mixer.stopAllAction();
    assert.ok(flask.distanceTo(loop) < 0.001, `bei ${t} s ${(flask.distanceTo(loop) * 1000).toFixed(1)} mm daneben`);
  }
});
