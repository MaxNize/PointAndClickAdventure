// Der Rahmen muss an der Wand sitzen, tief geschnitzt sein und den Weg ins Bild frei lassen.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { DoubleSide, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { DEPTH, FRAME, OPENING, REAR, STEP } from "./masse.ts";
import { frame } from "./rahmen.ts";

const root = new Group().add(...frame(createKit("gemaelde").kit)), meshes: Mesh[] = [], both = new MeshBasicMaterial({ side: DoubleSide });
root.updateMatrixWorld(true);
root.traverse((o) => { if (o instanceof Mesh) { o.material = both; meshes.push(o); } });
const hit = (from: [number, number, number], to: [number, number, number], far = 3) => new Raycaster(new Vector3(...from), new Vector3(...to), 0, far).intersectObjects(meshes, false)[0]?.point;
/** Punkte einer Seite des Rahmens oberhalb der Sockel, ohne die Rückseite aus Rohholz. */
const SIDES = { links: (x: number, y: number) => x < -OPENING.half && y > 0.5 && y < OPENING.top, rechts: (x: number, y: number) => x > OPENING.half && y > 0.5 && y < OPENING.top, oben: (x: number, y: number) => y > OPENING.top && y < FRAME.top && Math.abs(x) < 2 };
const reach = (within: (x: number, y: number) => boolean) => { let low = 9, high = -9; for (const m of meshes) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) > -0.01 && within(p.getX(i), p.getY(i))) { low = Math.min(low, p.getZ(i) + root.position.z); high = Math.max(high, p.getZ(i) + root.position.z); } } return [low, high]; };

for (const [name, within] of Object.entries(SIDES)) test(`FA-E-32: gemaelde: Rahmen berührt ${name} die Wand und ist mindestens 20 cm tief geschnitzt`, () => {
  const [low, high] = reach(within);
  assert.ok(low <= 0.0005, `hängt ${(low * 100).toFixed(1)} cm vor der Wand`);
  assert.ok(high >= 0.2 && high <= DEPTH + 0.03, `Relief ${(high * 100).toFixed(1)} cm`);
});

test("FA-E-32: gemaelde: die Öffnung ist von vorn und von innen frei", () => {
  const blocked: string[] = [], e = 0.004;
  for (let i = 0; i <= 40; i++) for (let j = 0; j <= 30; j++) {
    const x = (OPENING.half - e) * (i / 20 - 1), y = OPENING.bottom + 0.012 + ((OPENING.top - e - OPENING.bottom - 0.012) * j) / 30;
    if (hit([x, y, 1], [0, 0, -1])) blocked.push(`${x.toFixed(2)} / ${y.toFixed(2)}`);
  }
  assert.deepEqual(blocked, []);
});

test("FA-E-32: gemaelde: Stufe und Schwelle steigen mit dem Boden, auf dem Lio geht", () => {
  type Ramp = { area: [number, number][]; from: { y: number }; to: { y: number; h: number } };
  const { floor: [ramp] } = (JSON.parse(fs.readFileSync(new URL("../../world3d/galerie/base.json", import.meta.url), "utf8")) as { frame: { floor: Ramp[] } }).frame, wrong: string[] = [];
  // 1 Einheit = 0,5 cm. Der Boden steigt schräg, die Tritte liegen höchstens einen Tritt daneben, die Schwelle genau auf seiner Höhe.
  const slope = (z: number) => ramp.to.h * Math.max(0, Math.min(1, (z / 0.005 - ramp.from.y) / (ramp.to.y - ramp.from.y)));
  for (const x of [-1.65, -1.2, -0.6, 0, 0.8, 1.65]) for (const z of [0.29, 0.2, 0.11, 0.09, 0.02, -0.04]) {
    const top = hit([x, 0.6, z], [0, -1, 0], 1)?.y ?? 0, want = z > STEP.middle ? STEP.rise : 2 * STEP.rise;
    if (Math.abs(top - want) > 0.004 || Math.abs(top - slope(z)) > STEP.rise + 0.004) wrong.push(`${x} / ${z}: Boden ${slope(z).toFixed(3)}, Stufe ${top.toFixed(3)}`);
  }
  assert.deepEqual(wrong, []);
  assert.equal(2 * STEP.rise, ramp.to.h);
  assert.deepEqual(ramp.area.map(([x]) => Math.round(Math.abs(x - 960) * 0.5) / 100), ramp.area.map(() => STEP.half));
});

test("FA-E-32: gemaelde: von innen fasst Rohholz die Öffnung ringsum ein", () => {
  for (const [x, y] of [[-1.75, 1], [-1.75, 2.6], [1.75, 0.4], [1.75, 2.6], [-1.2, 3.21], [0, 3.21], [1.4, 3.21]]) { const at = hit([x, y, -1], [0, 0, 1]); assert.ok(at && at.z < REAR.back + 0.02, `${x} / ${y}: ${at?.z ?? "nichts"}`); }
});
