import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { BUBBLE, bubblePlace, bubbleScale, clearOf, overHeads, SIGN, tailAt, widthOver, type Block } from "./project.ts";

const view = { width: 1920, height: 1080 }, bubble = { width: 700, height: 100 };

test("FA-E-38: Blase sitzt mittig 16 Einheiten über dem Kopf und bleibt im Fenster", () => {
  assert.deepEqual(bubblePlace({ x: 960, y: 500 }, bubble, view), { left: 610, top: 384 });
  assert.deepEqual(bubblePlace({ x: 20, y: 40 }, bubble, view), { left: 0, top: 0 });
  assert.deepEqual(bubblePlace({ x: 1900, y: 2000 }, bubble, view), { left: 1220, top: 980 });
});

test("FA-E-38: Größe folgt der Fensterhöhe, im Hochformat der Breite", () => {
  assert.equal(bubbleScale(view), 1);
  assert.equal(bubbleScale({ width: 1280, height: 720 }), 720 / 1080);
  assert.ok(760 * bubbleScale({ width: 600, height: 1000 }) < 600);
});

test("FA-E-38: Spitze zeigt auf den Kopf, nie über die Ecke hinaus, und fehlt neben der Blase", () => {
  assert.equal(tailAt({ x: 960, y: 500 }, { left: 610, top: 384 }, bubble), 350);
  assert.equal(tailAt({ x: 5, y: 500 }, { left: 0, top: 384 }, bubble), 28);
  assert.equal(tailAt({ x: -30, y: 500 }, { left: 0, top: 384 }, bubble), undefined);
  assert.equal(tailAt({ x: 20, y: 40 }, { left: 0, top: 0 }, bubble), undefined);
});

test("FA-E-38: Blase weicht Knöpfen und Inventar aus und gleitet dabei, statt zu springen", () => {
  const buttons = { left: 1640, right: 1896, top: 24, bottom: 76 }, bag = { left: 24, right: 300, top: 24, bottom: 116 }, at = (left: number, top: number) => clearOf({ left, top }, bubble, [buttons, bag], view).left;
  assert.equal(at(1200, 40), 1640 - 16 - 700);
  assert.equal(at(20, 40), 316);
  assert.equal(at(600, 40), 600);
  assert.equal(at(1200, 300), 1200);
  for (let top = 40; top < 200; top++) assert.ok(Math.abs(at(1200, top + 1) - at(1200, top)) < 10, `${top}`);
});

test("FA-E-38: Passt die Blase nicht über den Kopf, wird sie breiter statt höher, aber nie bis unter Inventar und Knöpfe", () => {
  const blocks = [{ left: 24, right: 364, top: 20, bottom: 136 }, { left: 1706, right: 1896, top: 24, bottom: 76 }], tall = { width: 760, height: 160 }, width = (y: number, size = tall, on = view, at = blocks) => widthOver({ y }, size, 42, at, on);
  assert.deepEqual([width(218), width(217), width(67)], [760, 1200, 1200], "16 Einheiten Abstand müssen bleiben");
  assert.equal(width(140, { width: 500, height: 76 }), 760, "eine Zeile passt auch über einen hohen Kopf");
  const slim = { width: 1440, height: 1080 }, unit = bubbleScale(slim), right = [blocks[0]!, { left: 1226, right: 1416, top: 24, bottom: 76 }];
  assert.ok(Math.abs(width(67, tall, slim, right) - (1226 - 364 - 32 * unit)) < 1e-9);
  assert.equal(width(67, tall, slim, [blocks[0]!, { left: 900, right: 1416, top: 24, bottom: 76 }]), 760 * unit, "nie schmaler als sonst");
});

test("FA-E-38: Blase hebt sich über den Kopf daneben, aber nicht über weit entfernte Figuren", () => {
  const top = (x: number, y: number) => overHeads({ left: 400, top: 300 }, bubble, [{ x, y }], view).top;
  assert.equal(top(900, 380), 380 - 8 - 100);
  assert.equal(top(1300, 380), 300);
  assert.equal(top(900, 500), 300);
  assert.equal(top(900, 200), 300);
  for (let x = 1000; x < 1200; x++) assert.ok(Math.abs(top(x + 1, 380) - top(x, 380)) < 3, `${x}`);
});

