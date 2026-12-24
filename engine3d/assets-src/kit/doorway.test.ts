// Türen der Rotunde: Das Blatt schwingt frei, der Rahmen passt in beide Wände, der Weg ist offen.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { test } from "node:test";
import { Box3, Matrix4, Mesh, Vector3, type Object3D } from "three";
import type { AssetDef } from "./types.ts";
import { buildBvh, type Bvh } from "./bvh.ts";
import { DOORWAY, LEAF } from "./doorway.ts";
import { createKit } from "./index.ts";
import { at as onWall, DOORS } from "../foyer-huelle/plan.ts";

/** Asset, Winkel in der Rotunde, Winkel des offenen Blatts (`tueren` in grundriss.json). */
const ALL = [["tuer-werkstatt", -32, -100], ["tuer-galerie", -62, -100], ["tuer-maschinenraum", 62, 100], ["tuer-buehne", 32, 100]] as const;
const load = async (id: string): Promise<Object3D> => {
  const def = ((await import(`../${id}/index.ts`)) as { default: AssetDef }).default, root = await def.build(createKit(id).kit);
  root.updateMatrixWorld(true);
  return root;
};
const named = (o: Object3D, name: string): boolean => { for (let p: Object3D | null = o; p; p = p.parent) if (p.userData.name === name || p.name === name) return true; return false; };
/** Dreiecke in Asset-Koordinaten, 9 Zahlen je Stück. */
function soup(root: Object3D, take: (o: Mesh) => boolean, matrix = new Matrix4()): Float64Array {
  const out: number[] = [], v = new Vector3();
  root.traverse((o) => {
    if (!(o instanceof Mesh) || !take(o)) return;
    const p = o.geometry.attributes.position, index = o.geometry.index!, m = matrix.clone().multiply(o.matrixWorld);
    for (let i = 0; i < index.count; i++) out.push(...v.fromBufferAttribute(p, index.getX(i)).applyMatrix4(m).toArray());
  });
  return Float64Array.from(out);
}
const swung = (tri: Float64Array, side: number, deg: number): Float64Array => {
  const hinge = new Vector3(-side * DOORWAY.half, 0, LEAF.pin), m = new Matrix4().makeTranslation(hinge).multiply(new Matrix4().makeRotationY((deg * Math.PI) / 180)).multiply(new Matrix4().makeTranslation(hinge.clone().negate())), out = new Float64Array(tri.length), v = new Vector3();
  for (let i = 0; i < tri.length; i += 3) v.fromArray(tri, i).applyMatrix4(m).toArray(out, i);
  return out;
};
/** Eine Kante der einen Form durchstößt eine Fläche der anderen. Rund um die Achse (Bänder, Kloben) zählt es nicht. */
function crossing(tri: Float64Array, other: Bvh, side: number): string | undefined {
  for (let i = 0; i < tri.length; i += 9) for (let k = 0; k < 3; k++) {
    const a = i + k * 3, b = i + ((k + 1) % 3) * 3, d = [0, 1, 2].map((c) => tri[b + c]! - tri[a + c]!), far = Math.hypot(...d);
    if (far < 1e-6 || [a, b].every((q) => Math.hypot(tri[q]! + side * DOORWAY.half, tri[q + 2]! - LEAF.pin) < 0.03)) continue;
    if (other.hit(tri[a]!, tri[a + 1]!, tri[a + 2]!, d[0]! / far, d[1]! / far, d[2]! / far, far)) return [0, 1, 2].map((c) => tri[a + c]!.toFixed(3)).join(" / ");
  }
  return undefined;
}

