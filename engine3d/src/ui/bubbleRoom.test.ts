// Breite der Sprechblase über nahen Köpfen (FA-E-38), ohne Browser: Die Schrift ist hier überall gleich breit.
import assert from "node:assert/strict";
import fs from "node:fs";
import test, { type TestContext } from "node:test";
import { installPlayArea } from "../app/playArea.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import { bindSpeech3D } from "./bindSpeech3D.ts";
import { BUTTONS, inPicture, isCloseUp, widthFor } from "./bubbleRoom.ts";

const view = { width: 1920, height: 1080 }, blocks = [{ left: 24, right: 364, top: 20, bottom: 136 }, { left: 1706, right: 1896, top: 24, bottom: 76 }];
const LETTER = 15, LINE = 42, PADDING = { x: 54, y: 34 }, USUAL = 760;

/** Satz aus Wörtern zu vier Buchstaben, genau `letters` Zeichen lang */
const sentence = (letters: number) => "Wort ".repeat(Math.ceil(letters / 5)).slice(0, letters - 1).trimEnd().padEnd(letters, "e");
/** Bricht um wie der Browser. Bei mehreren Zeilen ist die Blase so breit, wie sie darf, auch wenn der Text schmaler ist. */
const sizeOf = (text: string) => (width: number) => {
  const room = Math.floor((width - PADDING.x) / LETTER);
  let lines = 1, used = 0;
  for (const { length } of text.split(" ")) { const next = used ? used + 1 + length : length; if (next > room) { lines++; used = length; } else used = next; }
  return { width: lines > 1 ? width : text.length * LETTER + PADDING.x, height: lines * LINE + PADDING.y };
};
const NEAR = { x: 960, y: 100 }, widthOf = (text: string, head = NEAR, heads: { x: number; y: number }[] = []) => widthFor(sizeOf(text), head, heads, blocks, view);

test("FA-E-38: Die Blase wird nur breiter, wenn das Zeilen spart, und nur so weit wie nötig", () => {
  for (let letters = 20; letters <= 240; letters++) {
    const text = sentence(letters), at = sizeOf(text), width = widthOf(text), least = at(1200).height;
    assert.equal(text.length, letters);
    if (at(USUAL).height === least) assert.equal(width, USUAL, `${letters} Zeichen: keine Zeile gespart`);
    else {
      assert.equal(at(width).height, least, `${letters} Zeichen: so wenig Zeilen wie möglich`);
      assert.ok(at(width - 1).height > least, `${letters} Zeichen: ${width} ist breiter als nötig`);
    }
  }
});

test("FA-E-38: Sätze von 77 bis 90 Zeichen brauchen auch breit zwei Zeilen und bleiben schmal", () => {
  for (let letters = 77; letters <= 90; letters++) assert.deepEqual([sizeOf(sentence(letters))(1200).height, widthOf(sentence(letters))], [2 * LINE + PADDING.y, USUAL], `${letters} Zeichen`);
  assert.ok(widthOf(sentence(60)) > USUAL, "Gegenprobe: 60 Zeichen passen breit in eine Zeile");
});

test("FA-E-38: Passt die Blase schmal über den Kopf, bleibt sie schmal", () => {
  assert.equal(widthOf(sentence(120), { x: 960, y: 500 }), USUAL);
});

test("FA-E-38: Verdeckt die breite Blase den Kopf daneben und damit mehr als die schmale, bleibt sie schmal", () => {
  const text = sentence(120), beside = { x: 1440, y: 60 };
  assert.ok(widthOf(text) > USUAL, "allein wird sie breiter");
  assert.equal(widthOf(text, NEAR, [beside]), USUAL);
  assert.ok(widthOf(text, NEAR, [{ ...beside, y: 400 }]) > USUAL, "ein Kopf weiter unten stört nicht");
});

