// Hülle und Blenden des Kellerflügels: Bögen offen oder zu, Wege frei, nirgends ein Loch, Mondlicht nur durch den Schacht.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, Mesh, type MeshBasicMaterial, type Object3D, Vector3 } from "three";
import blenden from "../kellerfluegel-blenden/index.ts";
import { buildBvh } from "../kit/bvh.ts";
import { createKit } from "../kit/index.ts";
import huelle from "./index.ts";
import { ARCH, BLEND, FRONT, MOUTHS, RECESS, ROOM, SHAFT } from "./measures.ts";

const build = async (asset: typeof huelle): Promise<Object3D> => { const model = await asset.build(createKit(asset.id).kit); model.updateMatrixWorld(true); return model; };
const hull = await build(huelle), shut = await build(blenden);
/** Dreiecke eines Modells als Suchbaum. Mit `eye` zählen nur Flächen, die diesem Punkt ihre Vorderseite zeigen. */
function rays(models: readonly Object3D[], { wanted = () => true, eye }: { wanted?: (material: string) => boolean; eye?: Vector3 } = {}) {
  const out: number[] = [], [a, b, c, n] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  for (const model of models) model.traverse((o) => {
    if (!(o instanceof Mesh) || o.name.startsWith("hotspot:") || !wanted((o.material as MeshBasicMaterial).name)) return;
    const p = o.geometry.attributes.position!, index = o.geometry.index!.array;
    for (let i = 0; i < index.length; i += 3) {
      [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, index[i + k]!).applyMatrix4(o.matrixWorld));
      if (!eye || n.crossVectors(b.clone().sub(a), c.clone().sub(a)).dot(eye.clone().sub(a)) > 0) out.push(...a, ...b, ...c);
    }
  });
  const tree = buildBvh(Float64Array.from(out)), hit = (from: Vector3, way: Vector3, far: number) => { const { x, y, z } = way.clone().normalize(); return tree.hit(from.x, from.y, from.z, x + 1e-9, y + 1e-9, z + 1e-9, far); };
  /** Abstand der ersten Fläche, sonst unendlich */
  const reach = (from: Vector3, way: Vector3, most = 40) => { if (!hit(from, way, most)) return Infinity; let lo = 0, hi = most; for (let i = 0; i < 18; i++) { const m = (lo + hi) / 2; if (hit(from, way, m)) hi = m; else lo = m; } return hi; };
  return { hit, reach };
}
/** Liegt der Punkt in der Öffnung eines Bogens, `edge` vom Rand weg? */
const inArch = (across: number, y: number, edge: number): boolean => y <= ARCH.spring || Math.hypot(across, y - ARCH.spring) <= ARCH.half - edge;
const all = rays([hull]), part = (name: string) => shut.getObjectByName(`part:${name}`)!, black = (material: string) => material.endsWith("holz-dunkel");

