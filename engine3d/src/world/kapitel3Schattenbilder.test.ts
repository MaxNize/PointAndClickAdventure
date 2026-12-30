// Die ausgearbeiteten Schattenbilder von Kapitel 3 ohne Browser: Jedes Bild hat seinen eigenen Aufbau, alles liegt auf der Fläche.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import { pathRings } from "../../tools/check/silhouette.ts";
import { blank, fillRings, type P } from "../../tools/schatten/mask.ts";
import type { EpilogLook } from "./epilogSchema.ts";

type Content = { pictures: Record<string, { figures: { figure: string; shades: { as: string }[] }[] }>; steps: { picture: string }[] };
type Picture = NonNullable<EpilogLook["pictures"]>[string];
type Part = { shape: string; at?: [number, number] | undefined; height: number; flip?: boolean | undefined };
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3", file), "utf8"));
const looks: Record<string, EpilogLook> = read("world3d/kellerraum/szenen.json").epilogs, end: EpilogLook = read("world3d/platz-abend/szenen.json").epilogs["schluss-a"];
/** Die Bilder eines Epilogs in der Reihenfolge, in der sie kommen, mit den Zuständen ihrer Figuren */
const orderOf = (id: string) => {
  const { pictures, steps }: Content = read(`content/epilogs/${id}.json`);
  return [...new Set(steps.map((s) => s.picture))].map((name) => ({ name, figures: Object.fromEntries(pictures[name]!.figures.map((f) => [f.figure, f.shades.map((s) => s.as)])) }));
};
/** Standlinie über dem unteren Rand der Fläche, als Teil der Höhe (docs/vertrag/schattenbild.md) */
const FLOOR = 0.12;

/** Wie weit ein Umriss an der Wand reicht: links, rechts, unten, oben. Griffe zählen mit, das rechnet eher zu weit. */
function extent(shape: string, at: [number, number], height: number, flip = false) {
  const values = [...shape.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]) * height), xs = values.filter((_, i) => i % 2 === 0).map((x) => at[0] + (flip ? -x : x)), ys = values.filter((_, i) => i % 2 === 1);
  return { left: Math.min(...xs), right: Math.max(...xs), low: at[1] + Math.min(...ys), top: at[1] + Math.max(...ys) };
}
/** Fehler einer Figur oder eines Teils der Kulisse. `rods`: Orte der Stäbe, nur bei Figuren */
function partErrors(look: EpilogLook, { shape, at, height, flip }: Part, rods?: number[]): string[] {
  if (!at) return ["hat keinen Platz"];
  const [width, tall] = look.size, { left, right, low, top } = extent(look.shapes[shape] as string, at, height, flip), errors: string[] = [];
  if (left < -width / 2 || right > width / 2) errors.push("ragt seitlich hinaus");
  if (low < -tall * FLOOR || top > tall * (1 - FLOOR)) errors.push("ragt oben oder unten hinaus");
  if (rods && !rods.some((x) => x > left && x < right)) errors.push("hat keinen Stab");
  return errors;
}
function errorsOf(look: EpilogLook, name: string, { set = [], figures = {} }: Picture, held = true): string[] {
  const rods = held ? set.filter(({ shape }) => shape.startsWith("stab")).map(({ at }) => at[0]) : undefined;
  return [
    ...set.flatMap((part) => partErrors(look, part).map((e) => `${name}: ${part.shape} ${e}`)),
    ...Object.entries(figures).flatMap(([figure, own]) => partErrors(look, { ...look.figures[figure]!, ...own }, rods).map((e) => `${name}: ${figure} ${e}`)),
  ];
}

/** Jedes Bild des Epilogs ist aufgebaut, nennt genau seine Figuren, und alles liegt auf der Fläche */
function checkPictures(id: string, look: EpilogLook, held: boolean): void {
  const order = orderOf(id);
  assert.deepEqual(Object.keys(look.pictures!).toSorted(), order.map((p) => p.name).toSorted(), id);
  for (const { name, figures } of order) {
    const picture = look.pictures![name]!;
    assert.deepEqual(Object.keys(picture.figures!).toSorted(), Object.keys(figures).toSorted(), `${id}/${name}`);
    assert.deepEqual(errorsOf(look, `${id}/${name}`, picture, held), []);
  }
}

