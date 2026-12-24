// Figuren-Baukasten: Netz aus Abstandsfunktionen, Gewichte, Bindehaltung, Stoff.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, Quaternion, Vector3, type BufferGeometry, type SkinnedMesh } from "three";
import { createKit } from "./index.ts";
import type { Measures } from "./rig.ts";
import { weld } from "./solid.ts";

const { kit } = createKit("figur-test");
const MEASURES: Measures = {
  hips: 0.6, knee: 0.31, ankle: 0.07, spine: 0.73, chest: 0.93, neck: 1.22, head: 1.27, jaw: [0, 1.37, 0.03], leg: 0.054, collar: 0.054, shoulder: 0.168, shoulderHeight: 1.184,
  elbow: 0.285, wrist: 0.535, toe: 0.062, toeHeight: 0.018,
};

/** Zahl der Kanten, die nicht genau zwei Dreiecke gegenläufig verbinden. */
function openEdges(g: BufferGeometry): number {
  const { ids, count } = weld(g.attributes.position.array), index = g.index!.array, seen = new Map<number, number>();
  for (let i = 0; i < index.length; i++) { const a = ids[index[i]], b = ids[index[i % 3 === 2 ? i - 2 : i + 1]]; seen.set(a * count + b, (seen.get(a * count + b) ?? 0) + 1); }
  let open = 0;
  for (const [key, n] of seen) if (n !== 1 || seen.get((key % count) * count + Math.floor(key / count)) !== 1) open++;
  return open;
}
function weights(g: BufferGeometry): void {
  const w = g.attributes.skinWeight;
  for (let i = 0; i < w.count; i++) assert.ok(Math.abs(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i) - 1) < 1e-5, `Punkt ${i}: Summe der Gewichte`);
}
const skinned = (g: BufferGeometry, rig: ReturnType<typeof kit.rig>) => { const root = rig.build([[g, "figur"]]); root.updateMatrixWorld(true); return { root, mesh: root.children.find((o) => (o as SkinnedMesh).isSkinnedMesh) as SkinnedMesh }; };
const points = (mesh: SkinnedMesh) => Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) => mesh.getVertexPosition(i, new Vector3()));

test("FA-E-32: Kugel aus dem Baukasten: geschlossen, genau, Normalen nach außen", () => {
  const rig = kit.rig({ joints: { root: { at: [0, 0, 0] } } });
  const g = kit.sdf.body(rig, [{ on: "root", shape: kit.sdf.ball([0, 0, 0], 0.1) }], { cell: 0.02, tolerance: 0.001 }), p = new Vector3(), n = new Vector3();
  assert.equal(openEdges(g), 0);
  for (let i = 0; i < g.attributes.position.count; i++) {
    p.fromBufferAttribute(g.attributes.position, i); n.fromBufferAttribute(g.attributes.normal, i);
    assert.ok(Math.abs(p.length() - 0.1) < 1e-4, `Abstand ${p.length()}`);
    assert.ok(n.dot(p.normalize()) > 0.999);
  }
});

test("FA-E-32: Verschmolzene Glieder mit Schnitt bleiben geschlossen, Gewichte gehen am Gelenk weich über", () => {
  const rig = kit.rig(kit.humanoid(MEASURES)), at = rig.at, { sdf } = kit;
  const g = sdf.body(rig, [
    { on: "hips", skin: "spine", shape: sdf.torso([{ y: 0.8, x: 0.1, front: 0.08, back: 0.08 }, { y: 1.2, x: 0.12, front: 0.08, back: 0.08 }]) },
    { on: "upperarm_l", skin: "arm_l", shape: sdf.limb([at("upperarm_l"), at("forearm_l"), at("hand_l")], [0.04, 0.035, 0.04]), k: 0.04 },
    { on: "upperarm_l", skin: "arm_l", cut: true, shape: sdf.ball(at("hand_l"), 0.03) },
  ]);
  assert.equal(openEdges(g), 0);
  weights(g);
  const { mesh } = skinned(g, rig), index = g.attributes.skinIndex, w = g.attributes.skinWeight, elbow = new Vector3(...at("forearm_l")), names = rig.bones;
  let mixed = 0;
  points(mesh).forEach((p, i) => {
    const bones = [0, 1, 2, 3].filter((k) => w.getComponent(i, k) > 0).map((k) => names[index.getComponent(i, k)]);
    assert.ok(!bones.some((b) => b.endsWith("_r")), `Punkt der linken Seite an ${bones.join(", ")}`);
    if (p.distanceTo(elbow) < 0.06 && bones.includes("upperarm_l") && bones.includes("forearm_l")) mixed++;
  });
  assert.ok(mixed > 20, `${mixed} gemischte Punkte am Ellbogen`);
  // In Ruhe hängt der Arm, obwohl das Netz abgespreizt gebunden ist
  assert.ok(new Box3().setFromPoints(points(mesh)).min.x > -0.27);
  assert.ok(new Box3().setFromBufferAttribute(g.attributes.position as never).min.x < -0.5);
});

