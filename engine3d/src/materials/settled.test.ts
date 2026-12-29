import assert from "node:assert/strict";
import { test } from "node:test";
import { float } from "three/tsl";
import type { Node } from "three/webgpu";
import { evalNode } from "../../tools/lib/evalNode.ts";
import { createLibrary } from "./library.ts";
import { FIGURE_COLORS, FIGURE_GLOW, MATERIAL_NAMES } from "./names.ts";
import { noiseTextures } from "./noise.ts";
import type { RoomMaterial } from "./roomMaterial.ts";
import { bedOf, coverOf, grainOf, heapOf, isSnowy, patternAt, SNOWY, withRests } from "./settled.ts";
import type { F } from "./surface.ts";

const f = (x: number) => float(x) as unknown as F, value = (node: Node) => evalNode(node)[0]!;
/** Höhen aus dem Rauschen, wie sie im Bild vorkommen: Buchten und Krümel an verschiedenen Stellen */
const heights = (() => {
  const { detail, relief } = noiseTextures(), read = (t: typeof detail, i: number, c: number) => (t.image as unknown as { data: Uint8Array }).data[(i % 262144) * 4 + c]! / 255;
  return Array.from({ length: 700 }, (_, i) => [read(detail, i * 7919, 0), read(relief, i * 104729 + 31, 3), read(detail, i * 7919, 1)] as const);
})();
/** Anteil der Fläche unter Schnee. `bed`: 1 waagerecht und frei, 0 steil oder verdeckt */
const share = (amount: number, bed = 1) => heights.reduce((sum, [bay, crumb, spot]) => sum + value(coverOf(withRests(heapOf(f(bed), grainOf(f(bay), f(crumb), f(1)), f(amount)), f(spot), f(bed)), f(bed), f(amount))), 0) / heights.length;
/** Dasselbe über alle Neigungen einer Halbkugel, wie auf Mütze und Schultern */
const dome = (amount: number) => { const ups = Array.from({ length: 10 }, (_, i) => (i + 0.5) / 10); return ups.reduce((sum, up) => sum + share(amount, value(bedOf(f(up), f(up)))), 0) / ups.length; };

test("FA-E-32: Schnee liegt oben zusammenhängend und löst sich zum Hang hin auf, bei halber Menge deckt er höchstens 60 % einer Kuppe", () => {
  assert.equal(share(0), 0);
  const steps = [0.05, 0.3, 0.5, 0.8].map(dome), said = steps.map((s) => s.toFixed(2)).join(" ");
  steps.reduce((before, now) => { assert.ok(now > before, said); return now; }, 0);
  assert.ok(steps[0]! < 0.05 && steps[2]! > 0.3 && steps[2]! <= 0.6 && steps[3]! > steps[2]! + 0.1, said);
  // Sonst sähe es aus wie Flechten: Ganz oben darf bei halber Menge kaum etwas frei sein.
  assert.ok(share(0.5) > 0.97, share(0.5).toFixed(2));
  const slope = share(0.5, 0.55); assert.ok(slope > 0.1 && slope < 0.9, slope.toFixed(2));
});

test("FA-E-32: Auf steilen und verdeckten Flächen liegt auch bei voller Menge kein Schnee", () => {
  const bed = (rest: number, now: number) => value(bedOf(f(rest), f(now)));
  assert.equal(bed(1, 1), 1);
  assert.equal(bed(0.7, 0.25), bed(0.7, 0.8), "schwingt der Arm, bleibt der Fleck auf der Schulter gleich groß");
  for (const [why, b] of Object.entries({ "seitlich in Bindehaltung": bed(0.15, 1), "seitlich im Bild": bed(1, 0), "Unterseite": bed(1, -1) })) { assert.equal(b, 0, why); assert.equal(share(1, b), 0, why); }
  // Auch kein Schatten von Resten: Der beginnt bei einer Höhe von -0,25
  for (const amount of [0.5, 1]) for (const grain of [-0.4, 0.4]) assert.ok(value(withRests(heapOf(f(0), f(grain), f(amount)), f(0.85), f(0))) < -0.25, `${amount} ${grain}`);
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