test("FA-E-79: Jedes Schattenbild in kellerraum ist aufgebaut, nichts ragt über die Fläche, jede Figur hat einen Stab", () => {
  assert.equal(Object.keys(looks).length, 4);
  for (const [id, look] of Object.entries(looks)) checkPictures(id, look, true);
});

test("FA-E-79: Kein Schattenbild in kellerraum gleicht dem vorigen. Nur einmal bleibt der Aufbau stehen, und das Gold steigt", () => {
  const same: string[] = [];
  for (const [id, look] of Object.entries(looks)) for (const [i, now] of orderOf(id).entries()) {
    const before = orderOf(id)[i - 1];
    if (!before || JSON.stringify(look.pictures![before.name]) !== JSON.stringify(look.pictures![now.name])) continue;
    same.push(`${id}/${now.name}`);
    assert.deepEqual([Object.values(before.figures), Object.values(now.figures)], [[["filled"]], [["golden"]]], `${id}/${now.name}`);
  }
  assert.deepEqual(same, ["schattenbild-1/still"]);
});

/** Die Reihe: Diese zehn stehen in `schluss-a` nebeneinander. */
const ROW = ["honor", "dominae", "venia", "salus", "gloria", "fortuna", "semper", "plus", "placere", "regina"];
/** Umriss als Bild, 200 Punkte je Meter auf der ganzen Fläche */
function maskOf(look: EpilogLook, { shape, at, height, flip = false }: Part) {
  const [width, tall] = look.size, k = 200, mask = blank(width * k, tall * k);
  fillRings(mask, pathRings(look.shapes[shape] as string).map((ring) => ring.map(([x, y]): P => [(width / 2 + at![0] + (flip ? -x : x) * height) * k, (tall * (1 - FLOOR) - at![1] - y * height) * k])));
  return mask.data;
}
/** Wie viel der kleineren von zwei Figuren die andere berührt oder verdeckt, 0 bis 1 */
function covered(a: Uint8Array, b: Uint8Array): number {
  let both = 0, one = 0, two = 0;
  a.forEach((v, i) => { one += v; two += b[i]!; both += v & b[i]!; });
  return both / Math.min(one, two);
}

test("FA-E-79: Jedes Schattenbild in schluss-a ist aufgebaut, nichts ragt über die Fläche, es gibt keine Stäbe, und alles steht still", () => {
  checkPictures("schluss-a", end, false);
  assert.deepEqual([end.light!.ground, end.light!.still], [true, true]);
  assert.deepEqual(Object.keys(end.shapes).filter((s) => s.startsWith("stab")), []);
});

test("FA-E-79: schluss-a hat sieben Aufbauten, die Reihe steht in allen elf Bildern gleich", () => {
  const { row = [], other = [] } = Object.groupBy(orderOf("schluss-a").map((p) => p.name), (name) => (name.startsWith("reihe") ? "row" : "other")), look = (name: string) => JSON.stringify(end.pictures![name]);
  assert.equal(row.length, 11);
  assert.equal(new Set(row.map(look)).size, 1);
  assert.equal(new Set([row[0]!, ...other].map(look)).size, 7);
  // Kommt jemand ins Bild dazu, bleibt der Rest stehen
  const [before, after] = ["tore", "tore-vita"].map((name) => end.pictures![name]!);
  assert.deepEqual([after!.set, { ...after!.figures, vita: undefined }], [before!.set, { ...before!.figures, vita: undefined }]);
});

test("FA-E-79: Die zehn der Reihe stehen in gleichem Abstand auf einer Linie, jede mit eigenem Umriss, keine verdeckt eine andere", () => {
  const figures = end.pictures!.reihe!.figures!, row = ROW.map((name) => ({ ...end.figures[name]!, ...figures[name] })), xs = row.map((f) => f.at![0]), step = (xs[9]! - xs[0]!) / 9;
  xs.forEach((x, i) => assert.ok(Math.abs(x - xs[0]! - i * step) < 0.03, `${ROW[i]}: Abstand`));
  assert.ok(row.every((f) => f.at![1] === 0));
  assert.deepEqual(row.map((f) => f.shape), ROW);
  const masks = row.map((f) => maskOf(end, f));
  for (const [i, mask] of masks.entries()) if (i > 0) assert.ok(covered(masks[i - 1]!, mask) <= 0.01, `${ROW[i - 1]} und ${ROW[i]}: ${(covered(masks[i - 1]!, mask) * 100).toFixed(1)} %`);
});
