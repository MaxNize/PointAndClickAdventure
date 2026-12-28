import assert from "node:assert/strict";
import test from "node:test";
import type { BufferGeometry } from "three";
import { bevelBox, extrude, lathe, tube } from "./geom.ts";
import { csg, toManifold } from "./manifold.ts";
import { paintAO } from "./ao.ts";
import { createKit } from "./index.ts";
import { paintColor, paintWear } from "./paint.ts";
import { refine } from "./refine.ts";
import { place } from "./solid.ts";
import { text7 } from "./text7.ts";

const box = (g: BufferGeometry) => { g.computeBoundingBox(); return g.boundingBox!.max.clone().sub(g.boundingBox!.min).toArray().map((v) => Math.round(v * 1e4) / 1e4); };
/** Geschlossen, nach außen gerichtet, Normalen Länge 1. Gibt den Rauminhalt zurück. */
function sound(g: BufferGeometry): number {
  const body = toManifold(g), volume = body.volume(), n = g.attributes.normal;
  body.delete();
  assert.ok(volume > 0, "Körper ist umgestülpt");
  for (let i = 0; i < n.count; i++) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-4);
  return volume;
}
const near = (a: number, b: number, part = 0.02) => assert.ok(Math.abs(a - b) <= part * b, `${a} statt ${b}`);

test("FA-E-32: Kasten: geschlossen, Maße stimmen, ebene Flächen bleiben eben", () => {
  const g = bevelBox(1, 0.5, 0.2);
  near(sound(g), 0.1);
  assert.deepEqual(box(g), [1, 0.5, 0.2]);
  const p = g.attributes.position, n = g.attributes.normal;
  let flat = 0;
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getX(i)) < 0.49 && Math.abs(p.getY(i)) < 0.24) { assert.ok(Math.abs(n.getZ(i)) > 0.9999); flat++; }
  assert.ok(flat >= 8);
  near(sound(bevelBox(0.05, 0.05, 0.05)), 0.05 ** 3, 0.03);
  assert.equal(bevelBox(1, 1, 1, { bevel: 0 }).index!.count / 3, 12);
});

test("FA-E-32: Drehkörper: voll und als Ring", () => {
  near(sound(lathe([[0, 0], [0.3, 0], [0.3, 0.5], [0, 0.5]], { segments: 64 })), Math.PI * 0.09 * 0.5);
  near(sound(lathe([[0.2, 0], [0.3, 0], [0.3, 0.1], [0.2, 0.1]], { segments: 64 })), Math.PI * 0.05 * 0.1);
});

test("FA-E-32: Umriss ziehen: Ecken nach innen, Loch, schmaler Steg", () => {
  near(sound(extrude([[0, 0], [0.3, 0], [0.3, 0.3], [0.1, 0.3], [0.1, 0.1], [0, 0.1]], { depth: 0.05 })), 0.07 * 0.05);
  const plate = extrude({ outline: [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]], holes: [[[0.1, 0.1], [-0.1, 0.1], [-0.1, -0.1], [0.1, -0.1]]] }, { depth: 0.05 });
  near(sound(plate), 0.32 * 0.05);
  assert.deepEqual(box(plate), [0.6, 0.6, 0.05]);
  sound(extrude([[0, 0], [0.3, 0], [0.3, 0.004], [0, 0.004]], { depth: 0.02, bevel: 0.003 }));
});

