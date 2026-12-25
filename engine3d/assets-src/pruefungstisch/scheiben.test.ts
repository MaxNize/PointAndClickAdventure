import assert from "node:assert/strict";
import test from "node:test";
import { bevelBox } from "../kit/geom.ts";
import { sliced } from "./scheiben.ts";

/** Rauminhalt und Oberfläche aus den Dreiecken. */
function measure(g: ReturnType<typeof bevelBox>) {
  const p = g.attributes.position!, index = g.index!.array, edges = new Map<string, number>(), at = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)] as const, name = (i: number) => at(i).map((v) => Math.round(v * 1e5)).join();
  let volume = 0;
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [at(index[i]!), at(index[i + 1]!), at(index[i + 2]!)];
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    for (let k = 0; k < 3; k++) { const x = name(index[i + k]!), y = name(index[i + ((k + 1) % 3)]!), key = x < y ? `${x}|${y}` : `${y}|${x}`; edges.set(key, (edges.get(key) ?? 0) + 1); }
  }
  return { volume, open: [...edges.values()].filter((n) => n % 2).length };
}

test("FA-E-33: Eine Leiste in Scheiben behält ihre Form, bleibt geschlossen und bekommt wenige Dreiecke", () => {
  const whole = bevelBox(2, 0.04, 0.15, { bevel: 0.006 }), cut = sliced(whole, 0.03), x = cut.attributes.position!;
  assert.ok(Math.abs(measure(cut).volume - measure(whole).volume) < 1e-8);
  assert.equal(measure(cut).open, 0);
  for (let i = 0; i < cut.index!.count; i += 3) { const at = [0, 1, 2].map((k) => x.getX(cut.index!.getX(i + k))); assert.ok(Math.max(...at) - Math.min(...at) < 0.0301, "Dreieck länger als eine Scheibe"); }
  assert.ok(cut.index!.count / 3 < 8000, `${cut.index!.count / 3} Dreiecke`);
});
