// Gang der übernommenen Figuren: Der Fuß steht, bis er sich löst, und außer den Beinen bleibt jede Spur die gelieferte.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import type { AnimationClip } from "three";
import { loadFigure, measureSteps } from "../../../tools/check/figure.ts";
import { checkFigure, MAX_SLIP } from "../../../tools/check/figureRules.ts";
import { figureSchema } from "../../../src/world/characterRig.ts";
import { readAdopted, readChanges } from "./delivery.ts";
import { planFigure } from "./figure.ts";
import { searchGait } from "./gaitSearch.ts";
import { readFigure } from "./read.ts";

const SOURCES = new URL("../../", import.meta.url), LEGS = ["thigh", "shin", "foot"].flatMap((b) => [`${b}_l.quaternion`, `${b}_r.quaternion`]);
const adopted = fs.readdirSync(SOURCES).filter((id) => fs.existsSync(new URL(`${id}/quelle/figur.json`, SOURCES))), read = (id: string) => readAdopted(id, new URL(`${id}/`, SOURCES));
const walkIn = (clips: readonly AnimationClip[]) => clips.find((c) => c.name === "walk")!;
/** Stärkste Änderung der Drehgeschwindigkeit einer Spur von Bild zu Bild, in Grad */
function joltOf(clip: AnimationClip, name: string): number {
  const v = clip.tracks.find((t) => t.name === name)!.values, a: number[] = [];
  for (let i = 0; i < v.length; i += 4) a.push((2 * Math.atan2(v[i], v[i + 3]) * 180) / Math.PI);
  return Math.max(...a.slice(1, -1).map((x, i) => Math.abs(a[i] - 2 * x + a[i + 2])));
}

assert.ok(adopted.length >= 6, "übernommene Figuren gefunden");
for (const id of adopted) test(`FA-E-35: ${id}: Fuß rutscht im Gang höchstens 1 cm, Oberkörper und andere Clips unverändert`, async () => {
  const { delivery, changes } = read(id), { source, gait } = await planFigure(delivery, { ...changes, props: {} }), before = (await readFigure(delivery.glb)).clips, figure = await loadFigure(delivery.glb), walk = walkIn(source.clips), old = walkIn(before);
  const steps = (clip: AnimationClip) => { figure.clips.splice(figure.clips.findIndex((c) => c.name === "walk"), 1, clip); return measureSteps(figure, "walk", clip.duration, clip.userData.stride as number, 144, true); }, was = steps(old), now = steps(walk);
  assert.ok(now.slip <= MAX_SLIP && now.sink <= Math.max(0.004, was.sink) && now.airborne === 0, JSON.stringify({ was, now }));
  // Steht der Fuß schon in der Lieferung, bleibt ihr Gang Punkt für Punkt. Sonst muss die Korrektur ihn verbessern.
  if (!gait!.timing) return assert.deepEqual(source.clips.map((c) => c.tracks.map((t) => [t.name, t.times, t.values])), before.map((c) => c.tracks.map((t) => [t.name, t.times, t.values])));
  assert.ok(now.slip < was.slip, JSON.stringify({ was, now }));
  assert.ok(gait!.change!.shift <= 0.015 && gait!.change!.lift <= 0.015 && gait!.change!.turn < 5, JSON.stringify(gait!.change));
  assert.deepEqual([walk.duration, walk.userData, walk.tracks.map((t) => t.name)], [old.duration, old.userData, old.tracks.map((t) => t.name)]);
  walk.tracks.forEach((t, i) => { if (!LEGS.includes(t.name)) assert.deepEqual([t.times, t.values], [old.tracks[i].times, old.tracks[i].values], t.name); });
  for (const name of LEGS) assert.ok(joltOf(walk, name) < Math.max(1, joltOf(old, name) * 1.4), `${name}: Ruck ${joltOf(walk, name).toFixed(2)} statt ${joltOf(old, name).toFixed(2)}`);
  source.clips.forEach((c, i) => { if (c.name !== "walk") assert.deepEqual(c.tracks.map((t) => t.values), before[i].tracks.map((t) => t.values), c.name); });
});

test("FA-E-35: Gegenprobe: Mit dem gelieferten Gang wird Cognitio rot, mit hingenommenem Rest bleibt eine Warnung", async () => {
  const id = "cognitio-gutta-professor", { delivery } = read(id), spec = figureSchema.parse({ ...delivery.figure, maxWidth: 1 }), found = await checkFigure(delivery.glb, spec, {}, { delivered: true }), slides = (list: string[]) => list.filter((e) => /„walk“: Fuß rutscht 4,9|„walk“: Fuß rutscht 4\.9/.test(e));
  assert.equal(slides(found.errors).length, 1, found.errors.join("\n"));
  const accepted = await checkFigure(delivery.glb, spec, {}, { delivered: true, changes: { gait: { accept: 0.05, why: "Probe" } } });
  assert.deepEqual([slides(accepted.errors).length, slides(accepted.warnings).length], [0, 1]);
});

test("FA-E-35: Zeiten von Hand gelten. Gelingt damit keine Korrektur, bleibt der gelieferte Gang mit seinem Rest", async () => {
  const { delivery } = read("cognitio-gutta-professor"), source = await readFigure(delivery.glb);
  const hand = readChanges(new TextEncoder().encode(JSON.stringify({ schemaVersion: 1, gait: { timing: { release: 0.55 }, why: "Probe" } }))), plan = await planFigure(delivery, hand);
  assert.equal(plan.gait!.timing!.release, 0.55);
  const late = searchGait(source, { release: 0.65 });
  assert.equal(late.clip, walkIn(source.clips));
  assert.ok(late.timing === undefined && late.after.slip > 0.04, JSON.stringify(late.after));
});

test("FA-E-35: Domus: Der Besen steckt nicht mehr im Boden, nur seine Lage in der Faust ändert sich", async () => {
  const { delivery, changes } = read("domus-lignum-hausmeister"), { source, lifts } = await planFigure(delivery, changes), before = (await readFigure(delivery.glb)).clips, figure = await loadFigure(delivery.glb);
  const deepest = () => Math.max(...figure.clips.flatMap((c) => Array.from({ length: 20 }, (_, i) => -figure.points(c.name, (c.duration * i) / 20).reduce((m, v, k) => (k % 3 === 1 ? Math.min(m, v) : m), Infinity))));
  assert.ok(deepest() > 0.05, "in der Lieferung steckt er im Boden");
  assert.deepEqual(lifts.map((l) => l.clip).sort(), ["idle", "reach", "talk", "umdrehen", "winken"]);
  source.clips.forEach((c, i) => c.tracks.forEach((t, k) => { if (c.name !== "walk" && t.name !== "prop_r.position") assert.deepEqual(t.values, before[i].tracks[k].values, `${c.name}: ${t.name}`); }));
  figure.clips.splice(0, Infinity, ...source.clips);
  assert.ok(deepest() < 0.003, `${(deepest() * 1000).toFixed(1)} mm`);
  await assert.rejects(planFigure(delivery, { ...changes, props: { prop_r: { max: 0.02, why: "Probe" } } }), /figure\.prop-lift/);
  await assert.rejects(planFigure(delivery, { ...changes, props: { prop_l: { max: 0.02, why: "Probe" } } }), /figure\.override-unused/);
});
