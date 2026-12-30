// Der Rest des Steins: dieselben Risse wie am alten Platz, hohl, von vorn rechts einsehbar und nirgends durchbrochen.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { type Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import { cracks } from "../platz-stein/cracks.ts";
import asset from "./index.ts";
import { angleOf, around, heightOf, HOME, inner, rimAt, ROUND, SCALE, SMOOTH } from "./plan.ts";
import { inside, outside } from "./shell.ts";

const { kit } = createKit("platz-abend-stein"), old = createKit("platz-stein").kit, root = await asset.build(kit) as Object3D;
root.updateMatrixWorld(true);
const { at, skin } = outside(kit, old), hollow = inside(kit), flat = ([x, , z]: V3) => Math.hypot(x, z);
/** Erster Treffer eines Strahls auf Sichtbarem, ohne die drei Fassungen der Risse */
const shapes: Mesh[] = [];
root.getObjectByName("part:heute-stein")!.traverse((o) => { if ((o as Mesh).isMesh && !o.name.startsWith("hotspot:")) shapes.push(o as Mesh); });
const hit = (from: V3, to: V3) => { const a = new Vector3(...from), ray = new Raycaster(a, new Vector3(...to).sub(a).normalize()); return ray.intersectObjects(shapes, false)[0]?.point; };

test("FA-E-32: Der Rest trägt die zwei großen Risse des Incendiums an denselben Stellen, und sie sind offene Spalten", () => {
  const { lines } = cracks(old, old.rng("incendium-nah"));
  let seen = 0, open = 0;
  for (const line of lines.slice(0, 2)) for (const { x, y, w } of line) {
    const a = angleOf(x), h = heightOf(y);
    if (w < 0.3 || h < 0.05 || h > rimAt(a) - 0.1) continue;
    seen++;
    if (flat(skin(x, y)) - flat(at(x, y)) > 0.015) open++;
  }
  // Am oberen Ende ist die Wand für einen tiefen Riss manchmal zu dünn.
  assert.ok(seen > 30 && open > 0.9 * seen, `${open} von ${seen} Stellen offen`);
});

test("FA-E-32: Der Rest ist hohl und nirgends durchbrochen: Zwischen Haut und Höhlung bleibt überall Stein", () => {
  let least = Infinity;
  for (let a = -Math.PI; a < Math.PI; a += 0.04) for (let h = 0.45; h < rimAt(a) - 0.02; h += 0.03) {
    const out = flat(at(HOME.x + a * ROUND * SCALE, HOME.y + h * SCALE)), hole = flat(around(a, h, inner(h), 0));
    least = Math.min(least, out - hole);
    assert.ok(hole > 0.2, "die Höhlung schließt sich");
  }
  assert.ok(least > 0.02, `dünnste Stelle ${least.toFixed(3)} m`);
});

test("FA-E-32: Aus der nahen Ansicht sieht man durch die Lücke vorn rechts auf die Glut der Rückwand, aus der Totale nie hindurch", () => {
  const near = hit([1.3, 1.7, 2.75], [0.12, 1.02, -0.3]);
  assert.ok(near && near.z < -0.2, `Blick endet bei z ${near?.z.toFixed(2)}`);
  for (let a = -1.5; a <= 1.5; a += 0.1) for (let h = 0.1; h < rimAt(a) - 0.06; h += 0.1) {
    const [x, y, z] = around(a, h, 0.6, 0);
    assert.ok(hit([0, 1.35, 10.35], [x, y, z]), `Loch bei ${x.toFixed(2)}/${y.toFixed(2)}`);
  }
  assert.ok(hollow.wall.done().index!.count > 3000);
});

test("FA-E-32: Vorn ist auf 1,1 m eine glatte Fläche, darüber steht noch Stein", () => {
  const dents = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const [x, y] = [SMOOTH.x + i * 0.55, SMOOTH.y + j * 0.55]; dents.push(flat(at(x, y)) - flat(around(angleOf(x), heightOf(y), 1, 0))); }
  assert.ok(Math.max(...dents) - Math.min(...dents) < 0.025, `${(Math.max(...dents) - Math.min(...dents)).toFixed(3)} m uneben`);
  assert.ok(rimAt(angleOf(SMOOTH.x)) > heightOf(SMOOTH.y) + 0.1);
});

test("FA-E-32: Der Körper ist ein Teil, die drei Fassungen der Risse sind eigene und bleiben sparsam", () => {
  const many = (name: string) => { let n = 0; root.getObjectByName(name)!.traverse((o) => { const { geometry } = o as Mesh; if (geometry && !o.name.startsWith("hotspot:")) n += geometry.index!.count / 3; }); return n; };
  for (const id of ["stein-1", "stein-2", "stein-3"]) assert.ok(many(`part:${id}`) > 300 && many(`part:${id}`) < 9000, `${id}: ${many(`part:${id}`)}`);
  assert.ok(many("part:heute-stein") < 48_000, `${many("part:heute-stein")}`);
});

test("FA-E-86: Der Raum schaltet jedes Teil des Steins, in der Erinnerung ist nichts davon zu sehen", () => {
  const { parts } = JSON.parse(fs.readFileSync(path.join(ROOT, "kapitel3/world3d/platz-abend/licht.json"), "utf8")) as { parts: Record<string, { drives: { do: string; node: string; fadeMs?: number }[] }> };
  const shown = (id: string) => (parts[id]?.drives ?? []).filter((d) => d.do === "show").map((d) => d.node), nodes: string[] = [];
  root.traverse((o) => { if (o.name.startsWith("part:")) nodes.push(o.name); });
  assert.deepEqual(nodes.sort(), ["part:heute-risse", "part:heute-stein", "part:stein-1", "part:stein-2", "part:stein-3"]);
  // Der Schnitt ist hart: Blendete hier etwas aus, stünde es noch mitten in der Erinnerung.
  for (const node of ["part:heute-stein", "part:heute-risse"]) assert.ok(parts.heute!.drives.some((d) => d.node === node && d.do === "show" && !d.fadeMs), node);
  for (const id of ["stein-1", "stein-2", "stein-3"]) assert.equal(root.getObjectByName(`part:${id}`)!.parent!.name, "part:heute-risse");
  for (const id of ["stein-1", "stein-2", "stein-3"]) assert.deepEqual(shown(id), [`part:${id}`]);
  // Außerhalb der Teile hängt nichts Sichtbares, das stehen bliebe.
  assert.ok(root.children.every((o) => o.name.startsWith("part:")), root.children.map((o) => o.name || o.type).join(", "));
});
