// Prüft, was der Raum von Zylinder, Regal, Pult, Tür und Vordergrund erwartet: Klickkörper, Lage zueinander und freie Flächen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, type Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import type { AssetDef } from "../kit/types.ts";
import glaeser, { ROW } from "../kellerraum-glaeser/index.ts";
import pult from "../kellerraum-pult/index.ts";
import tuer from "../kellerraum-tuer/index.ts";
import vordergrund, { under } from "../kellerraum-vordergrund/index.ts";
import wand from "../kellerraum-wand/index.ts";
import zettel from "../kellerraum-zettel/index.ts";
import zylinder from "../kellerraum-zylinder/index.ts";
import regal from "./index.ts";
import { AT, GAP, LEVELS, SHELF } from "./shelf.ts";

/** Baut ein Asset und stellt es an seinen Ort im Raum (x, z in Metern) */
const build = async (def: AssetDef, [x, z]: readonly [number, number] = [0, 0]): Promise<Object3D> => { const root = await def.build(createKit(def.id).kit); root.position.set(x, 0, z); root.updateMatrixWorld(true); return root; };
const PLACES = { zylinder: [6.5, 0.7], pult: [7, 2.6], tuer: [0.3, 4.3] } as const;
const all = (): Promise<Object3D[]> => Promise.all([build(zylinder, PLACES.zylinder), build(regal, AT.regal), build(glaeser, AT.glaeser), build(zettel, AT.zettel), build(pult, PLACES.pult), build(tuer, PLACES.tuer), build(wand), build(vordergrund)]);
const seen = (root: Object3D): Mesh[] => { const out: Mesh[] = []; root.traverse((o) => { if ((o as Mesh).isMesh && !o.name.startsWith("hotspot:")) out.push(o as Mesh); }); return out; };
const bounds = (root: Object3D): Box3 => seen(root).reduce((box, m) => box.union(new Box3().setFromObject(m, true)), new Box3());
const material = (m: Mesh): string => (m.material as { name: string }).name;
const hit = (root: Object3D, id: string): Box3 => { const found = root.getObjectByName(`hotspot:${id}`); assert.ok(found, `Klickkörper ${id} fehlt`); return new Box3().setFromObject(found, true); };

test("Jedes Klickziel der Möbel hat einen Klickkörper über dem, was man sieht (FA-E-32)", async () => {
  const [cylinder, shelf, jars, note, desk, door] = await all();
  for (const [root, id] of [[cylinder, "hotspot-zylinder"], [shelf, "hotspot-regal"], [jars, "hotspot-glaeser"], [note, "hotspot-zettel"], [door, "hotspot-tuer"]] as const) assert.ok(hit(root!, id).intersectsBox(bounds(root!)), id);
  const cup = hit(desk!, "hotspot-tasse"), top = bounds(desk!).max.y;
  assert.ok(cup.min.y > 0.8 && cup.min.y < 0.87 && cup.max.y >= top, "Die Tasse steht auf der Platte");
});
test("Die Mitte der Rückwand bleibt frei (FA-E-32)", async () => {
  const free = new Box3(new Vector3(3.05, 1.1, 0), new Vector3(5.95, 2.8, 3.2));
  for (const root of await all()) for (const m of seen(root)) {
    const at = m.geometry.attributes.position, p = new Vector3();
    for (let i = 0; i < at.count; i++) assert.ok(!free.containsPoint(p.fromBufferAttribute(at, i).applyMatrix4(m.matrixWorld)), `${material(m)} bei ${p.toArray().map((v) => v.toFixed(2)).join(" / ")}`);
  }
});
test("Die Gläser stehen auf dem untersten Boden zwischen den Pfosten, die Schilder zeigen zur Wand (FA-E-32)", async () => {
  const box = bounds(await build(glaeser, AT.glaeser)), [x, z] = AT.regal, inner = SHELF.w / 2 - 0.055;
  assert.ok(Math.abs(box.min.y - LEVELS[0]) < 0.006 && box.max.y < LEVELS[1] - 0.03 - SHELF.sag![1]!, `Höhe ${box.min.y.toFixed(3)} bis ${box.max.y.toFixed(3)}`);
  assert.ok(box.min.x > x - inner && box.max.x < x + inner && box.min.z > z - SHELF.d / 2 + 0.02 && box.max.z < z + SHELF.d / 2, `Seiten ${box.min.x.toFixed(3)} bis ${box.max.x.toFixed(3)}, Tiefe ${box.min.z.toFixed(3)} bis ${box.max.z.toFixed(3)}`);
  const away = ROW.map(([, , , , turn]) => Math.cos((turn * Math.PI) / 180));
  assert.ok(away.every((c) => c < 0.4), "Ein Schild zeigt nach vorn");
  assert.equal(away.filter((c) => c > -0.9).length, 2, "Genau zwei stehen schräg");
});
test("In der Bücherreihe fehlt ein Stück, davor hängt der Zettel nicht (FA-E-32)", async () => {
  const root = await build(regal), ray = new Raycaster(), y = LEVELS[GAP.level] + 0.1, books = seen(root).filter((m) => /leder|stoff|papier|tafel/.test(material(m)));
  const front = (x: number): number => { ray.set(new Vector3(x, y, 1), new Vector3(0, 0, -1)); return ray.intersectObjects(books, false).length; };
  for (let x = GAP.from + 0.02; x < GAP.to - 0.02; x += 0.02) assert.equal(front(x), 0, `Bei ${x.toFixed(2)} steht etwas in der Lücke`);
  assert.ok(front(GAP.from - 0.1) + front(GAP.from - 0.14) + front(GAP.from - 0.18) > 0);
  const note = bounds(await build(zettel, AT.zettel)), shelf = bounds(await build(regal, AT.regal));
  assert.ok(note.min.x > AT.regal[0] + GAP.to - 0.02 && note.min.z > AT.regal[1] + SHELF.d / 2 - 0.035 && note.max.y < shelf.max.y);
});
test("Aus der Standardkamera verdeckt der Vordergrund weder Tür noch Mitte der Rückwand (FA-E-32)", async () => {
  // Kamera bei y 2,0 und z 9,4, sie folgt Vita bis x 1,5. Die Sichtlinie trifft die Vorderkante des Bogens bei z 7,2.
  const cross = (eye: number, [x, y, z]: readonly [number, number, number]) => { const t = (9.4 - 7.2) / (9.4 - z); return [eye + (x - eye) * t, 2 + (y - 2) * t] as const; };
  for (const point of [[0.35, 0.1, 4.3], [0.35, 1.2, 4.3], [0.35, 1.7, 4.3]] as const) { const [x, y] = cross(1.5, point); assert.ok(y < under(x), `Tür bei ${point[1]} m verdeckt`); }
  for (const x of [3.05, 5.95]) { const [at, y] = cross(4, [x, 2.8, 0]); assert.ok(y < under(at), "Bogen steht vor der Rückwand"); }
  const pipes = seen(await build(vordergrund)).filter((m) => material(m).endsWith("gusseisen")), low = Math.min(...pipes.map((m) => new Box3().setFromObject(m, true).min.y));
  assert.ok(low > cross(4, [5.95, 2.8, 0])[1], `Rohre reichen bis ${low.toFixed(2)}`);
});
test("Nichts an den Möbeln leuchtet oder ist golden (FA-E-32)", async () => {
  for (const m of (await all()).flatMap(seen)) { assert.ok(!m.userData.glow); assert.doesNotMatch(material(m), /gold|messing|leucht|splitter/); }
});
