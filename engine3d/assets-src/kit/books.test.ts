// Bücher-Bausatz: Dreiecke je Stufe, dicht eingeräumte Bretter, gleiche Saat gleiche Reihe.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3 } from "three";
import { BOOK_LIMIT, bookRow, COVERS, type Grade, rowPlan, type RowSpec, setDown, volume } from "./books.ts";
import { createKit } from "./index.ts";
import { triangles } from "./solid.ts";
import type { Goods } from "./stores.ts";

const { kit } = createKit("probe"), GRADES = Object.keys(BOOK_LIMIT) as Grade[];
const ROW: RowSpec = { seed: "reihe", room: [1.08, 0.38, 0.3], covers: COVERS.store, titles: 1, title: "papier" };
const count = (g: Goods) => Object.values(g).flat().reduce((n, part) => n + triangles(part), 0);
const boxOf = (g: Goods) => Object.values(g).flat().reduce((box, part) => { part.computeBoundingBox(); return box.union(part.boundingBox!); }, new Box3());

test("FA-E-40 Jede Stufe hält ihre Dreiecke je Buch ein, die gröbere braucht weniger", () => {
  const each = GRADES.map((grade) => count(volume(kit, { size: [0.04, 0.3, 0.2], cover: COVERS.store[0], title: "papier" }, grade)));
  each.forEach((n, i) => assert.ok(n > 0 && n <= BOOK_LIMIT[GRADES[i]!], `${GRADES[i]}: ${n}`));
  assert.ok(each[0]! > each[1]! && each[1]! > each[2]!);
});

test("FA-E-40 Der Rücken zeigt nach vorn, stehend und liegend", () => {
  for (const flat of [false, true]) for (const grade of GRADES) {
    const goods = setDown(kit, { size: [0.04, 0.3, 0.2], cover: COVERS.store[0], at: [0, 0, 0], flat }, grade), front = goods.leder![0]!.attributes, n = front.normal!, p = front.position!;
    const facing = Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getZ(i) > 0.095);
    assert.ok(facing.length > 0 && facing.some((i) => n.getZ(i) > 0.8), `${grade} ${flat}`);
    const { min, max } = boxOf(goods);
    assert.ok(min.y > -0.004, `${grade} ${flat}: steckt im Brett`);
    assert.ok(Math.abs(max.x - min.x - (flat ? 0.3 : 0.04)) < 0.008);
  }
});

test("FA-E-40 Ein Brett ist voll, nichts ragt über Brett, Seiten oder Vorderkante hinaus", () => {
  const [wide, clear, deep] = ROW.room;
  for (let i = 0; i < 40; i++) {
    const spec = { ...ROW, seed: `reihe-${i}` }, books = rowPlan(kit.rng(spec.seed), spec), { min, max } = boxOf(bookRow(kit, spec, "far"));
    assert.ok(books.length >= 14, `nur ${books.length} Bücher`);
    assert.ok(min.x > -wide / 2 - 0.02 && max.x < wide / 2 + 0.02, `${spec.seed}: ${min.x} bis ${max.x}`);
    assert.ok(min.y > -0.004 && max.y < clear && max.z < deep / 2 && min.z > -deep / 2, `${spec.seed}: ${min.y} bis ${max.y} hoch, ${min.z} bis ${max.z}`);
  }
});

test("FA-E-40 Gleiche Saat, gleiche Reihe, andere Saat, andere Reihe", () => {
  const plan = (seed: string) => JSON.stringify(rowPlan(kit.rng(seed), ROW));
  assert.equal(plan("a"), plan("a"));
  assert.notEqual(plan("a"), plan("b"));
});
