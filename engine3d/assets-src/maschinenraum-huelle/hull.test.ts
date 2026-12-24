// Die Hülle gegen den Grundriss: Öffnungen, Gruben und Träger stehen dort, wo die Nachbarpakete sie erwarten.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Vector3, type Mesh } from "three";
import { readBuilt } from "../../src/world/testMeshes.ts";
import { COLUMNS, CROSS, CROSS_WIDTH, D, DOOR, FLUES, FRONT, GIRDER, GRATES, H, SHAFT, W } from "./layout.ts";
import { DEPTH } from "./walls.ts";

const plan = JSON.parse(fs.readFileSync("tools/content3d/grundriss.json", "utf8")).maschinenraum as { hoehe_cm: number; rahmen: { umriss: number[][] }; hotspots: Record<string, { box: number[] }>; objekte: Record<string, number[]> };
const same = (actual: readonly number[], expected: number[], what: string) => expected.forEach((v, i) => assert.ok(Math.abs(actual[i]! - v) < 1e-6, `${what}: ${actual[i]} statt ${v}`));
const box = (name: string) => { const b = plan.objekte[name]!; return [...b.slice(0, 4).map((v) => v * 0.005), ...b.slice(4).map((v) => v / 100)]; };

test("FA-E-32: Hülle: Maße, Tür, Gruben, Träger und Stützen wie im Grundriss", () => {
  same([W, D, H], [...plan.rahmen.umriss[2]!.map((v) => v * 0.005), plan.hoehe_cm / 100], "Raum");
  const [, , y0, y1, , top] = plan.hotspots["hotspot-tuer-foyer"]!.box;
  same([DOOR.from, DOOR.to, DOOR.height], [y0! * 0.005, y1! * 0.005, top! / 100], "Tür");
  same(GRATES[0]!, box("gitterrost-links").slice(0, 4), "Grube links");
  same(GRATES[1]!, box("gitterrost-rechts").slice(0, 4), "Grube rechts");
  same([GIRDER.z0, GIRDER.z1, GIRDER.bottom, GIRDER.top], box("traeger").slice(2), "Träger");
  [1, 2].forEach((n) => { const b = box(`wandstuetze-${n}`); same([COLUMNS[n - 1]!], [(b[0]! + b[1]!) / 2], `Stütze ${n}`); });
});

test("FA-E-32: Hülle: Loch für den Siegelschacht liegt ganz hinter seinem Rahmen und ist groß genug für das Futter", () => {
  const [x0, x1, y0, y1] = SHAFT, frame = box("schacht (Klappe offen bis y 90)");
  assert.ok(x0 > frame[0]! + 0.02 && x1 < frame[1]! - 0.02 && y0 > frame[4]! + 0.02 && y1 < frame[5]! - 0.02, "Kante des Lochs schaut hervor");
  assert.ok(x0 <= 7.2 && x1 >= 7.8 && y0 <= 0.42 && y1 >= 0.86, "Futter des Schachts passt nicht hinein");
});

test("FA-E-32: Hülle: kein Träger steht in den Säulen der Rauchrohre", () => {
  // Rohr 10 cm Radius, mit Kragen 20 cm frei gehalten
  for (const [x, z] of FLUES) {
    for (const at of CROSS) assert.ok(Math.abs(at - x) - CROSS_WIDTH / 2 > 0.2, `Querträger ${at} stößt an das Rauchrohr bei x ${x}`);
    assert.ok(z - GIRDER.z1 > 0.2, `Hauptträger stößt an das Rauchrohr bei z ${z}`);
  }
});

test("FA-E-32: Hülle: gebaute Blechwände ragen höchstens so weit vor wie Winkel und Gurt, die Türöffnung bleibt frei", async () => {
  const root = await readBuilt("maschinenraum-huelle"), p = new Vector3();
  let deepest = 0, count = 0;
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || (mesh.material as { name: string }).name !== "mat:nietenstahl-wand") return;
    const at = mesh.geometry.attributes.position!;
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld);
      // Die Decke trägt dasselbe Material
      if (p.y > H - 0.1) continue;
      count++;
      deepest = Math.max(deepest, Math.min(p.x, W - p.x, p.z, FRONT - p.z));
      assert.ok(!(p.x > W - 0.3 && p.z > DOOR.from + 0.002 && p.z < DOOR.to - 0.002 && p.y > 0.01 && p.y < DOOR.height - 0.002), `Blech in der Türöffnung bei ${p.toArray().map((v) => v.toFixed(3)).join("/")}`);
    }
  });
  assert.ok(count > 1000, `nur ${count} Punkte der Wand gefunden`);
  assert.ok(deepest <= DEPTH + 0.001, `Die Wand ragt ${(deepest * 100).toFixed(1)} cm vor, erlaubt sind ${(DEPTH * 100).toFixed(1)} cm`);
});
