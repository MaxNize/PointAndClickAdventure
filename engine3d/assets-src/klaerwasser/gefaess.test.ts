import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createKit } from "../kit/index.ts";
import { sheet } from "../pruefungstisch/netz.ts";
import { cut, ring } from "../pruefungstisch/spuren.ts";
import { CLICK } from "./gefaess.ts";

const read = (name: string) => JSON.parse(fs.readFileSync(new URL(`../../hauptspiel/world3d/pruefungssaal/${name}.json`, import.meta.url), "utf8"));

test("FA-E-33: Ohne gebaute Flasche stehen Ersatzkästen mit demselben Klickkörper da", () => {
  type Grey = { id: string; grey?: { box: number[]; hotspot?: string }[] };
  for (const [id, boxes] of Object.entries(CLICK)) {
    const grey = (read("base").assets as Grey[]).find((a) => a.id === id)!.grey;
    assert.deepEqual(grey?.map(({ box, hotspot }) => ({ box, hotspot })), boxes.map((box) => ({ box: [...box], hotspot: `hotspot-${id}` })), id);
  }
});

test("FA-E-33: Wer sich ein Fläschchen nimmt, bewegt es und lässt den Inhalt schwappen", () => {
  const { liquids, signals: pours } = read("effekte"), { motions, signals } = read("pruefungstisch");
  for (const id of Object.keys(CLICK)) {
    const taken = { hasItem: id }, pour = pours[`${id}-schwappt`], push = signals[`${id}-genommen`];
    assert.deepEqual([pour.when, push.when], [taken, taken]);
    assert.equal(motions[push.drives[0].motion].node, `pivot:${id}-glas`);
    assert.equal(liquids[id].node, `pivot:${id}-trank`);
    assert.ok(pour.drives[0].fill < liquids[id].fill, `${id} wird nicht weniger`);
  }
});

test("FA-E-33: Die Tischplatte ist fein an den Spuren, grob daneben und ohne Lücken", () => {
  const marks = [cut([[-0.05, 0.03], [0.04, -0.02]]), ring([0.05, 0.05], 0.03, { heat: 1 })];
  const g = sheet(createKit("probe").kit, { at: [0, 0], size: [0.4, 0.2], tiles: [2, 1], depth: 7, open: 16, uv: (x, z) => [x, z], spot: (x, z) => { const s = { h: 0, wear: 0, dirt: 0, tone: 0 }; for (const m of marks) if (x > m.box[0] && z > m.box[1] && x < m.box[2] && z < m.box[3]) m.at(x, z, s); return s; } });
  const index = [...g.index!.array], p = g.attributes.position, edges = new Map<string, number>();
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) { const a = index[i + k], b = index[i + ((k + 1) % 3)], key = a < b ? `${a}-${b}` : `${b}-${a}`; edges.set(key, (edges.get(key) ?? 0) + 1); }
  const onRim = (v: number) => Math.abs(p.getX(v)) > 0.1999 || Math.abs(p.getZ(v)) > 0.0999;
  for (const [key, uses] of edges) if (uses === 1) assert.ok(key.split("-").map(Number).every(onRim), `Lücke an ${key}`);
  assert.ok(index.length / 3 > 600 && index.length / 3 < 2 * 256 * 128 * 0.4, `${index.length / 3} Dreiecke`);
});
