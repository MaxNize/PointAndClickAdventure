// Umrisse aus Figurenmodellen: Rechnung an kleinen Beispielen, dazu die fertigen Dateien in assets-src/schatten.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { inflateSync } from "node:zlib";
import { ROOT } from "../lib/alias.mjs";
import { pathRings } from "../check/silhouette.ts";
import { pairs, pathMask, similarity } from "./compare.ts";
import { enter, pathsIn, sceneFiles } from "./enter.ts";
import { deliveredFile, flatten, readModel, setPose, type Flat } from "./figure.ts";
import { blank, close, crossings, drop, fillRings, fillTriangle, span, type P } from "./mask.ts";
import { outline } from "./outline.ts";
import { LONGEST, pathFault, pathIn, readShadows, readShapes, SHADOWS, svgOf } from "./shapes.ts";
import { sheet } from "./sheet.ts";
import { trace } from "./trace.ts";

/** Die Reihe: Diese zehn stehen nebeneinander und müssen sich unterscheiden. */
const ROW = ["honor", "dominae", "venia", "salus", "gloria", "fortuna", "semper", "plus", "placere", "regina"], ALIKE = 0.85;
const box = (x0: number, y0: number, x1: number, y1: number): P[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const pathBox = (x0: number, y0: number, x1: number, y1: number) => `M${x0} ${y0}L${x1} ${y0}L${x1} ${y1}L${x0} ${y1}Z`;
/** Rahmen aus Dreiecken: außen 1 × 2 m, innen ein Loch `hole` × `hole` um die Mitte. */
function frame(hole: number): Flat {
  const h = hole / 2, points: P[] = [], index: number[] = [];
  for (const [x0, y0, x1, y1] of [[-0.5, 0, -h, 2], [h, 0, 0.5, 2], [-h, 0, h, 1 - h], [-h, 1 + h, h, 2]]) { const n = points.length; points.push(...box(x0, y0, x1, y1)); index.push(n, n + 1, n + 2, n, n + 2, n + 3); }
  return { points, index, height: 2 };
}
const areaOf = (d: string) => pathMask(d, 400).data.reduce((s, v) => s + v, 0) / 400 ** 2;

test("Zwei Dreiecke füllen ein Rechteck ohne Naht, Überlappung zählt einmal (FA-E-79)", () => {
  const mask = blank(20, 20), [a, b, c, d] = box(2, 3, 12, 13);
  for (const t of [[a, b, c], [a, c, d], [a, b, c]] as [P, P, P][]) fillTriangle(mask, t);
  assert.equal(mask.data.reduce((s, v) => s + v, 0), 100);
});

test("Schmale Ritzen schließen sich, der Rand bleibt, kleine Löcher und Flecken fallen weg (FA-E-79)", () => {
  const mask = blank(40, 40);
  fillRings(mask, [box(5, 5, 18, 35), box(20, 5, 35, 35)]);
  const shut = close(mask, 2);
  assert.equal(shut.data[20 * 40 + 19], 1, "Ritze ist zu");
  assert.equal(shut.data[20 * 40 + 4], 0, "Rand ist nicht gewachsen");
  span(shut, 10, 10, 12, 0); span(shut, 38, 1, 3);
  const clean = drop(drop(shut, 0, 5), 1, 5);
  assert.equal(clean.data[10 * 40 + 10], 1, "Loch ist zu");
  assert.equal(clean.data[38 * 40 + 1], 0, "Fleck ist weg");
});

test("Der Rand läuft um jede Fläche und jedes Loch genau einmal, auch wenn sich zwei nur an einer Ecke berühren (FA-E-79)", () => {
  const mask = blank(30, 30);
  fillRings(mask, [box(2, 2, 12, 12), box(5, 5, 8, 8), box(12, 12, 20, 20)]);
  const rings = trace(mask), again = blank(30, 30);
  assert.equal(rings.length, 3);
  fillRings(again, rings);
  assert.deepEqual(again.data, mask.data);
});

test("Ein Umriss behält Fläche, Höhe 1 und große Löcher, ein Loch unter 1 cm² verschwindet (FA-E-79)", () => {
  const big = outline(frame(0.4)), small = outline(frame(0.008));
  assert.equal(pathFault(big), undefined);
  assert.equal(pathRings(big).length, 2);
  assert.equal(pathRings(small).length, 1);
  assert.ok(Math.abs(areaOf(big) - (2 - 0.16) / 4) < 0.004, `Fläche ${areaOf(big)}`);
  const ys = pathRings(big).flat().map((p) => p[1]);
  assert.ok(Math.min(...ys) < 0.001 && Math.max(...ys) > 0.999, "von 0 bis 1");
});

test("Der Pfad kennt nur M, L, C und Z, absolut und höchstens 6.000 Zeichen (FA-E-79)", () => {
  assert.equal(pathFault("M0.1 0C0.12 0.3 0.2 0.5 0.18 0.8L-0.1 1Z"), undefined);
  for (const bad of ["M0 0l1 1Z", "M0 0H1Z", "M0 0L1 1", "L0 0Z", "M0 0L1Z", ""]) assert.match(pathFault(bad) ?? "", /andere/, bad);
  assert.match(pathFault(`M0 0${"L0.5 0.5".repeat(LONGEST / 8)}Z`) ?? "", /Zeichen/);
  assert.equal(pathIn(svgOf(pathBox(0, 0, 1, 1))), pathBox(0, 0, 1, 1));
  assert.throws(() => pathIn("<svg/>"), /genau ein Pfad/);
});

test("Ähnlichkeit: gleich ist 1, auch verschoben, halb so breit ist die Hälfte, das ähnlichste Paar steht vorn (FA-E-79)", () => {
  const wide = pathBox(-0.2, 0, 0.2, 1), moved = pathBox(0.1, 0, 0.5, 1), half = pathBox(-0.1, 0, 0.1, 1), score = (a: string, b: string) => similarity(pathMask(a, 100), pathMask(b, 100));
  assert.equal(score(wide, wide), 1);
  assert.equal(score(wide, moved), 1);
  assert.ok(Math.abs(score(wide, half) - 0.5) < 0.02);
  const list = pairs(new Map([["breit", wide], ["schmal", half], ["verschoben", moved]]));
  assert.equal(list.length, 3);
  assert.deepEqual([list[0].a, list[0].b], ["breit", "verschoben"]);
});

test("Eine Figur aus dem Spiel: 90 Grad blickt nach rechts, Haltung ändert den Umriss, Füße bleiben am Boden (FA-E-79)", async () => {
  const id = "dominae-feroces-klassenclown", model = await readModel(id), foot = () => model.source.bones.find((b) => b.name === "foot_l")!.matrixWorld.elements.slice(12, 15);
  setPose(model, { figure: id, turn: 90 });
  const stand = foot(), toe = (turn: number) => { const f = flatten(model, turn), low = f.points.filter((p) => p[1] < 0.05).map((p) => p[0]); return Math.max(...low) + Math.min(...low); }, idle = flatten(model, 90);
  assert.ok(toe(90) > 0.02 && toe(-90) < -0.02, "Zehen zeigen in Blickrichtung");
  assert.equal(pathFault(outline(idle)), undefined);
  setPose(model, { figure: id, turn: 90, hips: [0, -0.2, 0], joints: { spine: [20, 0, 0] } });
  assert.ok(flatten(model, 90).height < idle.height - 0.15, "gebeugt ist kleiner");
  foot().forEach((v, i) => assert.ok(Math.abs(v - stand[i]) < 0.001, "Fuß steht"));
  const reach = { fingers: [0, 0, 1], palm: [0, -1, 0], elbow: [0, -1, -1] } as const, hand = (at: [number, number, number]) => ({ figure: id, turn: 90, hands: { r: { at, fingers: [...reach.fingers], palm: [...reach.palm], elbow: [...reach.elbow] } } }) as Parameters<typeof setPose>[1];
  setPose(model, hand([0.15, 1.1, 0.25]));
  model.source.bones.find((b) => b.name === "hand_r")!.matrixWorld.elements.slice(12, 15).forEach((v, i) => assert.ok(Math.abs(v - [0.15, 1.1, 0.25][i]) < 0.005, "Hand liegt am Ort"));
  assert.throws(() => setPose(model, hand([0, 1, 3])), /zu weit weg/);
});

test("Ein Platzhalter ergibt keinen Umriss, das Modell kommt dann aus dem genannten Ordner (FA-E-79)", async (t) => {
  await assert.rejects(readModel("unbekannte-figur"), /Platzhalter/);
  const folder = fs.mkdtempSync(path.join(ROOT, "assets-out/schatten-test-"));
  t.after(() => fs.rmSync(folder, { recursive: true }));
  fs.mkdirSync(path.join(folder, "anna-lang"));
  assert.equal(deliveredFile(folder, "anna"), path.join(folder, "anna-lang", "anna-lang.glb"));
  assert.equal(deliveredFile(folder, "ann"), undefined);
});

test("Jeder Umriss in assets-src/schatten ist gültig, steht auf 0 und reicht bis 1, jede Haltung der Liste hat einen (FA-E-79)", () => {
  const all = readShadows();
  for (const [name, d] of all) {
    assert.equal(pathFault(d), undefined, name);
    const points = pathRings(d).flat(), ys = points.map((p) => p[1]);
    assert.ok(Math.abs(Math.min(...ys)) < 0.003 && Math.abs(Math.max(...ys) - 1) < 0.003, `${name}: von 0 bis 1`);
    assert.ok(points.every((p) => Math.abs(p[0]) <= 1.5), `${name}: höchstens 1,5 zur Seite`);
  }
  for (const name of Object.keys(readShapes(path.join(SHADOWS, "haltungen.json")))) assert.ok(all.has(name), `${name}: npm run umriss -- ${name}`);
});

test("Mit `longest` bleibt ein Umriss knapp: höchstens so viele Zeichen, kleine Löcher gehen dafür zu (FA-E-79)", () => {
  const rings = (longest?: number) => pathRings(outline(frame(0.016), longest)).length;
  assert.deepEqual([rings(), rings(1500)], [2, 1]);
  assert.throws(() => outline(frame(0.4), 50), /nicht in 50 Zeichen/);
  const all = readShadows();
  for (const [name, { longest }] of Object.entries(readShapes(path.join(SHADOWS, "haltungen.json")))) if (longest) assert.ok(all.get(name)!.length <= longest, name);
});

test("Die zehn Umrisse der Reihe decken sich paarweise zu höchstens 85 % (FA-E-79)", () => {
  const all = readShadows(), [worst] = pairs(new Map(ROW.map((n) => [n, all.get(n)!])));
  assert.ok(worst.score <= ALIKE, `${worst.a} und ${worst.b}: ${(worst.score * 100).toFixed(0)} %`);
});

/** Breite jedes dunklen Stücks auf der Höhe `y` */
const cut = (d: string, y: number) => { const x = pathRings(d).flatMap((r) => crossings(r, y)).sort((a, b) => a - b); return x.flatMap((v, i) => (i % 2 ? [v - x[i - 1]] : [])); };

test("Dem Mann, der kniet und klopft, sieht man die Hosenbeine an, der Mantel verdeckt sie nicht (FA-E-79)", () => {
  const all = readShadows(), stand = cut(all.get("mann-klopft")!, 0.3), kneel = cut(all.get("mann-kniet")!, 0.2);
  assert.equal(stand.length, 2, "zwei Beine mit Licht dazwischen");
  assert.ok(kneel.length === 1 && kneel[0] < 0.25, `nur der Oberschenkel, nicht ${kneel}`);
});

test("Das Blatt zeigt je Umriss eine dunkle Fläche auf hellem Grund (FA-E-79)", () => {
  const png = Buffer.from(sheet([pathBox(-0.2, 0, 0.2, 1), pathBox(-0.1, 0, 0.1, 1)], 2, 40)), from = png.indexOf("IDAT") + 4, rows = inflateSync(png.subarray(from, from + png.readUInt32BE(from - 8)));
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [92, 70]);
  const dark = (x: number) => rows[35 * 93 + 1 + x] < 20;
  assert.deepEqual([dark(23), dark(69), dark(46), dark(2)], [true, true, false, false]);
});

test("Jeder Pfad in einer szenen.json stimmt mit seinem SVG überein, eingetragen wird nur er (FA-E-79)", () => {
  const all = readShadows(), found = sceneFiles().flatMap((file) => pathsIn(fs.readFileSync(path.join(ROOT, file), "utf8")).map(([epilog, name, d]) => ({ at: `${file} ${epilog} ${name}`, name, d })));
  assert.ok(found.length > 0, "mindestens ein Umriss kommt aus einem SVG");
  for (const { at, name, d } of found) assert.equal(d, all.get(name), `${at}: npm run schatten`);
  const text = (d: string) => `{\n "epilogs": { "a": { "shapes": { "alt": [[0, 0]], "neu": "${d}" }, "figures": { "neu": { "shape": "neu" } } } }\n}`;
  assert.equal(enter(text(""), new Map([["neu", "M0 0L1 1Z"]])), text("M0 0L1 1Z"));
  assert.throws(() => enter(text(""), new Map()), /neu\.svg fehlt/);
});
