// Sanduhr, Brenner und Vorratsglas der Semesterprüfung: Der Sand liegt in jedem Stand am Glas, die Flamme unter der Schale, der Schwefel im Glas.
import assert from "node:assert/strict";
import test from "node:test";
import { type Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import brenner from "../pruefungsbrenner/index.ts";
import { BESIDE } from "../pruefungsbrenner/masse.ts";
import aufgaben from "../pruefungsaufgaben/index.ts";
import { RIGHT } from "../pruefungsaufgaben/masse.ts";
import schwefelglas from "../schwefelglas/index.ts";
import { DEEP, FLOOR, glassAt, HIGH, levels, NECK, R } from "./form.ts";
import sanduhr from "./index.ts";

const build = async (def: typeof sanduhr) => { const root = await def.build(createKit(def.id).kit); root.updateMatrixWorld(true); return root; };
const node = (root: Object3D, name: string): Object3D => { const found = root.getObjectByName(name); assert.ok(found, `${name} fehlt`); return found; };
/** Alle Punkte der Netze unter einem Knoten in Metern im Asset, wahlweise nur ein Material */
function points(from: Object3D, material = ""): Vector3[] {
  const out: Vector3[] = [];
  from.updateWorldMatrix(true, true);
  from.traverse((o) => { const m = o as Mesh; if (!m.isMesh || !(m.material as { name: string }).name.endsWith(material)) return; const p = m.geometry.attributes.position!; for (let i = 0; i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld)); });
  return out;
}
const across = (p: Vector3) => Math.hypot(p.x, p.z);

test("FA-E-65: Bei jedem Rest liegt der obere Sand am Glas und ragt nirgends hindurch", async () => {
  const root = await build(sanduhr), sand = node(root, "pivot:sand-oben");
  assert.ok(Math.abs(sand.getWorldPosition(new Vector3()).y - NECK) < 1e-9);
  for (const rest of [1, 0.75, 0.5, 0.25, 0.05, 0.001]) {
    const { wide, high } = levels(rest).top;
    sand.scale.set(wide, high, wide);
    const all = points(sand), top = Math.max(...all.map((p) => p.y)), rim = all.filter((p) => p.y > top - 1e-6);
    for (const p of all) assert.ok(across(p) <= glassAt(p.y - NECK), `Rest ${rest}: ragt bei ${p.y.toFixed(3)} m durchs Glas`);
    for (const p of rim) assert.ok(glassAt(top - NECK) - across(p) < 0.004, `Rest ${rest}: Lücke am Rand`);
    assert.ok(Math.abs(top - NECK - DEEP * high) < 0.001);
  }
});

test("FA-E-65: Der Kegel wächst vom Boden und bleibt im Glas, der Strahl reicht vom Hals bis in ihn", async () => {
  const root = await build(sanduhr), heap = node(root, "pivot:sand-unten");
  assert.ok(Math.abs(heap.getWorldPosition(new Vector3()).y - FLOOR) < 1e-9);
  for (const rest of [0, 0.25, 0.5, 0.9]) {
    heap.scale.setScalar(levels(rest).heap);
    for (const p of points(heap)) assert.ok(p.y >= FLOOR - 1e-9 && across(p) <= glassAt(NECK - p.y), `Rest ${rest}: Kegel ragt bei ${p.y.toFixed(3)} m durchs Glas`);
  }
  const stream = points(node(root, "part:sand-strahl")), y = stream.map((p) => p.y);
  assert.ok(Math.max(...y) >= NECK && Math.min(...y) < FLOOR + 0.002 && Math.max(...stream.map(across)) < glassAt(0));
});

test("FA-E-65: Umgedreht steht die Sanduhr genauso da, und die volle Kammer reicht bis an die Kappe", async () => {
  const root = await build(sanduhr), turning = node(root, "pivot:sanduhr"), sizes = () => { const y = points(turning).map((p) => p.y); return [Math.min(...y), Math.max(...y)].map((v) => Math.round(v * 1e4) / 1e4); };
  assert.deepEqual(sizes(), [0, HIGH]);
  turning.rotation.z = Math.PI;
  assert.deepEqual(sizes(), [0, HIGH]);
  assert.ok(Math.abs(Math.min(...points(node(root, "pivot:sand-oben")).map((p) => p.y)) - FLOOR) < 0.001);
});

test("FA-E-65: Der Sand hebt sich ab, hell gemalt und breit genug für die Kamera des Spiels", async () => {
  const root = await build(sanduhr);
  assert.ok(2 * R > 0.14 && DEEP > 0.2);
  for (const name of ["pivot:sand-oben", "pivot:sand-unten", "part:sand-strahl"]) node(root, name).traverse((o) => { if ((o as Mesh).isMesh) assert.equal(((o as Mesh).material as { name: string }).name, "mat:bild"); });
});

test("FA-E-40: Der Brenner steht neben der Schale, und seine Flamme reicht darunter, ohne sie zu durchstoßen", async () => {
  const lamp = await build(brenner), tasks = await build(aufgaben), iron: Object3D[] = [];
  tasks.traverse((o) => { if (((o as Mesh).material as { name?: string } | undefined)?.name === "mat:gusseisen" && o.parent?.name === "part:r05-tisch") iron.push(o); });
  assert.ok(iron.length > 0);
  lamp.position.x = RIGHT + BESIDE;
  lamp.updateMatrixWorld(true);
  const up = new Vector3(0, 1, 0), tip = points(node(lamp, "pivot:brenner-flamme"));
  const over = tip.filter((p) => { const [hit] = new Raycaster(new Vector3(p.x, 0.0125, p.z), up).intersectObjects(iron, false); return hit !== undefined && p.y > hit.point.y + 0.001; });
  assert.equal(over.length, 0, `Punkte in der Schale, der erste bei ${over[0]?.toArray().map((v) => v.toFixed(3)).join(" ")}`);
  assert.ok(Math.min(...tip.map((p) => p.x)) < RIGHT + 0.1, "die Flamme erreicht die Schale nicht");
  assert.ok(Math.min(...points(lamp, "messing").filter((p) => p.y < 0.012).map((p) => p.x)) > RIGHT + 0.13, "der Fuß steht auf der Schieferplatte");
});

test("FA-E-40: Der Schwefel liegt im Vorratsglas und ragt nicht heraus", async () => {
  const jar = await build(schwefelglas), sulfur = points(jar, "bild"), glass = points(jar, "glas"), most = Math.max(...glass.map(across));
  assert.ok(sulfur.length > 500);
  for (const p of sulfur) assert.ok(across(p) < most - 0.0025 && p.y > 0.006 && p.y < 0.14);
});
