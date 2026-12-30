// Tür und Vordergrund des Kellerflügels, geprüft an ihrem Platz im Raum.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, Group, Mesh, type Object3D, Raycaster, Vector3 } from "three";
import base from "../../kapitel2/world3d/kellerfluegel/base.json" with { type: "json" };
import { createKit } from "../kit/index.ts";
import { ceilingAt } from "../kit/vault.ts";
import huelle from "../kellerfluegel-huelle/index.ts";
import { ARCH, RECESS, VAULT } from "../kellerfluegel-huelle/measures.ts";
import vorn from "../kellerfluegel-vorn/index.ts";
import tuer from "./index.ts";

/** Baut ein Asset und stellt es an seinen Ort aus `base.json` (200 Einheiten je Meter) */
async function placed(asset: typeof huelle): Promise<Object3D> {
  const root = new Group(), [x, z] = (base.assets as { id: string; at: number[] }[]).find((a) => a.id === asset.id)!.at;
  root.add(await asset.build(createKit(asset.id).kit)); root.position.set(x! / 200, 0, z! / 200); root.updateMatrixWorld(true);
  return root;
}
const hull = await placed(huelle), door = await placed(tuer), front = await placed(vorn);
const solid = (root: Object3D): Mesh[] => { const out: Mesh[] = []; root.traverse((o) => { if (o instanceof Mesh && !o.name.startsWith("hotspot:")) out.push(o); }); return out; };
const boxOf = (root: Object3D, name: string): Box3 => { const node = root.getObjectByName(name); assert.ok(node, `Es fehlt ${name}`); return new Box3().setFromObject(node); };

const inArch = (dz: number, y: number): boolean => y <= ARCH.spring || Math.hypot(dz, y - ARCH.spring) <= ARCH.half - 0.03;
test("FA-E-32 Die Tür füllt den Bogen der Kammer und steht hinter seinen Steinen", () => {
  const node = door.getObjectByName("part:keller-tuer"), wood = node ? solid(node) : [], all = [...solid(hull), ...wood], wrong: string[] = [], back = new Vector3(-1, 0, 0);
  assert.ok(wood.length > 0, "Es fehlt part:keller-tuer");
  for (let dz = -0.62; dz <= 0.621; dz += 0.062) for (let y = 0.05; y < 2.36; y += 0.066) {
    if (!inArch(dz, y)) continue;
    const hit = new Raycaster(new Vector3(1, y, RECESS.z + dz), back, 0, 4).intersectObjects(all, false)[0];
    if (!hit || !wood.includes(hit.object as Mesh) || Math.abs(hit.point.x + 0.295) > 0.095) wrong.push(`${dz.toFixed(2)}/${y.toFixed(2)}: ${hit?.point.x.toFixed(3)}`);
  }
  assert.deepEqual(wrong.slice(0, 5), []);
});
test("FA-E-32 Der Klickkörper der Tür liegt im Bogen und ragt nicht in den Raum", () => {
  const { min, max } = boxOf(door, "hotspot:hotspot-tuer");
  assert.ok(max.x <= 0.02 && max.x > -0.1, `Vorderkante bei ${max.x}`);
  assert.ok(Math.abs(min.z - RECESS.z + ARCH.half) < 0.02 && Math.abs(max.z - RECESS.z - ARCH.half) < 0.02 && max.y > 2.3);
});
test("FA-E-32 Der Vordergrund bleibt schmal und hängt im Gewölbe, nichts schwebt", () => {
  const [pier, arch, chain] = ["part:vorn-1", "part:vorn-2", "part:vorn-3"].map((name) => boxOf(front, name)) as [Box3, Box3, Box3];
  assert.ok(pier.min.x > 2.06 && pier.max.x < 2.62 && pier.min.y < 0.01, `Pfeiler x ${pier.min.x} bis ${pier.max.x}`);
  assert.ok(arch.min.x > 4.9 && arch.max.x < 6.45 && arch.min.y > 2.1, `Bogen ab x ${arch.min.x}, y ${arch.min.y}`);
  assert.ok(chain.max.x - chain.min.x < 0.16 && Math.abs(chain.min.y - 1.75) < 0.03, `Kette ${chain.max.x - chain.min.x} breit, Haken bei ${chain.min.y}`);
  for (const [name, box] of [["Pfeiler", pier], ["Bogen", arch], ["Kette", chain]] as const) {
    const { x, z } = box.getCenter(new Vector3());
    assert.ok(box.max.y > ceilingAt(VAULT, x, z) - 0.02, `${name} endet bei ${box.max.y}`);
    assert.ok(box.min.z > 7 && box.max.z < 8.1, `${name} steht bei z ${box.min.z} bis ${box.max.z}`);
  }
});
