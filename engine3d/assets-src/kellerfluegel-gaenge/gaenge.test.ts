// Gangstücke im Kellerflügel: passen in die Tunnel, schließen ohne Fuge an die Schwelle an, und jede Art hat ihren eigenen Umriss.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, type BufferGeometry, Mesh, type Object3D, Raycaster, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import huelle from "../kellerfluegel-huelle/index.ts";
import { ARCH, MOUTHS } from "../kellerfluegel-huelle/measures.ts";
import gaenge from "./index.ts";
import { DOWN } from "./kinds.ts";
import { GANG, LANDING } from "./parts.ts";

const build = async (asset: typeof huelle): Promise<Object3D> => { const model = await asset.build(createKit(asset.id).kit); model.updateMatrixWorld(true); return model; };
const hull = await build(huelle), model = await build(gaenge);
const PLACES = ["links", "mitte", "rechts"] as const, KINDS = ["a", "b", "c"] as const;
const pieceOf = (place: string, kind: string): Object3D => { const node = model.getObjectByName(`part:gang-${place}-${kind}`); assert.ok(node, `Es fehlt part:gang-${place}-${kind}`); return node; };
const all = PLACES.flatMap((place, i) => KINDS.map((kind) => ({ name: `${place}-${kind}`, kind, x: MOUTHS.x[i]!, node: pieceOf(place, kind) })));
const meshes = (root: Object3D): Mesh[] => { const out: Mesh[] = []; root.traverse((o) => { if (o instanceof Mesh) out.push(o); }); return out; };
/** Von der Hülle nur, was unten an den Mündungen liegt: Schwelle, Grund und Fuß der Wände */
const tunnel = meshes(hull).filter((m) => !m.name.startsWith("hotspot:")).map((m) => {
  const g = m.geometry as BufferGeometry, p = g.attributes.position!, index = g.index!.array, near: number[] = [];
  for (let i = 0; i < index.length; i += 3) { const at = [index[i]!, index[i + 1]!, index[i + 2]!]; if (Math.min(...at.map((v) => p.getZ(v))) < 0.1 && Math.min(...at.map((v) => p.getY(v))) < 0.3) near.push(...at); }
  return new Mesh(g.clone().setIndex(near), m.material);
});
/** Erster Treffer eines Strahls auf Vorderseiten */
function first(targets: Mesh[], from: Vector3, way: Vector3): Vector3 | undefined { return new Raycaster(from, way.clone().normalize(), 0, 20).intersectObjects(targets, false)[0]?.point; }

