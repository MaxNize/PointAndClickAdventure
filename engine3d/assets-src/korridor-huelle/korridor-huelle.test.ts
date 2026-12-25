import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { SIGNS } from "../fenster-rund/signs.ts";
import { SKY } from "../aussicht-korridor/brush.ts";
import { STAND } from "../wandpfeiler/pillar.ts";
import { TALL } from "../wandpfeiler/elder.ts";
import { BAND, capsule, COLUMN, DADO, FRONT, METALS, PILLAR, ROOM, WINDOW } from "./measures.ts";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../../hauptspiel/world3d/korridor/${name}.json`, import.meta.url), "utf8"));
type Asset = { id: string; at: [number, number]; elevation?: number };
const base = read("base") as { assets: Asset[]; frame: { height: number; outline: [number, number][] }; cameras: { standard: { position: number[] } } };
const { lights } = read("lights") as { lights: Record<string, { position?: number[]; target?: number[] }> };
const PER_METRE = 200;

test("FA-E-33: Fenster und Pfeiler des Korridors überschneiden sich nicht", () => {
  for (const w of WINDOW.x) for (const p of PILLAR.x) assert.ok(Math.abs(w - p) >= WINDOW.width / 2 + WINDOW.ring + PILLAR.width / 2 - 0.02, `Fenster ${w} trifft Pfeiler ${p}`);
  assert.ok(WINDOW.sill > DADO.top + 0.05, "Bank liegt über dem Gurt");
  assert.ok(WINDOW.sill + WINDOW.height + WINDOW.ring < ROOM.height, "Ring bleibt unter der Decke");
});

test("FA-E-33: Hülle und base.json nennen dieselben Fenster, Säulen und Wände", () => {
  for (const [i, x] of WINDOW.x.entries()) {
    const asset = base.assets.find((a) => a.id === `fenster-hoch-${i + 1}`)!;
    assert.ok(Math.abs(asset.at[0] / PER_METRE - x) < 0.001, asset.id);
    assert.equal(asset.elevation, WINDOW.sill);
  }
  for (const [i, id] of ["saeule-gold", "saeule-blei"].entries()) assert.deepEqual(base.assets.find((a) => a.id === id)!.at.map((v) => v / PER_METRE), [COLUMN.x[i], COLUMN.z]);
  assert.equal(base.frame.height, ROOM.height);
  assert.deepEqual([Math.min(...base.frame.outline.map((p) => p[0])), Math.max(...base.frame.outline.map((p) => p[0]))], [ROOM.left, ROOM.right].map((x) => Math.round(x * PER_METRE)));
});

test("FA-E-33: Sieben Pfeiler tragen sieben verschiedene Metalle, jedes mit Zeichen", () => {
  const all = [...METALS.wall, ...METALS.front];
  assert.equal(new Set(all).size, 7);
  assert.equal(METALS.wall.length, PILLAR.x.length);
  for (const metal of all) assert.ok(SIGNS[metal], metal);
  assert.ok(STAND + TALL < PILLAR.capital, "Der Ahn passt unter das Kapitell");
});

test("FA-E-33: Das dunkle Band liegt unter den Säulen, die Säulen stehen im gespiegelten Boden", () => {
  assert.ok(BAND.from < COLUMN.z && COLUMN.z < BAND.to);
  assert.ok(COLUMN.z < Math.max(...base.frame.outline.map((p) => p[1])) / PER_METRE);
});

test("FA-E-33: Die Schattenkarte der Sonne reicht bis in die vordere rechte Ecke", () => {
  const { position: p, target: t } = lights.sonne, d = p!.map((v, i) => t![i] - v), l = Math.hypot(...d);
  const depth = (q: number[]) => q.reduce((sum, v, i) => sum + ((v - p![i]) * d[i]) / l, 0);
  assert.ok(depth([ROOM.right, 0, 7.6]) < 19, "höchstens 19 m ab Lampe");
  assert.ok(depth([WINDOW.x[0], WINDOW.sill + WINDOW.height, -WINDOW.depth]) > 0.5, "das erste Fenster liegt vor der Lampe");
});

test("FA-E-33: Die Aussicht bleibt in Sichtweite der Kamera, das Fenster hat den Umriss der Vorlage", () => {
  const camera = base.cameras.standard.position;
  assert.ok(Math.hypot(camera[2] + SKY, 14) < 60);
  assert.ok(FRONT < camera[2]);
  const ys = capsule().map((q) => q[1]);
  assert.ok(Math.abs(Math.min(...ys)) < 0.01 && Math.abs(Math.max(...ys) - WINDOW.height) < 0.01);
});