test("FA-E-32: Rohr: offen, geschlossen, eigener Querschnitt", () => {
  near(sound(tube([[0, 0, 0], [0, 1, 0], [1, 1, 0]], 0.03, { bend: 0.1, radial: 24 })), Math.PI * 0.0009 * 1.957);
  sound(tube([[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0.3]], 0.03, { bend: 0.1, closed: true }));
  sound(tube([[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], 0, { bend: 0.1, closed: true, profile: [[-0.03, -0.004], [0.03, -0.004], [0.03, 0.004], [-0.03, 0.004]], normal: [1, 0, 0] }));
});

test("FA-E-32: Schrift: jedes Zeichen ist geschlossen, unbekannte sind ein Fehler", () => {
  const width = (t: string) => box(text7(t, { height: 0.1 }))[0];
  for (const c of "ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÜß0123456789.,:!?-–+=/&()→×%'") assert.ok(text7(c, { height: 0.1 }).index!.count > 30, c);
  assert.ok(width("ß") < width("SS") * 0.7);
  assert.throws(() => text7("#", { height: 0.1 }), /kennt das Zeichen/);
});

test("FA-E-32: csg: Ergebnis ist geschlossen und ohne entartete Dreiecke", () => {
  const drill = lathe([[0, -1], [0.05, -1], [0.05, 1], [0, 1]]);
  const g = csg.cut(bevelBox(0.3, 0.1, 0.3), [drill, place(bevelBox(0.1, 0.05, 0.4), { at: [0.1, 0.04, 0] })]);
  assert.ok(sound(g) < 0.009);
  const p = g.attributes.position, idx = g.index!.array;
  for (let i = 0; i < idx.length; i += 3) assert.equal(new Set([idx[i], idx[i + 1], idx[i + 2]]).size, 3);
  assert.ok(p.count < 2000);
  assert.throws(() => csg.cut(g, []).attributes && csg.common([bevelBox(1, 1, 1), place(bevelBox(1, 1, 1), { at: [5, 0, 0] })]), /leer/);
});

const channel = (g: BufferGeometry, c: number, where: (p: number[]) => boolean) => {
  const p = g.attributes.position, values: number[] = [];
  for (let i = 0; i < p.count; i++) if (where([p.getX(i), p.getY(i), p.getZ(i)])) values.push(g.attributes.color.array[i * 4 + c]);
  assert.ok(values.length, "kein Punkt an der Stelle");
  return values.reduce((a, b) => a + b, 0) / values.length;
};

test("FA-E-32: Abnutzung sitzt auf der Fase, nicht auf der Fläche, Schmutz in der Kehle", () => {
  const g = paintWear(bevelBox(0.3, 0.3, 0.3), { amount: 1, variation: 0 });
  assert.ok(channel(g, 1, ([x, y, z]) => [x, y, z].filter((v) => Math.abs(v) > 0.1478).length >= 2) > 200);
  assert.ok(channel(g, 1, ([x, y]) => Math.abs(x) < 0.14 && Math.abs(y) < 0.14) < 10);
  const step = paintWear(extrude([[0, 0], [0.2, 0], [0.2, 0.1], [0.1, 0.1], [0.1, 0.2], [0, 0.2]], { depth: 0.1 }), { amount: 1, dirt: 1, variation: 0 });
  assert.ok(channel(step, 2, ([x, y]) => Math.abs(x - 0.1) < 0.001 && Math.abs(y - 0.1) < 0.001) > 100);
});

test("FA-E-32: Verdeckung: Kehle dunkel, freie Fläche hell, Boden dunkelt den Fuß, Teilung bleibt geschlossen", () => {
  const base = bevelBox(0.6, 0.05, 0.6), post = place(bevelBox(0.05, 0.5, 0.05), { at: [0, 0.2, 0] });
  const g = csg.union([base, post]), baked = paintAO(g, { distance: 0.2 });
  assert.ok(channel(baked, 0, ([x, y, z]) => Math.abs(y - 0.025) < 0.001 && Math.hypot(x, z) < 0.05) < 190);
  assert.ok(channel(baked, 0, ([, y]) => y > 0.449) > 240);
  assert.ok(channel(baked, 0, ([x, y, z]) => Math.abs(y - 0.025) < 0.001 && Math.hypot(x, z) > 0.35) > 235);
  assert.ok(baked.index!.count > g.index!.count, "keine Kante geteilt");
  sound(baked);
  sound(refine(bevelBox(0.4, 0.4, 0.4), 0.05));
});

test("FA-E-32: Gemalte Farbe: A ist ohne Angabe 1, mit occlusion die Verdeckung, mit rough die Rauheit der Stelle", () => {
  const box = () => bevelBox(1, 1, 1, { bevel: 0 }), all = () => true, left = ([x]: readonly number[]) => (x! < 0 ? 1 : 0);
  assert.equal(channel(paintColor(box(), "#262d3c"), 3, all), 255);
  assert.equal(channel(paintColor(box(), "#262d3c", { occlusion: 0 }), 3, all), 0);
  assert.equal(channel(paintColor(box(), "#262d3c", { rough: 0.2 }), 3, all), 51);
  const two = paintColor(paintColor(box(), "#262d3c", { rough: 0 }), "#262d3c", { rough: 1, where: left });
  assert.deepEqual([channel(two, 3, ([x]) => x! < 0), channel(two, 3, ([x]) => x! > 0), channel(two, 0, all)], [255, 0, 0x26]);
  assert.throws(() => paintColor(box(), "#262d3c", { occlusion: 1, rough: 1 }), /nie beides/);
});

test("FA-E-32: Ohne Farbe bricht der Bau ab und nennt das Material, das sie braucht", () => {
  const { kit } = createKit("probe");
  for (const name of ["bild", "bild-fels"] as const) assert.throws(() => kit.mesh(bevelBox(1, 1, 1), name), new RegExp(`Material ${name} braucht seine Farbe`));
});
