// Die ausgearbeiteten Schattenbilder von Kapitel 3 ohne Browser: Jedes Bild hat seinen eigenen Aufbau, alles liegt auf der Fläche.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three/webgpu";
import { ROOT } from "../../tools/lib/alias.mjs";
import { pathRings } from "../../tools/check/silhouette.ts";
import { blank, fillRings, type P } from "../../tools/schatten/mask.ts";
import { cornersOn } from "../features/director/epilogs/ground.ts";
import type { EpilogLook } from "./epilogSchema.ts";
import { body } from "./kapitelVerdeckung.ts";
import { METERS_PER_UNIT as U } from "./roomFrame.ts";
import type { Room3D } from "./schema.ts";

type Content = { pictures: Record<string, { figures: { figure: string; shades: { as: string }[] }[] }>; steps: { picture: string }[] };
type Picture = NonNullable<EpilogLook["pictures"]>[string];
type Part = { shape: string; at?: [number, number] | undefined; height: number; flip?: boolean | undefined };
const read = (file: string) => JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3", file), "utf8"));
const looks: Record<string, EpilogLook> = read("world3d/kellerraum/szenen.json").epilogs, { "schluss-a": end, "schluss-b": dawn }: Record<string, EpilogLook> = read("world3d/platz-abend/szenen.json").epilogs;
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

/** Rot, Grün und Blau des Lichts in einem Bild */
const lampOf = (look: EpilogLook, name: string) => [1, 3, 5].map((i) => parseInt(look.pictures![name]!.light!.slice(i, i + 2), 16));

/** In `schluss-b` steht jede der zehn bei ihrer Arbeit oder ist nur Draht, dazwischen kommt `rand`. */
const WORK = [...ROW.slice(0, -1).map((n) => `arbeit-${n}`), "rand", "arbeit-regina"], wireOf = (name: string) => name.replace("arbeit", "umriss");

test("FA-E-79: Jedes Schattenbild in schluss-b ist aufgebaut, nichts ragt über die Fläche, es gibt keine Stäbe, jedes Bild ist anders gebaut", () => {
  checkPictures("schluss-b", dawn, false);
  const names = Object.keys(dawn.pictures!);
  assert.ok([...new Set(WORK.flatMap((n) => [n, wireOf(n)]))].every((n) => names.includes(n)));
  assert.equal(new Set(names.map((n) => JSON.stringify(dawn.pictures![n]))).size, names.length);
  assert.deepEqual([dawn.light!.ground, Object.keys(dawn.shapes).filter((s) => s.startsWith("stab"))], [true, []]);
});

test("FA-E-79: Wer in schluss-b fehlt, hinterlässt seinen Umriss: gleiche Haltung, Kulisse und Farbe des Lichts, nur sein Ding ist weg", () => {
  for (const name of ROW) {
    const { figures: { [`ding-${name}`]: thing, ...rest } = {}, ...picture } = dawn.pictures![`arbeit-${name}`]!;
    assert.ok(thing, name);
    assert.deepEqual(dawn.pictures![`umriss-${name}`], { ...picture, figures: rest }, name);
  }
});

test("FA-E-79: Der Bau in schluss-b wächst von Bild zu Bild und wird nie niedriger, das Licht wird dabei wärmer", () => {
  // Was auch eine Figur trägt, etwa ein Stapel Ziegel, gehört nicht zum Bau
  const things = new Set(Object.values(dawn.figures).map((f) => f.shape)), stages = WORK.map((name) => {
    const { set, light } = dawn.pictures![name]!, parts = set!.filter((p) => !things.has(p.shape)), all = parts.map((p) => maskOf(dawn, p));
    return { name, area: all[0]!.reduce((sum, _, i) => sum + Number(all.some((m) => m[i])), 0), top: Math.max(...parts.map((p) => p.at[1] + p.height)), warm: parseInt(light!.slice(1, 3), 16) - parseInt(light!.slice(5, 7), 16) };
  });
  for (const [i, now] of stages.entries()) {
    const before = stages[i - 1];
    if (!before) continue;
    // `rand` kommt nicht immer: Dort steht derselbe Bau wie im Bild davor.
    if (now.name === "rand") assert.ok(Math.abs(now.area / before.area - 1) < 0.01); else assert.ok(now.area > before.area * 1.02, `${now.name}: ${now.area} nach ${before.area}`);
    assert.ok(now.top > before.top - 0.001 && now.warm > before.warm, now.name);
  }
});

