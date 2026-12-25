// Aussicht des Prüfungssaals: Alle Stände teilen sich ihre Ecken, und abends gehen nur Lichter an, keine aus.
import assert from "node:assert/strict";
import { test } from "node:test";
import { checkRing } from "../aussicht-korridor/testRing.ts";
import { buildAsset } from "../kit/export.ts";
import { createKit } from "../kit/index.ts";
import def from "./index.ts";
import { heightAt, hourName, HOURS, scaleAt, STONE } from "./painting.ts";
import { dawnOf, lamp } from "./scenery.ts";
import { view } from "./view.ts";

type Gltf = { nodes: { name?: string; children?: number[]; mesh?: number }[]; meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[] };
const read = (glb: Uint8Array): Gltf => { const view = new DataView(glb.buffer, glb.byteOffset); return JSON.parse(new TextDecoder().decode(glb.subarray(20, 20 + view.getUint32(12, true)))) as Gltf; };

test("FA-E-34: Die Landschaft liegt nur einmal in der Datei, je Stand kommen allein ihre Farben dazu", async () => {
  const { nodes, meshes } = read((await buildAsset(def)).glb), all = Array.from({ length: HOURS }, (_, hour) => {
    const part = nodes.find((n) => n.name === `part:${hourName(hour)}`)!, picture = part.children!.map((i) => nodes[i]!).find((n) => n.name === `landschaft-${hour}`)!;
    return meshes[picture.mesh!]!.primitives[0]!;
  });
  for (const key of ["POSITION", "NORMAL", "TEXCOORD_0"]) assert.equal(new Set(all.map((p) => p.attributes[key])).size, 1, key);
  assert.equal(new Set(all.map((p) => p.indices)).size, 1);
  assert.equal(new Set(all.map((p) => p.attributes.COLOR_0)).size, HOURS);
});

test("FA-E-34: Ein Licht der Stadt, das einmal brennt, bleibt an. Bei Sonne brennen wenige, am Abend höchstens gut jedes dritte", () => {
  const on = Array.from({ length: HOURS }, (_, hour) => Array.from({ length: 1000 }, (_u, i) => dawnOf(i / 1000)).filter((from) => from <= hour).length);
  assert.ok(on[0]! > 20 && on[0]! < 80 && on[HOURS - 1]! < 400, on.join());
  on.slice(1).forEach((n, i) => assert.ok(n > on[i]!, `Stand ${i + 1}: ${on.join()}`));
  const [red] = lamp(4, 1, 0)(4), [before] = lamp(4, 1, 0)(3);
  assert.ok(red > 200 && before < 60);
});

test("FA-E-40: Durch das große Fenster umfasst der Ring das Incendium, und der Stein ragt weit darüber hinaus", () => {
  const { hours: [day] } = view(createKit("fenster-saal").kit);
  checkRing(day!, STONE, (x, y, z) => { const depth = Math.hypot(x, z), k = scaleAt(-depth); return { x: (Math.atan2(x, -z) * depth) / k, y: (y - heightAt(0, -depth)) / k, depth }; });
});
