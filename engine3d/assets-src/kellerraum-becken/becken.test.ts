// Prüft, was der Raum von Becken, Verschlüssen und Heften erwartet: Gelenke, Klickkörper und Höhen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, type Mesh, type Object3D, Vector3 } from "three";
import { MATERIAL_PREFIX } from "../../src/materials/names.ts";
import { createKit } from "../kit/index.ts";
import type { AssetDef } from "../kit/types.ts";
import hefte from "../kellerraum-hefte/index.ts";
import { GRIP, SIX, TILT } from "../kellerraum-verschluesse/valve.ts";
import becken from "./index.ts";
import { EMPTY, FRONT, GROUND, INNER, LEVELS, STEPS } from "./levels.ts";
import { MUD, skin } from "./mud.ts";
import { bed } from "./stone.ts";

const build = async (def: AssetDef): Promise<Object3D> => { const root = await def.build(createKit(def.id).kit); root.updateMatrixWorld(true); return root; };
const node = (root: Object3D, name: string): Object3D => { const found = root.getObjectByName(name); assert.ok(found, `Knoten ${name} fehlt`); return found; };
const meshes = (root: Object3D): Mesh[] => { const out: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh) out.push(o as Mesh); }); return out; };
const valve = async (metal: string): Promise<Object3D> => build(((await import(`../kellerraum-${metal}/index.ts`)) as { default: AssetDef }).default);
/** Höhen der Haut und des Bodens auf einem Raster */
const over = (f: (x: number, z: number) => number): number[] => Array.from({ length: 60 * 30 }, (_, i) => f(-INNER[0] + (2 * INNER[0] * (i % 60)) / 59, -INNER[1] + (2 * INNER[1] * Math.floor(i / 60)) / 29));

test("Vier Gelenke stecken ineinander und senken den Schlamm von Pegel zu Pegel (FA-E-32)", async () => {
  const root = await build(becken), joints = [1, 2, 3, 4].map((i) => node(root, `pivot:schlamm-${i}`)), height = () => joints[3].getWorldPosition(new Vector3()).y, seen = [height()];
  joints.forEach((j, i) => { if (i) assert.equal(j.parent, joints[i - 1]); });
  for (const [i, j] of joints.entries()) { j.position.y += STEPS[i]; root.updateMatrixWorld(true); seen.push(height()); }
  assert.deepEqual(seen.map((y) => +y.toFixed(3)), [...LEVELS, EMPTY]);
});
test("Der volle Schlamm bleibt unter dem vorderen Rand, der leere unter der Bodenplatte (FA-E-32)", () => {
  assert.ok(LEVELS[0] + Math.max(...over(skin)) < FRONT - 0.01);
  assert.ok(EMPTY + Math.max(...over(skin)) < Math.min(...over(bed)) - 0.005);
});
test("Die Hefte liegen über dem Boden, nur eine Ecke ragt über den dritten Pegel, keine über den zweiten (FA-E-32)", async () => {
  const root = await build(hefte), top = (o: Object3D) => Math.max(...meshes(o).filter((m) => !m.parent?.name.startsWith("hotspot:") && !m.name.startsWith("hotspot:")).map((m) => new Box3().setFromObject(m, true).max.y));
  const books = top(node(root, "part:hefte")), corner = top(node(root, "pivot:papierecke")), waves = over(skin);
  assert.ok(books < LEVELS[2] + Math.min(...waves), `Hefte reichen bis ${books.toFixed(3)}`);
  assert.ok(corner > LEVELS[2] + Math.max(...waves) && corner < LEVELS[1] + Math.min(...waves), `Ecke reicht bis ${corner.toFixed(3)}`);
  assert.ok(books > GROUND + 0.05);
});
test("Jeder Griff dreht frei um seine Spindel, ohne Wand und Nachbarn zu berühren (FA-E-32)", async () => {
  assert.equal(new Set(SIX.map(([metal]) => metal)).size, 6);
  for (const [metal] of SIX) {
    const root = await valve(metal), grip = node(root, `pivot:griff-${metal}`), p = new Vector3(), axis = new Vector3(0, 0, 1).applyQuaternion(grip.quaternion);
    assert.ok(node(root, `hotspot:hotspot-${metal}`));
    assert.ok(Math.abs(axis.y - Math.sin((TILT * Math.PI) / 180)) < 1e-6 && axis.z > 0, `${metal}: Spindel zeigt falsch`);
    let far = 0, back = Infinity;
    for (const m of meshes(grip)) { const at = m.geometry.attributes.position; for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i); far = Math.max(far, Math.hypot(p.x, p.y)); back = Math.min(back, p.z); } }
    // Tiefster Punkt der Drehung: der Rand oben hinten
    const deep = GRIP[2] - Math.sin((TILT * Math.PI) / 180) * far + Math.cos((TILT * Math.PI) / 180) * back;
    assert.ok(far < 0.149, `${metal}: Griff ${far.toFixed(3)} m breit, Nachbar 0,3 m entfernt`);
    assert.ok(deep > -0.065, `${metal}: Griff streift die Wand bei ${deep.toFixed(3)}`);
  }
});
test("Nichts am Becken leuchtet von selbst (FA-E-32)", async () => {
  const roots = await Promise.all([build(becken), build(hefte), ...SIX.map(([metal]) => valve(metal))]);
  assert.ok(roots.flatMap(meshes).every((m) => !m.userData.glow));
  const names = new Set(roots.flatMap(meshes).filter((m) => !m.name.startsWith("hotspot:")).map((m) => (m.material as { name: string }).name));
  assert.ok(names.has(MATERIAL_PREFIX + MUD));
  for (const name of names) assert.doesNotMatch(name, /leucht|splitter/);
});
