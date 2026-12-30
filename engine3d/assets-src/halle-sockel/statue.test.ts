// Statue auf dem zweiten Sockel: Hand, Spalt und Faden sind da, wo der Text sie braucht, und nichts ragt über den Platz hinaus.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, type BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, type Object3D, Raycaster, Vector3 } from "three";
import room from "../../kapitel3/content/rooms/halle/room.json" with { type: "json" };
import { createKit } from "../kit/index.ts";
import { statue } from "./figur.ts";
import def, { base, FLOOR, GAP, LABEL, PLINTH } from "./index.ts";
import { frontOf, pocket, THREAD } from "./tasche.ts";

const { kit } = createKit("halle-sockel-test"), cast = statue(kit), { thread } = pocket(kit, frontOf([cast.get("tuch")!, cast.get("hell")!]));
const solid = (list: readonly Object3D[]) => list.map((o) => { o.updateMatrixWorld(true); (o as Mesh).material = new MeshBasicMaterial({ side: DoubleSide }); return o; });
const meshes = new Map([...cast].map(([name, g]) => [name, solid([new Mesh(g)])[0]!])), all = [...meshes.values()], plinth = solid(base(kit));
const pointsOf = (g: BufferGeometry) => Array.from({ length: g.attributes.position!.count }, (_, i) => new Vector3().fromBufferAttribute(g.attributes.position!, i));
/** Erster Treffer eines Strahls: Abstand und Netz */
const hit = (list: Object3D[], from: Vector3, dir: Vector3) => new Raycaster(from, dir.normalize(), 0, 9).intersectObjects(list, false)[0];

test("FA-E-31: Die offene Hand auf dem zweiten Sockel liegt auf rund 1,2 m und ist von vorn und von oben frei", () => {
  const hand = pointsOf(cast.get("haut")!).filter((p) => p.x > 0.12), tips = hand.sort((a, b) => b.z - a.z).slice(0, 12), tip = tips.reduce((s, p) => s.add(p), new Vector3()).divideScalar(tips.length), high = PLINTH.h + tip.y;
  assert.ok(high > 1.1 && high < 1.35, `Fingerspitzen auf ${high.toFixed(2)} m`);
  assert.ok(tip.z > 0.12, `Hand kommt nur ${tip.z.toFixed(2)} m nach vorn`);
  for (const from of [new Vector3(tip.x, tip.y, 1.5), new Vector3(tip.x, tip.y + 1, tip.z - 0.012), new Vector3(0, 1, 1.5)]) assert.equal(hit(all, from, tip.clone().sub(from).setZ(from.y > 1.5 ? 0 : tip.z - from.z))?.object, meshes.get("haut"), `verdeckt von ${from.toArray().join("/")}`);
});

test("FA-E-32: Unter der Platte des zweiten Sockels passt vorn ein Zettel, daneben steht der Sockel auf", () => {
  const inward = new Vector3(0, 0, -1), deep = (x: number, y: number) => 1 - PLINTH.d / 2 - (hit(plinth, new Vector3(x, y, 1), inward)?.distance ?? 9);
  for (let x = -0.15; x <= 0.15; x += 0.05) for (const y of [FLOOR + 0.001, (FLOOR + GAP.h) / 2, GAP.h - 0.001]) assert.ok(-deep(x, y) > 0.15, `bei ${x.toFixed(2)}/${y.toFixed(3)} nur ${(-deep(x, y)).toFixed(3)} m tief`);
  for (const x of [-0.3, 0.3]) assert.ok(-deep(x, 0.005) < 0.02, `bei ${x} steht nichts auf dem Boden`);
  assert.ok(GAP.h - FLOOR >= 0.01 && GAP.h <= 0.02, `Spalt von ${GAP.h - FLOOR} m: zu eng für Papier oder so hoch, dass der Sockel schwebt`);
});

test("FA-E-32: Der Faden hängt aus der Tasche der Statue und liegt überall frei", () => {
  const box = new Box3().setFromObject(new Mesh(thread)), line = pointsOf(thread).filter((_, i) => i % 5 === 0), buried = line.filter((p) => (hit(all, new Vector3(p.x, p.y, 1), new Vector3(0, 0, -1))?.distance ?? 9) < 1 - p.z - 2 * THREAD.radius - 0.001);
  assert.ok(box.max.y > 0.86 && box.min.y < 0.4, `von ${box.max.y.toFixed(2)} bis ${box.min.y.toFixed(2)} m`);
  assert.deepEqual(buried.map((p) => p.toArray().map((v) => v.toFixed(3)).join("/")), []);
});

test("FA-E-32: Die Statue bleibt über ihrem Sockel, und alles zusammen hält Maß und Dreiecke ein", () => {
  const box = new Box3();
  for (const o of all) box.expandByObject(o);
  assert.ok(Math.max(-box.min.x, box.max.x, -box.min.z, box.max.z) < PLINTH.w / 2, `ragt über: ${[...box.min.toArray(), ...box.max.toArray()].map((v) => v.toFixed(2)).join(" ")}`);
  assert.ok(box.max.y + PLINTH.h <= 2.1 && def.budget.triangles <= 45000 && def.budget.size.every((v, i) => v <= [0.7, 2.1, 0.7][i]!));
});

test("FA-E-32: Auf dem Schild des zweiten Sockels steht Satz für Satz, was der Klick vorliest", () => {
  const read = String(room.hotspots["hotspot-sockel"].verbs.use[0]!.else![0]!.text).replace(/[„“]/g, "").split(".").map((s) => s.trim().toUpperCase()).filter(Boolean);
  assert.deepEqual(LABEL, read);
});
