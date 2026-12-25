import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { WINDOW } from "../fenster-saal/measures.ts";
import { bend, heightAt, HORIZON, hourName, HOURS, SKY, SUNK_AT } from "../fenster-saal/painting.ts";
import { ABOVE, SETTING } from "../fenster-saal/sky.ts";
import { LEVELS, SIZE } from "../laborregal-links/cabinet.ts";
import { HEROES as LEFT } from "../laborregal-links/index.ts";
import { HEROES as RIGHT } from "../laborregal-rechts/index.ts";
import type { Hero } from "../laborregal-links/stock.ts";
import { ARCHES, CIRCLE, DADO, DISC, DOOR, FRONT, PIER, ROOM, VOUSSOIR } from "./measures.ts";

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

test("FA-E-34: Jede Lampe einer Schicht des Prüfungssaals wird geschaltet, die Glasgeräte erst nach der Sonne", () => {
  const lights = room("lights.json").lights as Record<string, { layer?: string }>, { tag, daemmerung, splitter } = room("licht.json").parts as Record<string, { drives: { light?: string }[] }>;
  const names = (p: { drives: { light?: string }[] }) => p.drives.flatMap((d) => (d.light ? [d.light] : [])), all = [...names(tag), ...names(daemmerung), ...names(splitter)];
  for (const [name, { layer }] of Object.entries(lights)) if (layer) assert.ok(all.includes(name), `${name} ist immer an`);
  assert.ok(names(daemmerung).filter((n) => n.startsWith("glas-")).length === 6 && names(tag).includes("sonne"));
});

test("FA-E-34: Himmel und Sonne sinken gleich weit, und keine erlaubte Kamera sieht den Rand der Kulisse", () => {
  const motions = room("licht.json").motions as Record<string, { node: string; b: { y: number }; hz: number; damping: number }>, { "himmel-sinkt": sky, "sonne-sinkt": sun } = motions;
  assert.equal(sky.b.y, -SETTING);
  assert.deepEqual({ ...sun, node: "" }, { ...sky, node: "" });
  // Weitester Stand der Standardkamera: Abstand × 1,08, vom Fenster aus. Dahinter schneidet die Kamera bei 60 m ab.
  const { position: [, y, z], target } = (room("base.json").cameras as Record<string, { position: number[]; target: number[] }>).standard, reach = Math.hypot(y - target[1], z - target[2]) * 1.08;
  for (const s of [-60, 0, 60]) { const [x, , far] = bend(s, 0, -SKY); assert.ok(Math.hypot(x, far) + reach < 60); }
  assert.ok(SUNK_AT > SKY);
  // Die hohen Schleier liegen in beiden Ständen über dem, was die Standardkamera durch die Öffnung sieht
  assert.ok((heightAt(WINDOW.height, SKY) - heightAt(HORIZON, SKY) + SETTING) * 1.05 < ABOVE);
});

test("FA-E-34: Die Landschaft wechselt in kleinen Schritten im Takt des sinkenden Himmels", () => {
  const { parts, motions } = room("licht.json") as unknown as { parts: Record<string, { drives: { node?: string; fadeMs?: number }[] }>; motions: Record<string, { hz: number }> };
  const shows = parts.tag.drives.filter((d) => d.node?.startsWith("part:aussicht-")), w = 2 * Math.PI * motions["himmel-sinkt"].hz;
  assert.deepEqual(shows.map((d) => d.node), Array.from({ length: HOURS - 1 }, (_, i) => `part:${hourName(i)}`));
  shows.forEach(({ fadeMs = 0 }, i) => {
    // Weg der kritisch gedämpften Feder: Das Bild geht, wenn der Himmel auf halbem Weg zum nächsten Stand ist
    const x = (w * fadeMs) / 1000, sunk = 1 - (1 + x) * Math.exp(-x);
    assert.ok(Math.abs(sunk - (i + 0.5) / (HOURS - 1)) < 0.01, `${hourName(i)}: Himmel bei ${sunk.toFixed(2)}`);
  });
});

/** Grenzen der Schattenkamera wie in src/features/light/rig.ts. Was dahinter liegt, gilt als beschienen. */
test("FA-E-34: Die Schattenkarte der Sonne reicht vom Fenster bis in die vordere Ecke", () => {
  const { position: p, target: t, box } = (room("lights.json").lights as Record<string, { position: number[]; target: number[]; box: number }>).sonne, way = t.map((v, i) => v - p[i]), long = Math.hypot(...way), d = way.map((v) => v / long);
  for (const x of [-0.2, ROOM.w + 0.56]) for (const h of [0, ROOM.h]) for (const z of [-WINDOW.depth, FRONT]) {
    const off = [x, h, z].map((v, i) => v - t[i]), along = off.reduce((sum, v, i) => sum + v * d[i], 0), aside = Math.sqrt(off.reduce((sum, v) => sum + v * v, 0) - along * along);
    assert.ok(aside < box && long + along > 1 && long + along < 19, `Ecke ${x}, ${h}, ${z}: ${(long + along).toFixed(1)} m vor der Lampe, ${aside.toFixed(1)} m daneben`);
  }
});
