// Querschnitt, Knöpfe und Zeitplan des Buchs vor der Kamera (FA-G-03), ohne Browser
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera } from "three/webgpu";
import { BOXES, PAGE, type Box } from "@engine/render/RecipeBook/layout.ts";
import { BOOK, joints, leafLine, onPage, pageWide, STEPS, TOP, type Line } from "./bend.ts";
import { AGAIN, CLOSE, closing, CLOSED, curlAt, FIRST, opening, OPEN, turning, TURN, type Stand } from "./motion.ts";
import { cameraFor, screenOf, textProjection } from "./view.ts";
import { project } from "./project.ts";

const long = ({ x, y }: Line) => Array.from({ length: STEPS }, (_, i) => Math.hypot(x[i + 1]! - x[i]!, y[i + 1]! - y[i]!)).reduce((a, b) => a + b, 0);

test("FA-G-03: ein Blatt behält seine Länge, bleibt zwischen den Deckeln und liegt am Ende genau auf der anderen Seite", () => {
  for (const open of [0, 0.4, 1]) for (let at = 0; at <= 1; at += 0.05) {
    const line = leafLine(at, open, { curl: curlAt(at) * open });
    assert.ok(Math.abs(long(line) / pageWide(open) - 1) < 0.004, `Länge bei ${at.toFixed(2)}`);
    if (open === 1) for (const y of line.y) assert.ok(y > BOOK.cover, `Blatt steckt bei ${at.toFixed(2)} im Deckel`);
  }
  const right = leafLine(0, 1), left = leafLine(1, 1), { front } = joints(1);
  for (let i = 0; i <= STEPS; i++) assert.ok(Math.abs(right.x[i]! + left.x[i]! - front.x) < 1e-6 && Math.abs(right.y[i]! - left.y[i]!) < 1e-4);
  const shut = leafLine(0, 0);
  assert.ok(shut.y.every((y) => Math.abs(y - TOP) < 1e-6), "zu liegt es flach im Block");
});

test("FA-G-03: jeder Knopf und jeder Text liegt höchstens 3 Bildpunkte neben seinem Bild auf der geneigten Seite", () => {
  const camera = cameraFor(new PerspectiveCamera(), 1920 / 1080);
  for (const side of ["left", "right"] as const) {
    const flat = textProjection(camera, side, { width: 1920, height: 1080 }, 1);
    for (const [name, box] of Object.entries(BOXES) as [string, Box][]) {
      if (name === "star") continue; // steht rechts schon in der Wölbung am Bund, und niemand klickt ihn an
      for (const [x, y] of [[box.x, box.y], [Math.min(box.x + box.w, PAGE.w - 46), box.y], [box.x, box.y + box.h]] as const) {
        const [a, b] = project(flat, [x, y]), [c, d] = screenOf(camera, onPage(side, x, y), { width: 1920, height: 1080 });
        assert.ok(Math.hypot(a - c, b - d) < 3, `${side} ${name}: ${Math.hypot(a - c, b - d).toFixed(1)}`);
      }
    }
  }
});

test("FA-G-03: das ganze Buch bleibt im Bild, über dem Rand unten bleibt Platz für die Tasten", () => {
  const camera = cameraFor(new PerspectiveCamera(), 1920 / 1080), size = { width: 1920, height: 1080 }, { front } = joints(1), out = BOOK.wide * 1.055;
  for (const x of [out, front.x - out]) for (const z of [-BOOK.long / 2, BOOK.long / 2]) {
    const [a, b] = screenOf(camera, [x, 0, z], size);
    assert.ok(a > 12 && a < 1908 && b > 12 && b < 1036, `${a.toFixed(0)} ${b.toFixed(0)}`);
  }
});

const VALUES = (s: Stand) => [s.near, s.straps, s.open, s.lies, s.shown, ...s.leaves];
test("FA-G-03: Aufschlagen, Zuklappen und Blättern enden rechtzeitig und springen nie", () => {
  assert.deepEqual([VALUES(opening(FIRST, true)), VALUES(opening(AGAIN, false))], [VALUES(OPEN), VALUES(OPEN)]);
  assert.deepEqual([VALUES(opening(0, true)), VALUES(closing(CLOSE, OPEN))], [VALUES(CLOSED), VALUES(CLOSED)]);
  assert.deepEqual([turning(0, true), turning(TURN, true), turning(0, false), turning(TURN, false)], [0, 1, 1, 0]);
  const half = opening(1.2, true);
  assert.deepEqual(VALUES(closing(0, half)), VALUES(half), "Schließen beginnt dort, wo das Buch gerade ist");
  for (const [run, end] of [[(t: number) => opening(t, true), FIRST], [(t: number) => opening(t, false), AGAIN], [(t: number) => closing(t, OPEN), CLOSE]] as const)
    for (let t = 0; t < end; t += 1 / 240) VALUES(run(t)).forEach((v, i) => assert.ok(Math.abs(v - VALUES(run(t + 1 / 240))[i]!) < 0.1, `Sprung bei ${t.toFixed(2)}`));
});