test("FA-E-31 Jede Mündung ist offen: Bis 2,3 m Tiefe steht nichts im Tunnel, und ein Gangstück von 1,3 m passt hinein", () => {
  const blocked: string[] = [];
  for (const m of MOUTHS.x) for (let dx = -0.64; dx <= 0.641; dx += 0.16) for (let y = 0.1; y < 2.35; y += 0.15) {
    if (!inArch(dx, y, 0.02)) continue;
    if (all.hit(new Vector3(m + dx, y, 1), new Vector3(0, 0, -1), 3.3)) blocked.push(`${m + dx}/${y.toFixed(2)}`);
  }
  for (const m of MOUTHS.x) for (let z = -0.3; z > -2.4; z -= 0.3) for (const [y, way, need] of [[0.4, [1, 0], 0.66], [1.5, [1, 0], 0.66], [0.4, [-1, 0], 0.66], [1.5, [-1, 0], 0.66], [1.5, [0, 1], 0.91]] as const) {
    if (all.reach(new Vector3(m, y, z), new Vector3(way[0], way[1], 0), 3) < need) blocked.push(`Tunnel ${m}/${y}/${z.toFixed(1)}`);
  }
  assert.deepEqual(blocked, []);
});
test("FA-E-31 Tür und Nische: ohne Blende offen, mit Blende ganz zu, 4 cm hinter der Wand", () => {
  for (const [name, wall, s] of [["blende-links", 0, -1], ["blende-rechts", ROOM.w, 1]] as const) {
    const blend = rays([part(name)]), way = new Vector3(s, 0, 0);
    for (let dz = -0.62; dz <= 0.621; dz += 0.0775) for (let y = 0.02; y < 2.36; y += 0.09) {
      if (!inArch(dz, y, 0.03)) continue;
      const from = new Vector3(wall - s, y, RECESS.z + dz), where = `${name} ${dz.toFixed(2)}/${y.toFixed(2)}`, far = blend.reach(from, way, 3);
      if (y > 0.06) assert.ok(!all.hit(from, way, 1.6), `${where}: Der Bogen ist nicht offen`);
      assert.ok(far > 1 + BLEND - 0.005 && far < 1 + BLEND + 0.05, `${where}: Die Blende steht bei ${far}`);
    }
  }
});
test("FA-E-31 Die Blenden stecken ringsum in den Steinen: Am Rand sieht man nirgends hinter sie", () => {
  for (const [name, wall, s] of [["blende-links", 0, 1], ["blende-rechts", ROOM.w, -1]] as const) {
    const behind: string[] = [];
    for (const eye of [new Vector3(4.5, 1.5, 11.5), new Vector3(4.5, 1.2, 4.5), new Vector3(wall + s * 1.5, 1.6, 2.6), new Vector3(wall + s * 1.5, 0.7, 7)]) {
      const front = rays([hull, part(name)], { eye });
      for (let a = 0; a <= 60; a++) for (const r of [0.6, 0.63, 0.645, 0.655]) {
        const t = (Math.PI * a) / 60, up = a % 2 === 0, z = up ? Math.cos(t) * r : (a < 30 ? 1 : -1) * r, y = up ? ARCH.spring + Math.sin(t) * r : 0.01 + (a / 60) * ARCH.spring;
        const way = new Vector3(wall - s * BLEND, y, RECESS.z + z).sub(eye).normalize(), x = eye.x + way.x * front.reach(eye, way);
        if (!(s * (x - wall) > -BLEND - 0.03)) behind.push(`${name} ${z.toFixed(2)}/${y.toFixed(2)}`);
      }
    }
    assert.deepEqual(behind, []);
  }
});
test("FA-E-31 Der Deckel schließt den Schacht nur mit der rechten Blende", () => {
  const [left, right] = ["blende-links", "blende-rechts"].map((n) => rays([part(n)])), up = new Vector3(0, 1, 0);
  for (const dx of [-0.4, 0, 0.13, 0.4]) for (const dz of [-0.5, 0, 0.2, 0.5]) {
    const from = new Vector3(SHAFT.x + dx, 1, SHAFT.z + dz);
    assert.ok(!all.hit(from, up, 9), "Der Schacht ist zu"); assert.ok(right!.hit(from, up, 9), "Der Deckel hat ein Loch"); assert.ok(!left!.hit(from, up, 9));
  }
});
test("FA-E-31 Über der begehbaren Fläche und auf den Wegen zu Mündungen, Treppe, Tür und Nische steht nichts", () => {
  const free = (x: number, z: number) => !all.hit(new Vector3(x, 1.85, z), new Vector3(0, -1, 0), 1.838), blocked: string[] = [];
  for (let x = 0.85; x <= 8.15; x += 0.1) for (let z = 1.2; z <= 7.4; z += 0.1) if (!free(x, z)) blocked.push(`${x.toFixed(2)}/${z.toFixed(2)}`);
  for (const [x, z] of [...MOUTHS.x.flatMap((m) => [[m - 0.3, 0.3], [m + 0.3, 0.3]]), [0.2, 4.5], [8.8, 4.5], [9.5, 4.5], [0.6, 7.35]] as [number, number][]) if (!free(x, z)) blocked.push(`Weg ${x}/${z}`);
  assert.deepEqual(blocked, []);
});
test("FA-E-32 Die Hülle hat kein Loch: Von innen trifft jeder Blick Stein, außer im Schacht", () => {
  const holes: string[] = [], turns = 90;
  for (const eye of [new Vector3(4.5, 1.5, 7), new Vector3(1.6, 0.6, 2), new Vector3(7.6, 2, 6), new Vector3(9.5, 1.2, 4.5), new Vector3(4.5, 1.2, -1), new Vector3(-0.6, 1.9, 7.35)]) {
    const front = rays([hull], { eye });
    for (let i = 0; i < turns; i++) for (let k = -22; k <= 22; k++) {
    const a = (i / turns) * Math.PI * 2 + k * 0.003, b = (k / 23) * (Math.PI / 2), way = new Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
    const t = (SHAFT.top - 0.2 - eye.y) / way.y, at = eye.clone().addScaledVector(way, t), sky = t > 0 && Math.abs(at.x - SHAFT.x) < SHAFT.w / 2 + 0.1 && Math.abs(at.z - SHAFT.z) < SHAFT.d / 2 + 0.1;
    if (!sky && !front.hit(eye, way, 40)) holes.push(`${eye.toArray().join("/")} nach ${way.toArray().map((v) => v.toFixed(2)).join("/")}`);
    }
  }
  assert.deepEqual(holes.slice(0, 5), []);
});
test("FA-E-32 Die schwarze Haut ragt nirgends in den Raum: Man sieht sie nur in der Tiefe der Öffnungen", () => {
  const shown: string[] = [];
  for (const eye of [new Vector3(4.5, 1.5, 7.9), new Vector3(2, 0.6, 5), new Vector3(7, 2, 3)]) {
    const [stone, skin] = [(m: string) => !black(m), black].map((wanted) => rays([hull], { wanted, eye }));
    for (let i = 0; i < 120; i++) for (let k = -20; k <= 20; k++) {
      const a = (i / 120) * Math.PI * 2, b = (k / 21) * (Math.PI / 2), way = new Vector3(Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)), at = eye.clone().addScaledVector(way, Math.min(40, skin!.reach(eye, way)));
      const deep = at.z < -0.5 || at.x < -0.5 || at.x > ROOM.w + 0.5 || at.y > SHAFT.lid || at.z > FRONT;
      if (!deep && !stone!.hit(eye, way, at.distanceTo(eye))) shown.push(at.toArray().map((v) => v.toFixed(2)).join("/"));
    }
  }
  assert.deepEqual(shown.slice(0, 5), []);
});
test("FA-E-37 Von den Kameras vor dem Raum sieht man durch die Vorderwand hinein", () => {
  for (const eye of [new Vector3(4.5, 1.5, 11.5), new Vector3(2.2, 2.4, 10), new Vector3(7, 0.7, 10.5), new Vector3(6.6, 1.5, 10.4)]) {
    const front = rays([hull], { eye });
    for (const m of MOUTHS.x) for (const y of [0.5, 1.5, 2.6]) { const way = new Vector3(m, y, 0).sub(eye), far = front.reach(eye, way); assert.ok(eye.z + way.normalize().z * far < 1, `Aus ${eye.toArray().join("/")} endet der Blick zu ${m}/${y} nach ${far.toFixed(1)} m`); }
  }
});
test("FA-E-34 Licht von oben fällt nur durch den Schacht, auch schräg", () => {
  const casters = rays([hull], { wanted: black }), leaks: string[] = [];
  let lit = 0;
  for (const back of [new Vector3(0, 1, 0), new Vector3(0.35, 1, -0.2), new Vector3(-0.8, 1, 0.5), new Vector3(1.4, 1, 0.9), new Vector3(0.1, 1, 1.6)]) for (let x = 0.1; x < ROOM.w; x += 0.2) for (let z = 0.1; z < FRONT; z += 0.2) {
    const from = new Vector3(x, 0.05, z);
    if (casters.hit(from, back, 40)) continue;
    const at = from.clone().addScaledVector(back, SHAFT.top - 0.15 - from.y);
    if (Math.abs(at.x - SHAFT.x) < SHAFT.w / 2 + 0.08 && Math.abs(at.z - SHAFT.z) < SHAFT.d / 2 + 0.08) lit++; else leaks.push(`${x.toFixed(1)}/${z.toFixed(1)}`);
  }
  assert.ok(lit > 15, `nur ${lit} Punkte im Mondlicht`);
  assert.deepEqual(leaks, []);
});
test("FA-E-73 Die Klickkörper der Mündungen sitzen am Ort des grauen Raums", () => {
  const at = (id: string) => new Box3().setFromObject(hull.getObjectByName(`hotspot:${id}`)!).getCenter(new Vector3()).toArray().map((v) => +v.toFixed(2));
  assert.deepEqual(["links", "mitte", "rechts"].map((n) => at(`hotspot-muendung-${n}`)), [[1.5, 1.2, 0.15], [4.5, 1.2, 0.15], [7.5, 1.2, 0.15]]);
  assert.deepEqual([at("hotspot-nische"), at("hotspot-treppe")], [[8.7, 1, 4.5], [1.25, 0.25, 7.4]]);
});
