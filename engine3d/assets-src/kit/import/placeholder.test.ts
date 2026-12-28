// Platzhalter in anderer Größe: Netz, Skelett und Bindung schrumpfen gemeinsam, sonst zerreißt die Figur beim ersten Schritt.
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { Matrix4, Vector3 } from "three";
import { createKit } from "../index.ts";
import { readAdopted } from "./delivery.ts";
import { planFigure } from "./figure.ts";
import { placeholderFigure, resized } from "./placeholder.ts";

const plan = async () => { const { delivery, changes } = readAdopted("unbekannte-person", new URL("../../unbekannte-person/", import.meta.url), "normal"); return (await planFigure(delivery, changes)).source; };
const tallest = (source: Awaited<ReturnType<typeof plan>>) => Math.max(...[...source.parts.values()].map((p) => p.position.reduce((most, v, i) => (i % 3 === 1 ? Math.max(most, v) : most), 0)));

test("FA-E-41: Ein Platzhalter in Kindergröße ist überall gleich verkleinert, auch in Bindung und Schritten", async () => {
  const big = await plan(), small = resized(await plan(), 0.7), at = new Vector3(), walk = (s: typeof big) => s.clips.find((c) => c.name === "walk")!;
  assert.ok(Math.abs(tallest(small) / tallest(big) - 0.7) < 1e-4);
  assert.ok(Math.abs((walk(small).userData.stride as number) / (walk(big).userData.stride as number) - 0.7) < 1e-6);
  // In der Bindehaltung heben sich Gelenk und Umkehrung weiter auf: Kein Punkt wandert.
  small.root.updateMatrixWorld(true); big.root.updateMatrixWorld(true);
  small.bones.forEach((bone, i) => {
    const was = new Vector3(0.3, 1, 0.1).applyMatrix4(new Matrix4().multiplyMatrices(big.bones[i]!.matrixWorld, big.inverses[i]!)).multiplyScalar(0.7);
    at.set(0.21, 0.7, 0.07).applyMatrix4(new Matrix4().multiplyMatrices(bone.matrixWorld, small.inverses[i]!));
    assert.ok(at.distanceTo(was) < 1e-4, `${bone.name}: ${at.distanceTo(was).toFixed(4)} m`);
  });
});

test("FA-E-35: Mit `stoff` nennt jedes Netz des Platzhalters die Familie, nur das leuchtende der Person behält seine Farbe", async () => {
  const fabrics = async (options?: { stoff: string }) => {
    const def = await placeholderFigure("probe", options), out: [string, unknown][] = [];
    (await def.build(createKit("probe").kit)).traverse((o) => { if (o.userData.dark !== undefined) out.push([o.name, o.userData.stoff]); });
    return out;
  };
  const dressed = await fabrics({ stoff: "umriss" });
  assert.deepEqual(dressed.filter(([, stoff]) => stoff !== "umriss"), [["material", undefined]]);
  assert.ok(dressed.length > 4);
  assert.ok((await fabrics()).every(([, stoff]) => stoff === undefined), "ohne Angabe bleibt der Platzhalter, wie er war");
});

// Liest nur die Aufrufe: Jeden Platzhalter zu bauen, dauert Minuten. Was `stoff` am Modell bewirkt, prüft der Test darüber.
test("FA-E-35: Kein Platzhalter bleibt flach braun, jeder Aufruf nennt die Familie des dunklen Umrisses", () => {
  const root = new URL("../../", import.meta.url), read = (id: string) => new URL(`${id}/index.ts`, root);
  const calls = fs.readdirSync(root).filter((id) => fs.existsSync(read(id))).flatMap((id) => (fs.readFileSync(read(id), "utf8").match(/^export default .*placeholderFigure\(.*$/gm) ?? []).map((line) => [id, line] as const));
  assert.ok(calls.length > 0);
  assert.deepEqual(calls.filter(([, line]) => !line.includes('stoff: "umriss"')).map(([id]) => id), []);
});
