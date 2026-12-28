// Leiter, Vordergrund und Buch der Bibliothek: Laufweg und Blick auf das Pult bleiben frei, die Schrift im Buch bleibt fein.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { Box3, type Material, type Mesh, type Object3D } from "three";
import { RACK } from "../../assets-src/bibliothek-huelle/measures.ts";
import { LADDER, RAIL } from "../../assets-src/bibliothek-leiter/index.ts";
import { block, LINES } from "../../assets-src/bibliothek-pult/book.ts";
import { createKit } from "../../assets-src/kit/index.ts";
import type { AssetDef } from "../../assets-src/kit/types.ts";
import { ROOT } from "../../tools/lib/alias.mjs";

const PLACED: { id: string; at: [number, number] }[] = JSON.parse(readFileSync(`${ROOT}kapitel1/world3d/bibliothek/base.json`, "utf8")).assets;
const build = async (id: string): Promise<Object3D> => ((await import(`../../assets-src/${id}/index.ts`)) as { default: AssetDef }).default.build(createKit(id).kit);

test("FA-E-40: Die Leiter endet zwei Böden zu tief und bleibt vor den Regalen, der Laufweg ist frei", async () => {
  const top = LADDER.high + 0.05;
  assert.equal(RACK.levels.filter((y) => y > top).length, 2);
  assert.ok(RAIL.y < RACK.levels[7] && RAIL.y > RACK.levels[7] - RACK.board, "Schiene vor der Brettkante");
  const { at } = PLACED.find((a) => a.id === "bibliothek-leiter")!, { max } = new Box3().setFromObject(await build("bibliothek-leiter"));
  assert.ok(at[1] / 200 + max.z <= 0.62, `${at[1] / 200 + max.z} m vor der Wand`);
});

test("FA-E-40: Der Vordergrund lässt Laufweg und Blick auf das Pult frei und ist höchstens 1 m hoch", async () => {
  const front = PLACED.filter((a) => /^(buecher-boden|bibliothek-lesetisch)/.test(a.id));
  assert.equal(front.length, 4);
  for (const { id, at } of front) {
    const { min, max } = new Box3().setFromObject(await build(id)), x = at[0] / 200, z = at[1] / 200;
    assert.ok(max.y <= 1, `${id}: ${max.y} hoch`);
    assert.ok(z + min.z >= 5.9, `${id} steht im Laufweg`);
    assert.ok(x + max.x <= 3 || x + min.x >= 7, `${id} steht vor dem Pult`);
  }
});

test("FA-E-41: Die Zeilen im Buch sind feiner als 3 mm und malen sich wie das Papier, ohne Raumlicht", () => {
  const print = block(createKit("bibliothek-pult").kit)[1] as Mesh;
  assert.equal((print.material as Material).name, "mat:bild");
  const p = print.geometry.attributes.position!, index = print.geometry.index!.array, deep: number[] = [];
  for (let i = 0; i < index.length; i += 3) { const z = [0, 1, 2].map((k) => p.getZ(index[i + k]!)); deep.push(Math.max(...z) - Math.min(...z)); }
  assert.ok(deep.filter((d) => d < 0.003).length > deep.length * 0.9 && LINES > 20);
});
