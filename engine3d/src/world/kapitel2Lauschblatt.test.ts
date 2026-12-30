// Vitas Heftblatt im Krankenflügel von Kapitel 2 (K2-R02): Auf den Streifen des Modells steht, was im Brett steht, die gemalten Zeilen liegen
// unter den Plätzen, die Betten bleiben über dem Blatt zu sehen, und wie die Streifen anfangs liegen, verrät nichts.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { MathUtils, Object3D, PerspectiveCamera, Vector3 } from "three/webgpu";
import { script } from "../../assets-src/kit/script.ts";
import { BED } from "../../assets-src/krankenfluegel-huelle/measures.ts";
import { COLUMN, HAND, MARGIN, MAT, outlineOf, rowAt, ROWS, SHEET, type Strip, STRIPS } from "../../assets-src/lauschblatt/measures.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { createLayout } from "../features/director/boards/layout.ts";
import { loadGame } from "./loadGame.ts";

const { worlds, content } = loadGame(GAMES.kapitel2), world = worlds.get("krankenfluegel")!, look = world.boards["r02-lauschen"]!, def = content.boards.get("r02-lauschen")!.def;
assert.ok("solution" in def);
const { pieces, places, solution } = def, strips: Record<string, Strip> = STRIPS;

test("FA-E-62: Auf jedem Streifen des Heftblatts steht sein Satz aus dem Brett, und er passt darauf", () => {
  // Die Handschrift kennt kein Zeichen für drei Punkte.
  assert.deepEqual(Object.fromEntries(Object.entries(strips).map(([id, { words }]) => [id, words.join(" ").replace("...", "…")])), Object.fromEntries(Object.entries(pieces).map(([id, { text }]) => [id, text])));
  for (const [id, { words, wide }] of Object.entries(strips)) for (const line of words) {
    const { width } = script(line, [0, 0], { ...HAND, hand: 0 });
    assert.ok(width <= wide - 2 * MARGIN, `„${line}“ ist ${(width * 1000).toFixed(1)} mm breit, auf „${id}“ passen ${((wide - 2 * MARGIN) * 1000).toFixed(1)}`);
  }
});

test("FA-E-62: Modell und Szene rechnen am Heftblatt mit denselben Maßen, jede gemalte Zeile liegt unter ihrem Platz", () => {
  assert.deepEqual([look.mat.size, look.column], [[MAT.wide, MAT.deep], COLUMN]);
  for (const [id, { wide, long, outline }] of Object.entries(look.pieces)) assert.deepEqual({ wide, long, outline }, { wide: strips[id]!.wide, long: COLUMN.empty, outline: outlineOf(strips[id]!.wide) }, id);
  assert.deepEqual(places.map(({ id }) => id), ROWS.map((bed) => `bett-${bed}`));
  // Auch mit allen Streifen auf ihren Plätzen
  const full = Object.fromEntries(Object.entries(solution).map(([place, { piece }]) => [piece, { place, turn: 0 }]));
  for (const laid of [{}, full]) createLayout(def, look, { laid: () => laid, place() {}, turn() {} }).slots().forEach(({ z }, i) => assert.ok(Math.abs(z - rowAt(i)) < 1e-6, `Zeile ${i + 1}`));
});

test("FA-E-68: Am Anfang liegt kein Streifen auf einem anderen, keiner neben seiner Zeile und keiner vor dem, der in der Lösung auf ihn folgt", () => {
  const lying = Object.entries(look.pieces).map(([id, p]) => ({ id, x: p.at[0], z: p.at[1], half: p.wide! / 2, row: places.findIndex((place) => solution[place.id]?.piece === id) }));
  for (const a of lying) for (const b of lying) if (a.id < b.id) assert.ok(Math.abs(a.x - b.x) > a.half + b.half || Math.abs(a.z - b.z) > COLUMN.empty, `${a.id} liegt auf ${b.id}`);
  for (const { id, z, row } of lying) assert.ok(Math.abs(z - rowAt(row)) > COLUMN.empty / 2, `${id} liegt neben seiner Zeile`);
  const down = lying.toSorted((a, b) => a.z - b.z), sides = lying.toSorted((a, b) => Math.sign(a.x) - Math.sign(b.x) || a.z - b.z), order = lying.map(({ row }) => row).sort();
  for (const read of [down, sides]) {
    const rows = read.map(({ row }) => order.indexOf(row));
    assert.deepEqual(rows.slice(1).filter((row, i) => row === rows[i]! + 1), [], read.map(({ id }) => id).join());
    assert.notDeepEqual(rows.toReversed(), [0, 1, 2]);
  }
});

