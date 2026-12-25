import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { WINDOW } from "../fenster-saal/measures.ts";
import { LEVELS, SIZE } from "../laborregal-links/cabinet.ts";
import { HEROES as LEFT } from "../laborregal-links/index.ts";
import { HEROES as RIGHT } from "../laborregal-rechts/index.ts";
import type { Hero } from "../laborregal-links/stock.ts";
import { ARCHES, CIRCLE, DADO, DISC, DOOR, PIER, ROOM, VOUSSOIR } from "./measures.ts";

const room = (file: string) => JSON.parse(readFileSync(new URL(`../../hauptspiel/world3d/pruefungssaal/${file}`, import.meta.url), "utf8")) as Record<string, never>;
const placed = (id: string): [number, number] => (room("base.json").assets as { id: string; at: [number, number] }[]).find((a) => a.id === id)!.at.map((v) => v / 200) as [number, number];

test("FA-E-33: Fensterring und Regale des Prüfungssaals stehen frei zwischen den Pfeilern", () => {
  const [a, b, c, d] = PIER.back, half = PIER.half;
  assert.ok(WINDOW.x - WINDOW.width / 2 - WINDOW.ring > b + half && WINDOW.x + WINDOW.width / 2 + WINDOW.ring < c - half);
  for (const [id, from, to] of [["laborregal-links", a, b], ["laborregal-rechts", c, d]] as const) {
    const [x, z] = placed(id);
    assert.ok(x - SIZE.w / 2 > from + half && x + SIZE.w / 2 < to - half, `${id} stößt an einen Pfeiler`);
    assert.ok(z - SIZE.d / 2 >= 0, `${id} steckt in der Wand`);
  }
});

test("FA-E-33: Bögen bleiben unter der Decke, über den Regalen ist Platz für die Scheiben", () => {
  for (const { ry } of ARCHES) assert.ok(PIER.capital + ry + VOUSSOIR <= ROOM.h);
  assert.ok(DISC.y - DISC.r > SIZE.h && DISC.y + DISC.r < PIER.capital + ARCHES[0].ry);
  assert.ok(PIER.capital + ARCHES[1].ry > WINDOW.sill + WINDOW.height + WINDOW.ring);
  assert.ok(DADO.top < WINDOW.sill && DOOR.height < PIER.capital);
});

test("FA-E-33: Der Prüfungskreis fasst den ganzen Tisch", () => {
  const [x, z] = placed("pruefungstisch");
  assert.deepEqual([x, z], [CIRCLE.x, CIRCLE.z]);
  assert.ok(Math.hypot(1.3, 0.375) < CIRCLE.inner);
});

test("FA-E-34: Vor jedem hellen Gefäß steht seine Lampe, keine leuchtet golden", () => {
  const lights = room("lights.json").lights as Record<string, { position: [number, number, number] }>;
  for (const [side, heroes] of [["links", LEFT], ["rechts", RIGHT]] as const) {
    const [x] = placed(`laborregal-${side}`), bright = (heroes as readonly Hero[]).filter((h) => !h.calm);
    assert.equal(bright.length, LEVELS.length);
    for (const h of bright) {
      const [lx, ly] = lights[`glas-${side}-${h.glow}`].position;
      assert.ok(Math.abs(lx - x - h.at[0]) < 0.08 && Math.abs(ly - h.at[1] - h.h * 0.5) < 0.12, `${side} ${h.glow}`);
    }
    assert.ok(heroes.every((h) => (h.glow as string) !== "gold"));
  }
});
