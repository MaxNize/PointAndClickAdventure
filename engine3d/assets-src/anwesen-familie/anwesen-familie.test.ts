import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { CANVAS } from "../anwesen-portraets/sitter.ts";
import { createKit } from "../kit/index.ts";
import { coat, heights, SEAT } from "./body.ts";
import { GUESTS } from "./index.ts";

type Grey = { box: number[]; at: number[] };
const { assets } = JSON.parse(fs.readFileSync(new URL("../../kapitel2/world3d/anwesen/base.json", import.meta.url), "utf8")) as { assets: { id: string; grey?: Grey[] }[] };
const greyOf = (id: string) => assets.find((a) => a.id === id)!.grey!;

test("FA-E-32: Die Tischgesellschaft sitzt, wo die Tests des Raums ihre Köpfe suchen", () => {
  const heads = greyOf("anwesen-familie").filter(({ box }) => box[1] === 0.23).map(({ box, at }) => ({ x: at[0]!, top: Math.round((at[1]! + box[1]! / 2) * 100) / 100 }));
  assert.deepEqual([...GUESTS].sort((a, b) => a.x - b.x), heads.sort((a, b) => a.x - b.x));
  for (const { top } of GUESTS) { const { ears, chin, shoulder } = heights(top); assert.ok(shoulder < chin && chin < ears && shoulder > SEAT + 0.4, `${top} m: ${shoulder}`); }
});

test("FA-E-32: Der Rock der Tischgesellschaft ist auch auf der flachen Schulter ein geschlossenes Netz", () => {
  const g = coat(createKit("anwesen-familie").kit, 1.27, 4000), { position } = g.attributes, index = g.index!.array, edges = new Map<string, number>();
  const key = (i: number) => [0, 1, 2].map((k) => Math.round(position!.array[i * 3 + k]! * 1e5)).join();
  for (let i = 0; i < index.length; i++) { const next = i % 3 === 2 ? i - 2 : i + 1, name = [key(index[i]!), key(index[next]!)].sort().join("|"); edges.set(name, (edges.get(name) ?? 0) + 1); }
  assert.deepEqual([...edges].filter(([, n]) => n !== 2).slice(0, 3), []);
});

test("FA-E-32: Fünf Porträts passen in ihre Rahmen", () => {
  const canvases = greyOf("anwesen-portraets").slice(1);
  assert.equal(canvases.length, 5);
  for (const { box } of canvases) assert.ok(Math.abs(box[0]! - CANVAS.w) < 0.02 && box[1]! <= CANVAS.h, box.join(" × "));
});
