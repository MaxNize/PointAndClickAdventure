import assert from "node:assert/strict";
import { test } from "node:test";
import { WINDOW } from "../fenster-rund/measures.ts";
import { createKit } from "../kit/index.ts";
import { PATCHES } from "./index.ts";
import { DADO, DOOR, HEAD, NICHE, nicheOutline, PICTURES, POSTS } from "./measures.ts";
import { plaster } from "./plaster.ts";

type Box = [from: number, to: number, low: number, high: number];
const boxOf = (x: number): Box => {
  const o = nicheOutline(x);
  return [Math.min(...o.map((p) => p[0])), Math.max(...o.map((p) => p[0])), Math.min(...o.map((p) => p[1])), Math.max(...o.map((p) => p[1]))];
};
const window: Box = [WINDOW.x - WINDOW.width / 2 - WINDOW.ring, WINDOW.x + WINDOW.width / 2 + WINDOW.ring, WINDOW.sill, WINDOW.sill + WINDOW.height + WINDOW.ring];
const picture = (x: number, [dx, y, w, h]: (typeof PICTURES)[number]): Box => [x + dx - w / 2 - 0.0225, x + dx + w / 2 + 0.0225, y - h / 2 - 0.0225, y + h / 2 + 0.0225];
const apart = (a: Box, b: Box) => a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2];

test("FA-E-33: Nischen, Bilder, Fenster, Ständer und Tür des Zimmers überschneiden sich nicht", () => {
  const posts = POSTS.map((x): Box => [x - 0.075, x + 0.075, 0, HEAD.bottom]), door: Box = [DOOR.x - DOOR.half, DOOR.x + DOOR.half, 0, DOOR.height];
  const things = [window, door, ...posts, ...[NICHE.vita, NICHE.regina].flatMap((x) => [boxOf(x), ...PICTURES.map((p) => picture(x, p))])];
  for (const [i, a] of things.entries()) for (const b of things.slice(i + 1)) assert.ok(apart(a, b), `${a.join(" ")} trifft ${b.join(" ")}`);
});

test("FA-E-33: Über dem Getäfel ist Platz für die Nischen, der Sturz bleibt unter dem Rähm", () => {
  assert.ok(NICHE.sill > DADO.top + 0.1);
  assert.ok(window[3] < HEAD.bottom);
});

test("FA-E-33: Die Ziegel hinter einem Fleck im Putz ragen nicht in die Fensteröffnung", () => {
  const { kit } = createKit("zimmer-huelle"), patch = PATCHES.back[0], { bricks } = plaster(kit, [[0, 0], [6, 0], [6, 3], [0, 3]], [], [patch], 1);
  const x = bricks.flatMap((g) => Array.from({ length: g.attributes.position.count }, (_, i) => g.attributes.position.getX(i)));
  assert.ok(Math.max(...x) < WINDOW.x - WINDOW.width / 2, `${Math.max(...x)}`);
});