test("FA-E-79: Das Licht in schluss-b wird bis zum Tisch wärmer, danach grüner, nie springt es zurück", () => {
  const names = orderOf("schluss-b").map((p) => p.name).filter((n) => !n.startsWith("umriss-")), turn = names.indexOf("tisch");
  const warm = names.map((n) => { const [red, , blue] = lampOf(dawn, n); return red! - blue!; }), green = names.map((n) => { const [red, more] = lampOf(dawn, n); return more! - red!; });
  assert.ok(turn > 0);
  for (const [i, name] of names.entries()) if (i > 0) assert.ok(i <= turn ? warm[i]! >= warm[i - 1]! : green[i]! > green[i - 1]!, name);
  // Nur im letzten Bild überwiegt Grün, und nur um einen Hauch
  assert.ok(green.at(-1)! > 0 && green.at(-1)! <= 12 && green.slice(turn, -1).every((g) => g < 0));
});

test("FA-E-79: In schluss-b bleiben Haus und Türrahmen stehen, wenn die Tür aufgeht", () => {
  const [shut, open] = ["tuer", "wolle"].map((name) => dawn.pictures![name]!), place = ({ figures }: Picture) => { const { shape = dawn.figures.tuer!.shape, height = dawn.figures.tuer!.height, at } = figures!.tuer!; return { shape, height, at }; };
  assert.deepEqual(open!.set, shut!.set);
  assert.deepEqual({ ...place(open!), shape: "" }, { ...place(shut!), shape: "" });
  assert.notEqual(place(open!).shape, place(shut!).shape);
});

/** Was an der Ansicht eines Epilogs in `platz-abend` nicht stimmt: Teile der Fläche außerhalb des Bilds, Graukästen des Raums davor. Der alte Stein steht nur in der Erinnerung. */
function viewErrors(look: EpilogLook, room: Room3D, lift = 0): string[] {
  const { position: [x, y, z], target, fov } = room.cameras[look.camera]!, view = { position: [x, y - lift, z], target: [target[0], target[1] - lift, target[2]], fov }, wall = { ...look, position: [look.position[0], look.position[1] - lift, look.position[2]] as [number, number, number] };
  const corners = cornersOn(wall, view, 16 / 9), reach = (k: 0 | 1) => Math.min(Math.max(...corners.map((c) => c[k])), -Math.min(...corners.map((c) => c[k]))), filled = corners.length === 4 && reach(0) >= look.size[0] / 2 && reach(1) >= look.size[1] / 2;
  const boxes = room.assets.flatMap(({ id, at = [0, 0], elevation = 0, grey = [] }) => grey.filter((g) => g.part !== "frueher").map(({ box, at: g }) => body(id, box, [at[0] * U + g[0], elevation + g[1], at[1] * U + g[2]])));
  const camera = new PerspectiveCamera(fov, 43 / 18), ray = new Raycaster(), found = new Set<string>(filled ? [] : ["Fläche ragt aus dem Bild"]);
  camera.position.set(...(view.position as [number, number, number])); camera.lookAt(new Vector3(...(view.target as [number, number, number]))); camera.updateMatrixWorld();
  for (let i = 0; i <= 40; i++) for (let j = 0; j <= 20; j++) { ray.setFromCamera(new Vector2(i / 20 - 1, j / 10 - 1), camera); for (const { object } of ray.intersectObjects(boxes)) found.add(`${object.userData.target} im Bild`); }
  return [...found];
}

test("FA-E-79: Die Fläche der Epiloge in platz-abend liegt ganz im Kamerabild, und kein Graukasten des Raums ist zu sehen", () => {
  const room: Room3D = read("world3d/platz-abend/base.json");
  for (const look of [end, dawn]) assert.deepEqual(viewErrors(look!, room), []);
  // Gegenprobe: In Raumhöhe stünde die Stadt im Bild, und eine Fläche allein in falscher Höhe fiele aus dem Bild.
  assert.ok(viewErrors(end!, room, 16.7).includes("platz-abend-stadt im Bild"));
  assert.ok(viewErrors({ ...end!, position: [6, 3.75, 0.03] }, room).includes("Fläche ragt aus dem Bild"));
});
