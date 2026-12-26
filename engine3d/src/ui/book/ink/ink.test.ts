// Tinte des Rezeptbuchs (FA-G-03, NF-W-01): Die Zeichnung entsteht aus dem gebauten Modell, die Zeiten laufen der Reihe nach.
import assert from "node:assert/strict";
import test from "node:test";
import { readBuilt } from "../../../world/testMeshes.ts";
import { inOrder, type Loose } from "./marks.ts";
import { drawVessel } from "./vessel.ts";

const FRAME = { w: 278, h: 330, table: 262 }, INK = { ink: "#000", paper: "#fff", fill: "#c60" };

test("FA-G-03: die Gefäße beider Rezepte sind verschieden, stehen im Rahmen und bekommen erst gefüllt ihre Flüssigkeit", async () => {
  const drawn = await Promise.all(["bindeleim", "klaerwasser"].map(async (id) => { const root = await readBuilt(id); return [false, true].map((full) => drawVessel(root, FRAME, INK, full)); }));
  for (const [empty, full] of drawn as [Loose[], Loose[]][]) {
    assert.ok(empty.length > 25, `nur ${empty.length} Striche`);
    assert.deepEqual([empty, full].map((list) => list.filter((m) => m.kind === "fill" && m.color === INK.fill).length), [0, 1]);
    for (const m of full) if (m.kind !== "word") for (const [x, y] of m.points) assert.ok(x > 24 && x < FRAME.w - 24 && y > 20 && y < FRAME.h - 24, `${x.toFixed(0)} ${y.toFixed(0)}`);
  }
  assert.notDeepEqual(drawn[0]![0], drawn[1]![0]);
});

test("FA-G-03: jeder Strich beginnt, wenn der vorige endet, und der letzte endet genau am Schluss", () => {
  const line = (n: number): Loose => ({ kind: "line", points: [[0, 0], [n, 0]], width: 1, color: "#000" }), marks = inOrder([line(10), line(200), line(40)], 0.2, 0.8);
  assert.equal(marks[0]!.from, 0.2);
  marks.forEach((m, i) => { assert.ok(m.to > m.from); if (i) assert.equal(m.from, marks[i - 1]!.to); });
  assert.ok(Math.abs(marks[2]!.to - 0.8) < 1e-9);
});
