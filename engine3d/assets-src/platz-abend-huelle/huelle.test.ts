import assert from "node:assert/strict";
import { test } from "node:test";
import { type Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { WALK } from "../platz-abend-kleines/plan.ts";
import huelle from "./index.ts";
import { edgeAt, HOLLOW, REACH, STANDS } from "./plan.ts";

const kit = createKit("platz-abend-huelle").kit, root = await huelle.build(kit), stone: Mesh[] = [], down = new Vector3(0, -1, 0), ray = new Raycaster();
let click: Mesh | undefined;
root.updateMatrixWorld(true);
root.traverse((o) => { const m = o as Mesh; if (!m.isMesh) return; m.material = new MeshBasicMaterial(); if (/hotspot/.test(`${m.name} ${m.parent?.name}`)) click = m; else stone.push(m); });
/** Höhe des Bodens, von oben gesehen */
const floor = (x: number, z: number): number | undefined => { ray.set(new Vector3(x, 3, z), down); return ray.intersectObjects(stone, false)[0]?.point.y; };
const inHollow = (x: number, z: number) => Math.hypot((x - HOLLOW.x) / HOLLOW.half[0], (z - HOLLOW.z) / HOLLOW.half[1]) < 1.12;
const grid = function* (x0: number, x1: number, z0: number, z1: number, step: number) { for (let z = z0; z <= z1; z += step) for (let x = x0; x <= x1; x += step) yield [x, z] as const; };

test("FA-E-32: Wo jemand geht oder etwas steht, trägt der Boden am Abendplatz auf Höhe null", () => {
  const areas = [[...WALK.x, ...WALK.z], ...STANDS] as [number, number, number, number][];
  for (const [x0, x1, z0, z1] of areas) for (const [x, z] of grid(x0 + 0.03, x1, z0 + 0.03, z1, 0.37)) {
    if (inHollow(x, z)) continue;
    const y = floor(x, z);
    // Splitt darf unter der Sohle verschwinden. In einer Fuge geht es tiefer.
    assert.ok(y !== undefined && y < 0.045 && y > -0.17, `x ${x.toFixed(2)}, z ${z.toFixed(2)}: ${y}`);
  }
  const all = [...grid(WALK.x[0], WALK.x[1], WALK.z[0], WALK.z[1], 0.23)].filter(([x, z]) => !inHollow(x, z)).map(([x, z]) => floor(x, z)!), low = all.filter((y) => y < -0.045).length;
  assert.ok(low / all.length < 0.05, `${low} von ${all.length} Stellen liegen unter den Sohlen`);
});
test("FA-E-32: Der Boden am Abendplatz hat bis zur Kante keine Löcher und keine ebene Fläche", () => {
  const heights: number[] = [];
  for (const [x, z] of grid(REACH.x[0] + 0.4, REACH.x[1] - 0.4, 0, REACH.z[1] - 0.4, 0.67)) {
    if (z < edgeAt(kit.noise, x) + 0.35) continue;
    const y = floor(x, z);
    assert.ok(y !== undefined, `Loch bei x ${x.toFixed(2)}, z ${z.toFixed(2)}`);
    heights.push(y);
  }
  // Kein Quadratmeter gleicht dem nächsten: Nachbarn liegen verschieden hoch.
  const same = heights.slice(1).filter((y, i) => Math.abs(y - heights[i]!) < 1e-4).length;
  assert.ok(same / heights.length < 0.02, `${same} von ${heights.length} Nachbarn liegen genau gleich hoch`);
});
test("FA-E-32: Der Rest steht in einer Senke, die breiter ist als er, und sein Fuß steckt in der Asche", () => {
  for (const side of [-1, 1]) {
    assert.ok(floor(HOLLOW.x + side * 1.2, HOLLOW.z)! < -0.07, "seitlich des Steins ist der Boden eingesunken");
    assert.ok(floor(HOLLOW.x + side * HOLLOW.foot[0], HOLLOW.z)! > 0.005, "am Stein liegt die Asche über seinem Fuß");
  }
});
test("FA-E-31: Senke und Krater hinter der Kante sind ein gemeinsames Klickziel", () => {
  const hits = (from: Vector3, to: Vector3) => { ray.set(from, to.clone().sub(from).normalize()); return ray.intersectObject(click!, false).length > 0; }, eye = new Vector3(6, 1.35, 13.6);
  assert.ok(hits(eye, new Vector3(HOLLOW.x + 1.3, 0.05, HOLLOW.z)));
  assert.ok(hits(eye, new Vector3(0, -1.6, -30.9)));
});
