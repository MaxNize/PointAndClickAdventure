// Der Hausmeister wischt: Mopp am Boden, Hände am Stiel, Füße ohne Rutschen. Was geliefert wurde, bleibt, wie es war.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Vector3 } from "three";
import { checkFigure } from "../../tools/check/figureRules.ts";
import { loadFigure } from "../../tools/check/figure.ts";
import { createCharacterRig, figureSchema } from "../../src/world/characterRig.ts";
import { buildAsset } from "../kit/export.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import asset from "./index.ts";
import { withMop } from "./mopp.ts";
import { WIPE } from "./wischen.ts";

const ID = "domus-lignum-hausmeister", { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url)), { glb } = await buildAsset(asset);
const json = (name: string) => JSON.parse(fs.readFileSync(new URL(name, import.meta.url), "utf8")) as unknown;
const spec = figureSchema.parse(json(`../../world3d/figuren/${ID}.json`)), animations = json("./inhalt/animations.json") as Record<string, { duration: number }>;

/** Knoten zu 48 Zeiten eines Clips */
async function* during(clip: string) {
  const figure = await loadFigure(glb), names = new Map<string, { getWorldPosition(v: Vector3): Vector3; localToWorld(v: Vector3): Vector3 }>(), { duration } = figure.clips.find((c) => c.name === clip)!;
  figure.root.traverse((o) => { names.set((o.userData.name as string | undefined) ?? o.name, o); });
  for (let i = 0; i < 48; i++) yield { points: figure.points(clip, (duration * i) / 48), at: (name: string, x = 0, y = 0, z = 0) => names.get(name)!.localToWorld(new Vector3(x, y, z)) };
}

test("FA-E-35: Der Mopp liegt beim Wischen auf dem Boden, beim Gehen hängt er frei", async () => {
  for (const [clip, low, high] of [["wischen", -0.001, 0.01], ["wischen-ruhig", -0.001, 0.01], ["aufschauen", -0.001, 0.01], ["walk", 0.03, 0.4]] as const) for await (const { at, points } of during(clip)) {
    const { y } = at("anchor:mopp"), deepest = points.reduce((m, v, i) => (i % 3 === 1 ? Math.min(m, v) : m), 0);
    assert.ok(y >= low && y <= high, `${clip}: Mopp ${y.toFixed(3)} m`);
    assert.ok(deepest > -0.02, `${clip}: ${deepest.toFixed(3)} m unter dem Boden`);
  }
});

test("FA-E-35: Beim Wischen liegt der Stiel in beiden Fäusten", async () => {
  for (const clip of ["wischen", "wischen-ruhig", "aufschauen"]) for await (const { at } of during(clip)) for (const [side, x] of [["l", 0.017], ["r", -0.017]] as const) {
    const foot = at("prop_r"), axis = at("prop_r", 0, 1).sub(foot), palm = at(`hand_${side}`, x, -0.067).sub(foot), off = palm.addScaledVector(axis, -palm.dot(axis)).length();
    assert.ok(off < 0.01, `${clip}: Stiel ${(off * 1000).toFixed(0)} mm neben der Faust ${side}`);
  }
});

test("FA-E-35: Die gelieferten Clips behalten jede Spur, nur der Stiel sitzt höher in der Faust", async () => {
  const [before, after] = [await planFigure(delivery, changes), await planFigure(delivery, changes, withMop)].map((p) => p.source);
  assert.deepEqual(after!.clips.map((c) => c.name), [...before!.clips.map((c) => c.name), "wischen", "wischen-ruhig", "aufschauen"]);
  before!.clips.forEach((clip, i) => {
    const now = new Map(after!.clips[i]!.tracks.map((t) => [t.name, t]));
    for (const t of clip.tracks) if (t.name !== "prop_r.position") assert.deepEqual([now.get(t.name)?.times, now.get(t.name)?.values], [t.times, t.values], `${clip.name}: ${t.name}`);
    assert.equal([...now.keys()].filter((n) => !n.startsWith("mopp_")).length, clip.tracks.length);
  });
  for (const [name, part] of before!.parts) assert.deepEqual(after!.parts.get(name)!.position, part.position);
});

test("FA-E-35: Nennt ein Clip eine Schrittlänge, gilt für ihn dieselbe Grenze wie für walk. Eine falsche fällt auf", async () => {
  const slips = async (bytes: Uint8Array) => (await checkFigure(bytes, { ...spec, chains: [], capsules: [] }, animations, { delivered: true })).errors.filter((e) => /„wischen“: Fuß rutscht/.test(e));
  const text = Buffer.from(glb).toString("latin1"), wrong = text.replace('"stride":-0.48', '"stride":-0.24');
  assert.notEqual(wrong, text);
  assert.deepEqual(await slips(glb), []);
  assert.equal((await slips(Buffer.from(wrong, "latin1"))).length, 1);
});

test("FA-E-35: Mit 0,2 m/s rückwärts macht er zwei Schritte je Durchlauf, und kein Fuß rutscht", async () => {
  const figure = await loadFigure(glb), rig = createCharacterRig(figure.root, figure.clips, spec, { plant: true }), p = new Vector3(), down = new Map<string, Vector3>(), dt = 1 / 60, speed = -WIPE.stride / WIPE.seconds;
  let steps = 0, slip = 0;
  rig.onStep = () => { steps++; };
  rig.play("wischen", { fade: 0 }); rig.settle(); rig.setSpeed(speed);
  for (let i = 1; i <= 4 * WIPE.seconds * 60; i++) {
    figure.root.position.z = -speed * i * dt; figure.root.updateMatrixWorld(true); rig.update(dt); figure.root.updateMatrixWorld(true);
    for (const s of ["l", "r"]) {
      rig.bones.get(`toe_${s}`)!.getWorldPosition(p);
      const start = down.get(s);
      if (p.y > 0.021) down.delete(s); else if (start) slip = Math.max(slip, Math.hypot(p.x - start.x, p.z - start.z)); else down.set(s, p.clone());
    }
  }
  assert.ok(Math.abs(steps - 8) <= 1, `${steps} Schritte`);
  assert.ok(slip < 0.01, `${(slip * 1000).toFixed(0)} mm`);
});

test("FA-E-35: Das Ende des Stiels bleibt beim Wischen vor Kinn und Brust", async () => {
  const { meshes } = await loadFigure(glb), body = meshes.flatMap(({ skeleton, geometry: { attributes: { skinIndex, skinWeight } } }) => Array.from({ length: skinIndex.count }, (_, i) => /^(head|neck|jaw|chest)$/.test(skeleton.bones[skinIndex.getX(i)]!.name) && skinWeight.getX(i) > 0.5));
  for (const clip of ["wischen", "wischen-ruhig", "aufschauen"]) for await (const { at, points } of during(clip)) {
    const top = at("prop_r", 0, 0.475), axis = at("prop_r", 0, -0.7).sub(top).normalize(), v = new Vector3();
    const near = body.reduce((least, own, i) => { if (!own) return least; v.fromArray(points, i * 3).sub(top); return Math.min(least, v.addScaledVector(axis, -Math.max(0, v.dot(axis))).length()); }, 9);
    assert.ok(near > 0.0132 + 0.01, `${clip}: Stielmitte ${(near * 1000).toFixed(0)} mm vor dem Körper`);
  }
});
