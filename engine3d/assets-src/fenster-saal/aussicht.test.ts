// Aussicht des Prüfungssaals: Alle Stände teilen sich ihre Ecken, und abends gehen nur Lichter an, keine aus.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRing } from "../aussicht-korridor/testRing.ts";
import { buildAsset } from "../kit/export.ts";
import { createKit } from "../kit/index.ts";
import def from "./index.ts";
import { heightAt, HOURS, scaleAt, SHOWN, STONE } from "./painting.ts";
import { dawnOf, lamp, lightOf } from "./scenery.ts";
import { view } from "./view.ts";

type Gltf = { nodes: { name?: string; children?: number[]; mesh?: number }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[] };
const read = (glb: Uint8Array): Gltf => { const view = new DataView(glb.buffer, glb.byteOffset); return JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + view.getUint32(12, true)))) as Gltf; };

test("FA-E-34: Die Landschaft liegt nur einmal in der Datei, je Stand kommen allein ihre Farben dazu", async () => {
  const { nodes, meshes } = read((await buildAsset(def)).glb), pictures = nodes.filter((n) => n.name?.startsWith("landschaft-")), all = pictures.map((n) => meshes[n.mesh!]!.primitives[0]!);
  assert.deepEqual(pictures.map((n) => n.name!).sort(), Object.entries(SHOWN).flatMap(([world, hours]) => hours.map((hour) => `landschaft-${hour}-${world}`)).sort());
  for (const key of ["POSITION", "NORMAL", "TEXCOORD_0"]) assert.equal(new Set(all.map((p) => p.attributes[key])).size, 1, key);
  assert.equal(new Set(all.map((p) => p.indices)).size, 1);
  assert.equal(new Set(all.map((p) => p.attributes.COLOR_0)).size, all.length);
});

test("FA-E-34: Ein Licht der Stadt, das einmal brennt, bleibt an. Bei Sonne brennen wenige, am Abend höchstens gut jedes dritte", () => {
  const on = Array.from({ length: HOURS }, (_, hour) => Array.from({ length: 1000 }, (_u, i) => dawnOf(i / 1000)).filter((from) => from <= hour).length);
  assert.ok(on[0]! > 20 && on[0]! < 80 && on[HOURS - 1]! < 400, on.join());
  on.slice(1).forEach((n, i) => assert.ok(n > on[i]!, `Stand ${i + 1}: ${on.join()}`));
  for (const world of ["nigredo", "albedo"] as const) {
    const [red] = lamp(4, 1, 0)(lightOf(world, 4)), [before] = lamp(4, 1, 0)(lightOf(world, 3));
    assert.ok(red > 200 && before < 60, world);
  }
});

test("FA-E-40: Durch das große Fenster umfasst der Ring das Incendium, und der Stein ragt weit darüber hinaus", () => {
  const { paintings: [day] } = view(createKit("fenster-saal").kit, [lightOf("nigredo", 0)]);
  checkRing(day!, STONE, (x, y, z) => { const depth = Math.hypot(x, z), k = scaleAt(-depth); return { x: (Math.atan2(x, -z) * depth) / k, y: (y - heightAt(0, -depth)) / k, depth }; });
});