test("FA-E-32: Fertige Teile stehen in Ruhe genau da, wo sie gebaut wurden, auch am Arm und mit Mischgewichten", () => {
  const rig = kit.rig(kit.humanoid(MEASURES)), [x, y, z] = rig.at("forearm_r"), cube = kit.place(kit.bevelBox(0.1, 0.12, 0.1), { at: [x, y, z] });
  const { mesh } = skinned(rig.attach(cube, "arm_r"), rig);
  points(mesh).forEach((p, i) => assert.ok(p.distanceTo(new Vector3().fromBufferAttribute(cube.attributes.position, i)) < 1e-5));
});

test("FA-E-32: Kniebeuge um 60 Grad: Das Bein behält seine Dicke", () => {
  const rig = kit.rig(kit.humanoid(MEASURES)), { sdf } = kit, at = rig.at, r = 0.038;
  const g = sdf.body(rig, [{ on: "hips", skin: "leg_l", shape: sdf.limb([at("thigh_l"), at("shin_l"), at("foot_l")], [r, r, r]) }], { max: 0.02 }), { root, mesh } = skinned(g, rig);
  const knee = root.getObjectByName("shin_l")!;
  knee.rotation.x = Math.PI / 3;
  root.updateMatrixWorld(true);
  const joint = knee.getWorldPosition(new Vector3()), fold = new Vector3(0, 1, 0).applyQuaternion(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 6));
  // Schnitt durch das Gelenk: Punkte nahe der Beugeebene müssen links und rechts die volle Breite haben.
  const near = points(mesh).filter((p) => Math.abs(p.clone().sub(joint).dot(fold)) < 0.012 && p.distanceTo(joint) < 0.08), half = Math.max(...near.map((p) => Math.abs(p.x - joint.x)));
  assert.ok(half > r * 0.93, `halbe Breite ${half}`);
});

test("FA-E-32: Stoffbahn: Innen- und Außenseite schließen sich, Ring ohne Naht, Kette mit Spitze", () => {
  const rig = kit.rig(kit.humanoid(MEASURES)), names = rig.chain("skirt_0", "hips", [[0, 0.6, 0.1], [0, 0.4, 0.12], [0, 0.2, 0.14]]);
  assert.deepEqual(names, ["skirt_0_0", "skirt_0_1"]);
  for (const closed of [false, true]) {
    const c = kit.cloth({ u: 12, v: 4, closed, thick: 0.006, at: (u, v) => { const a = u * Math.PI * (closed ? 2 : 1); return [Math.sin(a) * 0.1, 0.6 - v * 0.4, Math.cos(a) * 0.1]; }, skin: () => ({ skirt_0_1: 1 }) }), [outer, inner] = rig.sew(c);
    weights(outer);
    assert.equal(openEdges(kit.merge(outer, inner)), 0);
  }
  const { root } = skinned(rig.attach(kit.bevelBox(0.1, 0.1, 0.1), "hips"), rig);
  assert.deepEqual(root.getObjectByName("skirt_0_1")!.userData.tip, [0, -0.2, 0.02]);
});

test("FA-E-32: Zu viele Gelenke, unbekannte Gelenke und Teile ohne Gewicht sind Fehler", () => {
  const rig = kit.rig(kit.humanoid(MEASURES));
  assert.throws(() => rig.attach(kit.bevelBox(0.1, 0.1, 0.1), "schwanz"), /Kein Gelenk/);
  assert.throws(() => rig.build([[kit.bevelBox(0.1, 0.1, 0.1), "figur"]]), /ohne Gewichte/);
  for (let n = 0; n < 20; n++) rig.chain(`coat_${n}`, "hips", [[0, 0.6, 0], [0, 0.4, 0], [0, 0.2, 0]]);
  assert.throws(() => rig.build([[rig.attach(kit.bevelBox(0.1, 0.1, 0.1), "hips"), "figur"]]), /erlaubt sind 60/);
});
