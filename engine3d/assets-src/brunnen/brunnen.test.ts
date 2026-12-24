// Wasser, Puls und Klickkörper des Brunnens: Zahlen, die man im Bild erst spät bemerkt.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Mesh, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { WATER } from "./basin.ts";
import { hatClip } from "./hat.ts";
import { hotspotShape } from "./hotspot.ts";
import { BOWS, bow, JET, onBow } from "./water.ts";

const { kit } = createKit("brunnen");
const world = JSON.parse(fs.readFileSync(new URL("../../world3d/foyer/brunnen.json", import.meta.url), "utf8")) as { motions: Record<string, { keys: [number, number][] }> };

test("FA-E-32: Brunnen: Strahl ist eine Wurfbahn von der Düse in den Wasserspiegel", () => {
  const at = (t: number) => onBow(t), dt = 0.01;
  for (const t of [0.2, 0.5, 0.8]) {
    const bend = (k: 1 | 2) => at(t + dt)[k] - 2 * at(t)[k] + at(t - dt)[k];
    assert.ok(Math.abs(bend(2)) < 1e-9, "waagerecht gleich schnell");
    assert.ok(Math.abs(bend(1) - (at(0.5 + dt)[1] - 2 * at(0.5)[1] + at(0.5 - dt)[1])) < 1e-9 && bend(1) < 0, "überall gleich beschleunigt, nach unten");
  }
  assert.ok(Math.abs(JET.y + at(1)[1] - WATER.pool) < 1e-6);
  assert.ok(JET.reach + 0.1 < WATER.poolRadius, "der Schaum passt ins Becken");
});

test("FA-E-32: Brunnen: Auch im tiefsten Puls taucht jeder Strahl ein", () => {
  const depth = WATER.pool - JET.y, keys = Object.values(world.motions).flatMap((m) => m.keys.map((k) => k[1])), least = Math.min(...keys);
  assert.equal(Object.keys(world.motions).length, BOWS.length);
  for (let i = 0; i < BOWS.length; i++) for (const g of bow(kit, `bogen${i}`)) { g.computeBoundingBox(); assert.ok(g.boundingBox!.min.y * least < depth, `Strahl ${i + 1} endet bei ${(g.boundingBox!.min.y * least).toFixed(3)} über dem Spiegel ${depth.toFixed(3)}`); }
});

test("FA-E-32: Brunnen: Partyhut kommt genau auf dem Kopf zur Ruhe", () => {
  const clip = hatClip();
  assert.equal(clip.duration, 0.5);
  const last = clip.tracks.map((t) => [...t.values.slice(-t.getValueSize())].map((v) => Math.round(v * 1e6) / 1e6 + 0));
  assert.deepEqual(last, [[0, 0, 0], [0, 0, 0, 1], [1, 1, 1]]);
});

test("FA-E-32: Brunnen: Klickkörper lässt das Tor neben Putto und Säule frei", () => {
  const body = new Mesh(hotspotShape(kit)), ray = new Raycaster(), eye = new Vector3(0, 2.2, 8.2); // Standardkamera, vom Brunnen aus
  const hits = (x: number, y: number, z: number) => { ray.set(eye, new Vector3(x, y, z).sub(eye).normalize()); return ray.intersectObject(body).length > 0; };
  assert.ok(body.geometry.index!.count / 3 <= 200);
  for (const [name, x, y] of [["Kopf", 0, 1.5], ["Lupe", -0.25, 1.55], ["Säule", 0, 0.7], ["Rand", -0.95, 0.44]] as const) assert.ok(hits(x, y, 0), name);
  // Torfläche liegt 5,3 m hinter dem Brunnen, 2,9 m breit
  for (const [x, y] of [[-1, 1.2], [1, 1.2], [-1.2, 2.4], [1.2, 2.4], [0.9, 0.9], [-1.2, 0.15], [1.2, 0.15]] as const) assert.ok(!hits(x, y, -5.3), `Tor bei ${x}/${y}`);
});