for (const [id, angle, leaf] of ALL) {
  if (!existsSync(new URL(`../${id}/index.ts`, import.meta.url))) continue;
  test(`FA-E-32: ${id}: Blatt schwingt frei, Rahmen und Durchgang passen`, async () => {
    const root = await load(id), hidden = (o: Mesh) => named(o, "pivot:schleier") || /hotspot/.test(`${o.name}${String(o.userData.name)}`), fixed = (o: Object3D) => named(o, "pivot:fluegel"), moving = (o: Object3D) => named(o, "pivot:tuerblatt"), side = leaf < 0 ? 1 : -1;
    assert.ok(DOORS.includes(angle));
    const still = soup(root, (o) => !hidden(o) && !moving(o) && !fixed(o)), leafSoup = soup(root, (o) => !hidden(o) && moving(o)), standing = soup(root, (o) => !hidden(o) && fixed(o)), own = buildBvh(still);
    assert.ok(leafSoup.length > 0 !== standing.length > 0, "genau ein Blatt: `pivot:tuerblatt` schwingt, `pivot:fluegel` steht fest offen");
    // Rotunde in die Lage der Tür gebracht: Wand, Sockel, Säulen, Pfeiler
    const [x, , z] = onWall(angle, 6, 0), toDoor = new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY((-angle * Math.PI) / 180)).invert();
    const hall = await Promise.all(["foyer-huelle", "saeulen"].map(load)), box = new Box3(new Vector3(-1.9, 0.004, -0.5), new Vector3(1.9, 3.3, 1.5)), near: number[] = [];
    for (const room of hall) { const t = soup(room, () => true, toDoor); for (let i = 0; i < t.length; i += 9) if (new Box3().setFromArray(t.slice(i, i + 9)).intersectsBox(box)) near.push(...t.slice(i, i + 9)); }
    const wall = buildBvh(Float64Array.from(near));
    if (leafSoup.length) for (let k = 0; k <= 25; k++) {
      const now = swung(leafSoup, side, (leaf * k) / 25), swing = buildBvh(now), where = `bei ${(leaf * k) / 25} Grad`;
      assert.equal(crossing(now, own, side), undefined, `Blatt durch Rahmen ${where}`);
      assert.equal(crossing(still, swing, side), undefined, `Rahmen durch Blatt ${where}`);
      assert.equal(crossing(now, wall, side), undefined, `Blatt durch Rotunde ${where}`);
    }
    // Das feste Blatt nur in seiner einen Stellung, dafür samt Boden (es steht mit einem Keil auf)
    if (standing.length) {
      const swing = buildBvh(standing);
      assert.equal(crossing(standing, own, side), undefined, "festes Blatt durch Rahmen");
      assert.equal(crossing(still, swing, side), undefined, "Rahmen durch festes Blatt");
      assert.equal(crossing(standing, wall, side), undefined, "festes Blatt durch Rotunde");
      const free = new Vector3(side * 2 * DOORWAY.half, 0, 0).applyMatrix4(new Matrix4().makeRotationY((leaf * Math.PI) / 180)), reach = new Box3().setFromArray(standing);
      assert.ok(reach.max.z > free.z - 0.1 && reach.min.y >= 0, `festes Blatt steht nicht bei ${leaf} Grad: ${reach.max.z} statt ${free.z}`);
    }
    for (let i = 0; i < still.length; i += 3) {
      const [px, py, pz] = [Math.abs(still[i]!), still[i + 1]!, still[i + 2]!];
      assert.ok(px <= 0.7001 && pz >= -0.49 && py < 3.14, `Rahmen ragt über den Platz hinaus: ${px} / ${py} / ${pz}`);
      // In der Wandstärke bleibt alles im Loch 110 × 235, mit 6 mm Überdeckung
      if (pz > -0.385 && pz < -0.02) assert.ok(px <= 0.5561 && py <= 2.3561 || pz > -0.05, `in der Wand: ${px} / ${py} / ${pz}`);
    }
    // Durchgang für Lio und Hubert (mit 1,97 m): bis zum Kämpfer 92 cm breit, auf 2 m Höhe 80 cm, höchstens 2 cm Schwelle
    for (const py of [0.022, 0.3, 1, 1.75, 2]) for (const px of [-1, -0.5, 0, 0.5, 1].map((k) => k * (py < 1.8 ? 0.46 : 0.4))) assert.equal(own.hit(px, py, 0.6, 0, 0, -1, 1.2), false, `Durchgang verstellt bei ${px} / ${py}`);
  });
}
