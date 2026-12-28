import assert from "node:assert/strict";
import { test } from "node:test";
import { float } from "three/tsl";
import type { Node } from "three/webgpu";
import { evalNode } from "../../tools/lib/evalNode.ts";
import { createLibrary } from "./library.ts";
import { FIGURE_COLORS, FIGURE_GLOW, MATERIAL_NAMES } from "./names.ts";
import { noiseTextures } from "./noise.ts";
import type { RoomMaterial } from "./roomMaterial.ts";
import { bedOf, coverOf, grainOf, heapOf, isSnowy, patternAt, SNOWY } from "./settled.ts";
import type { F } from "./surface.ts";

const f = (x: number) => float(x) as unknown as F, value = (node: Node) => evalNode(node)[0]!;
/** Höhen aus dem Rauschen, wie sie im Bild vorkommen: Flecken und Krümel an verschiedenen Stellen */
const heights = (() => { const { data } = noiseTextures().relief.image as unknown as { data: Uint8Array }; return Array.from({ length: 1500 }, (_, i) => [data[((i * 7919) % 262144) * 4 + 3]! / 255, data[((i * 104729 + 31) % 262144) * 4 + 3]! / 255] as const); })();
/** Anteil der Fläche unter Schnee. `bed`: 1 waagerecht und frei, 0 steil oder verdeckt */
const share = (amount: number, bed = 1) => heights.reduce((sum, [patch, crumb]) => sum + value(coverOf(heapOf(f(bed), grainOf(f(patch), f(crumb), f(1)), f(amount)), f(bed), f(crumb), f(1), f(amount))), 0) / heights.length;

test("FA-E-32: Schnee liegt gesprenkelt: ohne Menge keiner, bei halber höchstens 60 % der freien Oberseiten, nie auf steilen oder verdeckten", () => {
  assert.equal(share(0), 0);
  const steps = [0.05, 0.3, 0.5, 0.8].map((a) => share(a));
  steps.reduce((before, now) => { assert.ok(now > before, steps.join(" ")); return now; }, 0);
  assert.ok(steps[0]! < 0.03 && steps[2]! > 0.45 && steps[2]! <= 0.6 && steps[3]! > 0.9, steps.map((s) => s.toFixed(2)).join(" "));
  const bed = (rest: number, now: number, ao: number) => value(bedOf(f(rest), f(now), f(ao)));
  assert.equal(bed(1, 1, 1), 1);
  for (const [why, b] of Object.entries({ "seitlich in Bindehaltung": bed(0.2, 1, 1), "seitlich im Bild": bed(1, 0, 1), "unter dem Kragen": bed(1, 1, 0.2) })) { assert.equal(b, 0, why); assert.equal(share(1, b), 0, why); }
});

test("FA-E-32: Das Muster des Schnees hängt an der Figur in Bindehaltung, nicht an ihrem Ort in der Welt", () => {
  const seen = new Set<Node>(), visit = (n: Node) => { if (!seen.has(n)) { seen.add(n); for (const child of n.getChildren()) visit(child as Node); } };
  visit(patternAt(5));
  const names = [...seen].map((n) => { const { type, _attributeName: name = "", scope = "" } = n as unknown as { type: string; _attributeName?: string; scope?: string }; return `${type} ${name}${scope}`; });
  assert.ok(names.some((n) => n.endsWith(" position")), names.join(", "));
  assert.deepEqual(names.filter((n) => /ModelNode|Object3D|Uniform/.test(n)), []);
});

test("FA-E-32: Gesicht, Haut, Schleier, Augen und Leuchtendes tragen nie Schnee, und kein gewöhnliches Material kennt ihn", () => {
  assert.deepEqual([...FIGURE_COLORS, FIGURE_GLOW, "leuchten-gold", "glas"].filter(isSnowy), ["figur-haar", "figur-stoff", "figur-leder"]);
  const library = createLibrary(), top = (m: unknown) => (m as RoomMaterial).top ?? null;
  for (const name of SNOWY) {
    const snowy = library.settled(name);
    assert.ok(top(snowy), name); assert.notEqual(snowy, library.get(name)); assert.equal(snowy, library.settled(name)); assert.equal(snowy.type, library.get(name).type);
  }
  assert.deepEqual(MATERIAL_NAMES.filter((name) => top(library.get(name)) !== null), []);
});