type Box = { left: number; right: number; top: number; bottom: number };
/** Zeigt einen Satz über dem Kopf. `buttons`: was die Seite unter jeder Klasse zeigt */
function shown(text: string, head = NEAR, buttons: Record<string, Box> = {}, seen = true) {
  const style = { maxWidth: "", transform: "", setProperty() {} }, size = () => sizeOf(text)(parseFloat(style.maxWidth)), frames: ((frame?: { dt: number }) => void)[] = [];
  const page = { querySelectorAll: (list: string) => list.split(", ").flatMap((name) => (buttons[name] ? [{ checkVisibility: () => true, getBoundingClientRect: () => buttons[name] }] : [])) };
  const bubble = { hidden: true, textContent: "", dataset: {}, parentElement: page, style, setAttribute() {}, removeAttribute() {}, get offsetWidth() { return size().width; }, get offsetHeight() { return size().height; } };
  const runtime = { events: { on: () => () => {} }, content: { characters: new Map() }, state: { speech: { text, actor: "figur-honor", character: "honor" } } };
  bindSpeech3D(bubble as unknown as HTMLElement, { runtime, held: false, onHeld: () => () => {} } as unknown as RuntimeHost, { headAt: () => (seen ? head : undefined), onFrame: (listener) => { frames.push(listener); return () => {}; }, dismissed: { has: () => false, onChange: () => () => {} } });
  const run = (dt?: number) => { for (const frame of frames) frame(dt === undefined ? undefined : { dt }); };
  run(); run();
  return { run, get width() { return parseFloat(style.maxWidth); }, get at() { const [left, top] = style.transform.match(/[-\d.]+/g)!.map(Number); return { left: left!, top: top! }; } };
}
/** Die Fläche des Spiels ist das ganze Fenster */
function window1080(t: TestContext): void {
  const own = ["window", "devicePixelRatio"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  t.after(() => { for (const [name, was] of own) if (was) Object.defineProperty(globalThis, name, was); else Reflect.deleteProperty(globalThis, name); });
  Object.assign(globalThis, { window: { addEventListener() {} }, devicePixelRatio: 1 });
  installPlayArea({ getBoundingClientRect: () => view, style: { setProperty() {} } } as unknown as HTMLElement);
}

test("FA-E-38: Die gezeigte Blase bleibt bei 80 Zeichen schmal und wird bei 60 so breit wie ihr Text", (t) => {
  window1080(t);
  assert.equal(shown(sentence(80)).width, USUAL);
  const { width } = shown(sentence(60)), text = 60 * LETTER + PADDING.x;
  assert.ok(width >= text && width < text + 1, `${width} statt ${text}`);
});

const BOOK = { left: 24, right: 132, top: 24, bottom: 132 }, CORNER = { x: 60, y: 120 };

test("FA-E-38: Am linken Bildrand steht die Blase neben dem Rezeptbuch, der Satzanfang bleibt frei", (t) => {
  window1080(t);
  for (const letters of [8, 40, 160]) assert.equal(shown(sentence(letters), CORNER, { ".recipe-book-button": BOOK }).at.left, BOOK.right + 16, `${letters} Zeichen`);
});

test("FA-E-38: Kommt mitten im Satz ein Knopf dazu, gleitet die Blase in 0,5 s neben ihn, ohne Sprung", (t) => {
  window1080(t);
  const buttons: Record<string, Box> = {}, bubble = shown(sentence(40), CORNER, buttons), from = bubble.at.left;
  buttons[".recipe-book-button"] = BOOK;
  let last = from, most = 0;
  for (let i = 0; i < 45; i++) { bubble.run(1 / 60); most = Math.max(most, Math.abs(bubble.at.left - last)); last = bubble.at.left; }
  assert.ok(from < 30 && most > 0 && most < 25, `von ${from}, größter Schritt ${most.toFixed(1)}`);
  assert.ok(Math.abs(last - (BOOK.right + 16)) < 1, `${last}`);
});

test("FA-E-38: Die Blase kennt jeden Knopf, den eine Szene mit `ui: false` ausblendet", () => {
  const hidden = /:root\[data-scene-no-ui\] main\.game3d :is\(([^)]+)\)/.exec(fs.readFileSync(new URL("./game3d.css", import.meta.url), "utf8"))![1]!.split(", ");
  // Das Zeichen fürs Speichern steht unten rechts und ist kein Knopf.
  assert.deepEqual(hidden.filter((name) => name !== ".saved-sign").sort(), BUTTONS.split(", ").sort());
});

test("FA-E-38: Passt die Blase nicht neben ein volles Inventar, bricht sie erst schmaler um, statt darunter das Gesicht zu verdecken", (t) => {
  window1080(t);
  const full = { ".inventory": { left: 24, right: 1150, top: 24, bottom: 132 }, ".toolbar": { left: 1700, right: 1896, top: 24, bottom: 76 } }, face = { x: 1400, y: 150 }, free = 1700 - 1150 - 32;
  const { width, at } = shown(sentence(80), face, full);
  assert.deepEqual([width, at.left], [free, 1166]);
  assert.ok(at.top < 132, `Oberkante ${at.top}`);
  assert.equal(shown(sentence(20), face, full).width, USUAL, "ein kurzer Satz passt daneben");
  assert.equal(shown(sentence(80), { x: 1400, y: 500 }, full).width, USUAL, "weiter unten stört nichts");
  assert.equal(shown(sentence(80), face, { ...full, ".toolbar": { left: 1400, right: 1896, top: 24, bottom: 76 } }).width, USUAL, "zu eng für eine Säule aus Wörtern");
});

test("FA-E-38, FA-E-66: In der nahen Ansicht eines Zeitspiels steht ein Satz ohne Sprecher im Bild über der Leiste, mittig", (t) => {
  window1080(t);
  const text = sentence(40), { at } = shown(text, undefined, { ".timing": { left: 311, right: 1609, top: 933, bottom: 1054 } }, false), { width, height } = sizeOf(text)(USUAL);
  assert.ok(at.left === 960 - width / 2 && Math.abs(at.top - (933 - 16 - height)) < 2, JSON.stringify(at));
  assert.deepEqual([{ x: 960, y: 0 }, { x: 1500, y: -1 }, { x: 1921, y: 400 }].map(inPicture), [true, false, false]);
  const now = { phase: "before", run: 1, at: 0 } as const;
  assert.deepEqual([undefined, now, { ...now, at: 5 }, { ...now, run: 2 }, { ...now, phase: "solved" as const }].map(isCloseUp), [false, false, true, true, true]);
});
