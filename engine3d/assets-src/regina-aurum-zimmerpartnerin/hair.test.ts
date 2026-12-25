// Reginas langes Haar in Bewegung (FA-E-35): Es fällt im Bogen, ohne Knick, und hängt ruhig, sobald die Figur erscheint. Gerechnet
// wird mit Schwungketten wie im Spiel, am ungekürzten Haar.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Matrix4, Vector3 } from "three";
import { createCharacterRig, figureSchema } from "../../src/world/characterRig.ts";
import { withHairChains } from "../kit/figur/hairFall.ts";
import { readAdopted } from "../kit/import/delivery.ts";
import { planFigure } from "../kit/import/figure.ts";
import { buildHair, CHAINS } from "./hair.ts";
import { withLamp } from "./loeschen.ts";

const ID = "regina-aurum-zimmerpartnerin", DT = 1 / 60, /** Länge eines Stücks in Metern */ PIECE = 0.02;
const { delivery, changes } = readAdopted(ID, new URL("./", import.meta.url)), source = withHairChains((await planFigure(delivery, changes, withLamp)).source, CHAINS), { root, bones, inverses, clips } = source;
const hair = buildHair([1, 1, 1], (name) => bones.findIndex((b) => b.name === name)), second = hair.second!;
/** Schnitte je Strähne von der Wurzel zur Spitze, je Schnitt seine Punkte */
const strands = (() => {
  const all = new Map<number, Map<number, number[]>>();
  for (let i = 0; i < second.length / 2; i++) { const t = second[i * 2]!, id = second[i * 2 + 1]!, one = all.get(id) ?? all.set(id, new Map()).get(id)!; (one.get(t) ?? one.set(t, []).get(t)!).push(i); }
  return [...all.values()].map((one) => [...one].sort(([a], [b]) => a - b).map(([, points]) => points));
})();
const rig = createCharacterRig(root, clips, figureSchema.parse(JSON.parse(fs.readFileSync(new URL(`../../world3d/figuren/${ID}.json`, import.meta.url), "utf8"))));
const v = new Vector3();
/** Mittellinie jeder Strähne in der jetzigen Haltung */
function lines(): Vector3[][] {
  root.updateMatrixWorld(true);
  const place = bones.map((b, i) => new Matrix4().multiplyMatrices(b.matrixWorld, inverses[i]!));
  const at = (i: number, out: Vector3) => { for (let k = 0; k < 4; k++) { const w = hair.weight[i * 4 + k]!; if (w) out.addScaledVector(v.fromArray(hair.position, i * 3).applyMatrix4(place[hair.joint[i * 4 + k]!]!), w); } return out; };
  return strands.map((one) => one.map((points) => points.reduce((sum, i) => at(i, sum), new Vector3()).divideScalar(points.length)));
}
/** Größter Winkel in Grad zwischen benachbarten Stücken einer Linie */
function kink(line: readonly Vector3[]): number {
  const even = [line[0]!];
  for (let k = 1, left = PIECE; k < line.length; k++) { let a = line[k - 1]!, d = a.distanceTo(line[k]!); while (d >= left) { a = a.clone().lerp(line[k]!, left / d); even.push(a); d = a.distanceTo(line[k]!); left = PIECE; } left -= d; }
  const ways = even.slice(1).map((p, k) => p.clone().sub(even[k]!));
  return (Math.max(0, ...ways.slice(1).map((w, k) => w.angleTo(ways[k]!))) * 180) / Math.PI;
}
/** Größter Knick je Strähne über den ganzen Clip, die größten zuerst. Vorher geht sie einen Schritt, danach steht sie. */
function kinks(clip: string): number[] {
  const { duration, userData } = clips.find((c) => c.name === "walk")!, speed = (userData.stride as number) / duration, most = strands.map(() => 0);
  const run = (seconds: number, moving: boolean) => { for (let f = 0; f < seconds / DT; f++) { if (moving) root.position.z += speed * DT; rig.update(DT); if (f % 5 === 0) lines().forEach((line, i) => { most[i] = Math.max(most[i]!, kink(line)); }); } };
  rig.play("walk", { fade: 0 }); rig.settle(); run(duration, true);
  if (clip === "walk") run(duration, true); else { rig.play(clip, { once: true }); run(clips.find((c) => c.name === clip)!.duration, false); }
  rig.play("idle"); run(0.8, false);
  return most.sort((a, b) => b - a);
}

for (const clip of ["lampe-loeschen", "walk"]) test(`FA-E-35: Reginas Haar knickt in „${clip}“ nirgends um, je 2 cm höchstens 50 Grad`, () => {
  const all = kinks(clip), middle = all[Math.floor(all.length / 2)]!;
  assert.ok(all[0]! < 50, `größter Winkel ${all[0]!.toFixed(0)}°`);
  assert.ok(middle < 28, `mittlere Strähne ${middle.toFixed(0)}°`);
});

test("FA-E-35: Nach einem Ortswechsel hängt Reginas Haar sofort ruhig", () => {
  rig.play("idle", { fade: 0, restart: true }); rig.settle(); rig.update(DT);
  const start = lines();
  for (let f = 0; f < 30; f++) { rig.update(DT); if (f % 3 === 0) lines().forEach((line, i) => { const far = line.at(-1)!.distanceTo(start[i]!.at(-1)!); assert.ok(far < 0.03, `Eine Spitze springt ${(far * 100).toFixed(0)} cm weit`); }); }
});

test("FA-E-35: Jede Strähne teilt sich höchstens auf vier Gelenke auf, und keine hängt an der Brust", () => {
  const chest = bones.findIndex((b) => b.name === "chest");
  for (let i = 0; i < hair.joint.length; i++) assert.ok(!(hair.joint[i] === chest && hair.weight[i]! > 0));
  for (let i = 0; i < hair.weight.length; i += 4) assert.ok(Math.abs(hair.weight.subarray(i, i + 4).reduce((s, w) => s + w, 0) - 1) < 1e-5);
});