test("FA-E-32 Alle neun Gangstücke stehen in ihrer Mündung, keines ragt vor die Schwelle oder aus dem Tunnel", () => {
  for (const { name, x, node } of all) {
    const { min, max } = new Box3().setFromObject(node);
    assert.ok(max.z <= GANG.from + 0.045 && min.z >= -MOUTHS.deep, `${name}: z ${min.z.toFixed(3)} bis ${max.z.toFixed(3)}`);
    assert.ok(min.x > x - 0.77 && max.x < x + 0.77, `${name}: x ${min.x.toFixed(3)} bis ${max.x.toFixed(3)}`);
    assert.ok(max.y < ARCH.spring + ARCH.half + 0.1 && min.y > -MOUTHS.pit - 0.06, `${name}: y ${min.y.toFixed(3)} bis ${max.y.toFixed(3)}`);
  }
});
test("FA-E-32 An der Schwelle klafft keine Fuge: Von oben und aus dem Raum trifft jeder Blick den Boden", () => {
  const open: string[] = [], down = new Vector3(0, -1, 0), onFloor = (hit?: Vector3) => !!hit && hit.y >= -0.06 && hit.y <= 0.02;
  for (const { name, x, node } of all) {
    const both = [...tunnel, ...meshes(node)];
    for (let dx = -0.6; dx <= 0.601; dx += 0.15) {
      for (let z = -0.25; z > LANDING + 0.03; z -= 0.013) { const hit = first(both, new Vector3(x + dx, 0.5, z), down); if (!onFloor(hit)) open.push(`${name} ${dx.toFixed(2)}/${z.toFixed(3)}: ${hit?.y.toFixed(3)}`); }
      const eye = new Vector3(4.5, 1.5, 9), hit = first(both, eye, new Vector3(x + dx * 0.9, 0, GANG.from).sub(eye));
      if (!onFloor(hit)) open.push(`${name} aus dem Raum: ${hit?.y.toFixed(3)}`);
    }
  }
  assert.deepEqual(open.slice(0, 5), []);
});
test("FA-E-32 Jede Art hat ihren Umriss: Bögen in einer Höhe, Bögen mit den Stufen hinab, Mauer mit offener Seite", () => {
  for (const { name, kind, x, node } of all) {
    const own = meshes(node), back = new Vector3(0, 0, -1), turn = x > 7 ? -1 : 1, depth = (dx: number, y: number) => first(own, new Vector3(x + dx, y, 1), back)?.z ?? -Infinity;
    // Auf der Seite der Mauer, neben der Mauer, und unter dem Scheitel der Mündung
    const seen = [depth(-0.3 * turn, 1.4), depth(0.3 * turn, 1.4), depth(0, 2.25), depth(-0.2 * turn, 1.6)].map((z) => (z === -Infinity ? "tief" : z > -0.8 ? "vorn" : "hinten"));
    assert.deepEqual(seen, { a: ["tief", "tief", "tief", "tief"], b: ["hinten", "hinten", "vorn", "hinten"], c: ["hinten", "tief", "tief", "hinten"] }[kind], name);
    // Zwei Stellen, denn eine kann genau in einer Fuge liegen
    const ground = Math.max(...[0.3, 0.37].map((dx) => first(own, new Vector3(x + dx * turn, 0.9, -2.4), new Vector3(0, -1, 0))!.y));
    assert.ok(Math.abs(ground - (kind === "b" ? -DOWN.steps * DOWN.rise : 0)) < 0.02, `${name}: Boden hinten bei ${ground}`);
    if (kind === "c") assert.ok(Math.abs(depth(-0.4 * turn, 0.6) - GANG.from + 1.2) < 0.03, `${name}: Die Mauer steht bei ${depth(-0.4 * turn, 0.6)}`);
  }
});
/** Mittel von Abnutzung, Schmutz und Tönung über die Fläche, nur bis zu dieser Tiefe */
function average(node: Object3D, material: string, deepest: number): number[] {
  const sum = [0, 0, 0], [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let area = 0;
  for (const mesh of meshes(node).filter((m) => (m.material as { name: string }).name.endsWith(material))) {
    const g = mesh.geometry as BufferGeometry, index = g.index!.array, p = g.attributes.position!, color = g.attributes.color!;
    for (let i = 0; i < index.length; i += 3) {
      const at = [index[i]!, index[i + 1]!, index[i + 2]!]; [a, b, c].forEach((v, k) => v.fromBufferAttribute(p, at[k]!));
      if (Math.min(a.z, b.z, c.z) < deepest) continue;
      const size = b.clone().sub(a).cross(c.clone().sub(a)).length(); area += size;
      for (const v of at) [color.getY(v), color.getZ(v), color.getW(v)].forEach((value, k) => { sum[k]! += (value * size) / 3; });
    }
  }
  return sum.map((v) => v / area);
}
test("FA-E-32 Alle neun Stücke sind gleich hell und gleich abgetreten, die erste Plattenreihe ist überall dieselbe", () => {
  const [one, ...others] = all.map(({ name, node }) => ({ name, row: average(node, "stein", LANDING + 0.005), front: average(node, "stein", -0.95), arch: average(node, "ziegel", -0.95), wall: average(node, "ziegel", -1.7) }));
  for (const { name, row, front, arch, wall } of others) {
    row.forEach((v, k) => assert.ok(Math.abs(v - one!.row[k]!) < 0.03, `${name}: erste Reihe ${row} statt ${one!.row}`));
    for (const [what, is, want, most] of [["Stein", front, one!.front, 0.07], ["Ziegel", arch, one!.arch, 0.07], ["Mauer", wall, one!.wall, 0.1]] as const) is.forEach((v, k) => assert.ok(Math.abs(v - want[k]!) < most, `${name}: ${what} ${is.map((n) => n.toFixed(3))} statt ${want.map((n) => n.toFixed(3))}`));
  }
});
