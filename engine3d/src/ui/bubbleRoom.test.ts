// Breite der Sprechblase über nahen Köpfen (FA-E-38), ohne Browser: Die Schrift ist hier überall gleich breit.
import assert from "node:assert/strict";
import test from "node:test";
import { installPlayArea } from "../app/playArea.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import { bindSpeech3D } from "./bindSpeech3D.ts";
import { widthFor } from "./bubbleRoom.ts";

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

/** Zeigt einen Satz über einem nahen Kopf und gibt die Breite zurück, auf die sich die Blase nach dem ersten Bild einstellt */
function shownWidth(text: string): number {
  const style = { maxWidth: "", setProperty() {} }, size = () => sizeOf(text)(parseFloat(style.maxWidth)), frames: (() => void)[] = [];
  const bubble = { hidden: true, textContent: "", dataset: {}, parentElement: null, style, setAttribute() {}, removeAttribute() {}, get offsetWidth() { return size().width; }, get offsetHeight() { return size().height; } };
  const runtime = { events: { on: () => () => {} }, content: { characters: new Map() }, state: { speech: { text, actor: "figur-honor", character: "honor" } } };
  bindSpeech3D(bubble as unknown as HTMLElement, { runtime, held: false, onHeld: () => () => {} } as unknown as RuntimeHost, { headAt: () => NEAR, onFrame: (listener) => { frames.push(listener); return () => {}; }, dismissed: { has: () => false, onChange: () => () => {} } });
  for (const frame of [...frames, ...frames]) frame();
  return parseFloat(style.maxWidth);
}

test("FA-E-38: Die gezeigte Blase bleibt bei 80 Zeichen schmal und wird bei 60 so breit wie ihr Text", (t) => {
  const own = ["window", "devicePixelRatio"].map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
  t.after(() => { for (const [name, was] of own) if (was) Object.defineProperty(globalThis, name, was); else Reflect.deleteProperty(globalThis, name); });
  Object.assign(globalThis, { window: { addEventListener() {} }, devicePixelRatio: 1 });
  installPlayArea({ getBoundingClientRect: () => view, style: { setProperty() {} } } as unknown as HTMLElement);
  assert.equal(shownWidth(sentence(80)), USUAL);
  const width = shownWidth(sentence(60)), text = 60 * LETTER + PADDING.x;
  assert.ok(width >= text && width < text + 1, `${width} statt ${text}`);
});