test("FA-E-62: Über dem Heftblatt sind Bett 1, 3, 4 und 6 zu sehen, die Abdunklung lässt ihnen zwei Drittel Licht, und jede Schrift ist in Full HD mindestens 22 Bildpunkte hoch", () => {
  const { position, target, fov } = world.cameras["r02-blatt"]!, camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 60), board = new Object3D();
  camera.position.set(...position); camera.lookAt(...target); camera.updateMatrixWorld();
  board.position.set(...look.position); board.rotation.x = MathUtils.degToRad(look.tilt ?? 0); board.updateMatrixWorld();
  const seen = (x: number, y: number, z: number) => { const p = new Vector3(x, y, z).project(camera); return [((p.x + 1) / 2) * 1920, ((1 - p.y) / 2) * 1080] as const; };
  const onSheet = (x: number, z: number) => seen(...board.localToWorld(new Vector3(x, 0.0045, z)).toArray());
  const edge = Math.min(...[-1, 0, 1].map((s) => onSheet((s * SHEET.wide) / 2, SHEET.top)[1]));
  // Ellipse aus roomBoard.css: Mitte, Halbmesser und der Bruchteil, ab dem weniger als zwei Drittel übrig bleiben
  const css = readFileSync(new URL("../ui/styles/roomBoard.css", import.meta.url), "utf8"), [, rx, ry, cx, cy] = css.match(/ellipse (\d+)% (\d+)% at (\d+)% (\d+)%/)!.map(Number) as [number, number, number, number, number];
  const stops = [...css.match(/radial-gradient\((.*)\)/)![1]!.matchAll(/#([\da-f]{3,6}) (\d+)%/g)].map(([, hex, at]) => ({ light: parseInt(hex!.slice(0, hex!.length / 3).padEnd(2, hex![0]), 16) / 255, at: Number(at) / 100 }));
  const left = (r: number) => { const i = stops.findIndex(({ at }) => at >= r), b = stops[i] ?? stops.at(-1)!, a = stops[i - 1] ?? b; return a === b ? b.light : a.light + ((b.light - a.light) * (r - a.at)) / (b.at - a.at); };
  for (const nr of ROWS) for (const side of [-1, 1]) {
    const x = BED.x[nr - 1]! + (side * BED.w) / 2, [px, foot] = seen(x, 0, BED.z + BED.l / 2), [hx, head] = seen(x, 1.3, BED.z);
    assert.ok(px > 0 && px < 1920 && head > 0 && foot < edge, `Bett ${nr}: ${Math.round(head)} bis ${Math.round(foot)}, das Blatt beginnt bei ${Math.round(edge)}`);
    const light = left(Math.hypot((hx / 19.2 - cx) / rx, ((head + foot) / 21.6 - cy) / ry));
    assert.ok(light > 0.66, `Bett ${nr}: Licht ${light.toFixed(2)}`);
  }
  for (const [x, z] of [...ROWS.map((_, i) => [0, rowAt(i)] as const), ...Object.values(look.pieces).map(({ at }) => at)]) {
    const cap = HAND.size * 1.65, tall = onSheet(x, z + cap / 2)[1] - onSheet(x, z - cap / 2)[1];
    assert.ok(tall >= 22, `Schrift bei ${x}, ${z}: ${tall.toFixed(1)} Bildpunkte`);
  }
});
