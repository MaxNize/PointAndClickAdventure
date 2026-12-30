import assert from "node:assert/strict";
import { test } from "node:test";
import { type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import { FACE, H, STRAPS, swell, W } from "./haut.ts";
import suitcase from "./index.ts";

/** Punkte eines Teils in Metern im Raum: Das Leder ist im Netz größer gespeichert (`finer`). */
function points(o: Object3D): Vector3[] {
  const out: Vector3[] = [];
  o.traverse((m) => {
    const p = (m as Mesh).geometry?.attributes.position;
    for (let i = 0; p && i < p.count; i++) out.push(new Vector3().fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld));
  });
  return out;
}

async function built(): Promise<{ shells: Vector3[]; rest: Vector3[] }> {
  const root = await suitcase.build(createKit("koffer").kit);
  root.updateMatrixWorld(true);
  const [shells, rest] = root.getObjectByName("part:koffer")!.children;
  return { shells: points(shells!), rest: points(rest!) };
}

test("FA-E-33: Die Riemen liegen flach auf dem Koffer, statt hochkant abzustehen", async () => {
  const { shells, rest } = await built(), top = Math.max(...shells.map((p) => p.y));
  // Neben dem Griff und dem Anhänger, dort sind nur Riemen und Ecken
  const over = Math.max(...rest.filter((p) => Math.abs(Math.abs(p.x) - 0.2) < 0.03).map((p) => p.y - top));
  assert.ok(over > 0 && over < 0.012, `${over}`);
});

test("FA-E-33: Der Koffer ist gewölbt und verbeult, das Leder sticht nicht durch die Riemen", async () => {
  const { shells } = await built(), mid = 0.012 + H / 2;
  const front = shells.filter((p) => p.z > FACE - 0.012 && Math.abs(p.x) < W / 2 - 0.03 && Math.abs(p.y - mid) < H / 2 - 0.03).map((p) => p.z - FACE);
  // Das Netz selbst, nicht nur die Formel: `kit.deform` gibt eine neue Form zurück, einmal ging sie verloren.
  assert.ok(Math.max(...front) > 0.007, `Wölbung ${Math.max(...front)}`);
  assert.ok(Math.max(...front) - Math.min(...front) > 0.009, `Dellen ${Math.min(...front)}`);
  for (const p of shells) for (const x of STRAPS) if (Math.abs(p.x - x) < 0.019) assert.ok(Math.abs(p.z) - FACE < 0.0145, `Leder vor dem Riemen bei ${p.x}, ${p.y}: ${Math.abs(p.z) - FACE}`);
});

test("FA-E-33: Flicken und Schloss sitzen auf dem Leder, nicht darin", () => {
  const { kit } = createKit("koffer");
  for (const [x, y] of [[-0.075, -0.045], [-0.12, -0.08], [-0.02, -0.01], [0, 0.13]] as const) assert.ok(swell(kit, x, y) > 0 && swell(kit, x, y) < 0.0145, `${x}, ${y}: ${swell(kit, x, y)}`);
});