/** Was oben fest steht, so groß wie in den Stilen: Rezeptbuch, Inventar mit `items` Fächern, Knöpfe, Vitrine */
function topRow(on: { width: number; height: number }, items: number): Block[] {
  const u = Math.min(on.width / 1920, on.height / 1080), slot = Math.max(46, 92 * u), button = Math.max(34, 52 * u), glass = Math.max(58, 108 * u), box = (left: number, top: number, width: number, height: number) => ({ left, right: left + width, top, bottom: top + height });
  const bag = Math.min(0.63 * on.width, items * (slot + 6 * u) + 16 * u), row = 4 * button + 48 * u;
  return [box(24 * u, 24 * u, slot + 16 * u, slot + 16 * u), ...(items ? [box(62 * u + slot, 24 * u, bag, slot + 16 * u)] : []), box(on.width - 24 * u - row, 24 * u, row, button), box(on.width - 26 * u - glass, 56 * u + button, glass, glass * 1.62)];
}
const SCREENS = [[1920, 1080], [2560, 1440], [3840, 2160], [1280, 720], [1024, 768], [1600, 1200], [3440, 1440], [2560, 1080]] as const;

test("FA-E-38: Die Blase liegt nie unter Rezeptbuch, Inventar und Knöpfen, bei jeder Auflösung, jeder Länge und wo der Kopf auch steht", () => {
  for (const [width, height] of SCREENS) for (const items of [0, 1, 4, 14]) for (const [wide, high] of [[120, 76], [620, 76], [760, 118], [760, 330], [1200, 76]] as const) {
    const on = { width, height }, unit = bubbleScale(on), size = { width: Math.min(wide * unit, width), height: high * unit }, blocks = topRow(on, items);
    for (let x = 0; x <= 1; x += 0.02) for (let y = 0; y <= 0.6; y += 0.02) {
      const { left, top } = clearOf({ left: x * (width - size.width), top: y * height }, size, blocks, on);
      const under = blocks.filter((b) => left < b.right && left + size.width > b.left && top < b.bottom && top + size.height > b.top);
      assert.deepEqual(under, [], `${width} × ${height}, ${items} Gegenstände, Blase ${wide} × ${high} bei ${left.toFixed()}/${top.toFixed()}`);
      assert.ok(left >= 0 && left + size.width <= width + 1e-6 && top + size.height <= height, "im Bild");
    }
  }
});

test("FA-E-38: Fährt die Kamera, gleitet die Blase an Rezeptbuch und Inventar vorbei, ohne Sprung", () => {
  for (const [width, height] of SCREENS) for (const items of [0, 4, 14]) for (const wide of [120, 760]) {
    const on = { width, height }, unit = bubbleScale(on), size = { width: wide * unit, height: 100 * unit }, blocks = topRow(on, items), at = (x: number, y: number) => clearOf({ left: x, top: y }, size, blocks, on);
    for (const x of [0, 0.2, 0.5, 0.8, 1]) for (let y = 0; y < 0.5 * height; y += unit) {
      const from = at(x * (width - size.width), y), to = at(x * (width - size.width), y + unit);
      assert.ok(Math.abs(to.left - from.left) < 0.04 * width && to.top - from.top <= unit + 1e-9, `${width} × ${height}, ${items} Gegenstände, ${wide} breit, Höhe ${y.toFixed()}: ${from.left.toFixed()} → ${to.left.toFixed()}`);
    }
  }
});

test("FA-E-38: Passt ein langer Satz nicht zwischen Inventar und Knöpfe, steht er samt Namensschild darunter, ein kurzer bleibt daneben", () => {
  const blocks = [{ left: 24, right: 1150, top: 24, bottom: 132 }, { left: 1640, right: 1896, top: 24, bottom: 76 }], at = (width: number) => clearOf({ left: 500, top: 42 }, { width, height: 100 }, blocks, view);
  assert.deepEqual(at(760), { left: 500, top: 132 + BUBBLE.gap + SIGN });
  assert.deepEqual(at(400), { left: 1166, top: 42 });
});

test("FA-E-38: Zwölf Dinge stehen im Inventar in einer Reihe", () => {
  const share = Number(/\.inventory \{[^}]*max-width: calc\((\d+) \* var\(--vw\)\)/.exec(readFileSync(new URL("./styles/book.css", import.meta.url), "utf8"))![1]) / 100;
  // Fach 92, Abstand 6, Rand 8, wie in inventory.css
  assert.ok(12 * 98 - 6 + 16 <= share * 1920, `${share}`);
});
