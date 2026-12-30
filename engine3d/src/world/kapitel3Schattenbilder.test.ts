// Die ausgearbeiteten Schattenbilder in `kellerraum` ohne Browser: Jedes Bild hat seinen eigenen Aufbau, alles liegt auf der Fläche.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { ROOT } from "../../tools/lib/alias.mjs";
import type { EpilogLook } from "./epilogSchema.ts";

type Content = { pictures: Record<string, { figures: { figure: string; shades: { as: string }[] }[] }>; steps: { picture: string }[] };
type Picture = NonNullable<EpilogLook["pictures"]>[string];
type Part = { shape: string; at?: [number, number] | undefined; height: number; flip?: boolean | undefined };
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3", file), "utf8"));
const looks: Record<string, EpilogLook> = read("world3d/kellerraum/szenen.json").epilogs;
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
function errorsOf(look: EpilogLook, name: string, { set = [], figures = {} }: Picture): string[] {
  const rods = set.filter(({ shape }) => shape.startsWith("stab")).map(({ at }) => at[0]);
  return [
    ...set.flatMap((part) => partErrors(look, part).map((e) => `${name}: ${part.shape} ${e}`)),
    ...Object.entries(figures).flatMap(([figure, own]) => partErrors(look, { ...look.figures[figure]!, ...own }, rods).map((e) => `${name}: ${figure} ${e}`)),
  ];
}

test("FA-E-79: Jedes Schattenbild in kellerraum ist aufgebaut, nichts ragt über die Fläche, jede Figur hat einen Stab", () => {
  assert.equal(Object.keys(looks).length, 4);
  for (const [id, look] of Object.entries(looks)) {
    const order = orderOf(id);
    assert.deepEqual(Object.keys(look.pictures!).toSorted(), order.map((p) => p.name).toSorted(), id);
    for (const { name, figures } of order) {
      const picture = look.pictures![name]!;
      assert.deepEqual(Object.keys(picture.figures!).toSorted(), Object.keys(figures).toSorted(), `${id}/${name}`);
      assert.deepEqual(errorsOf(look, `${id}/${name}`, picture), []);
    }
  }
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
