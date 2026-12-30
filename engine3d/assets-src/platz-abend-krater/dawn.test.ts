// Krater und Ring am Morgen: Netz wie am Abend, Farben kühl, die Schatten liegen an denselben Stellen.
import assert from "node:assert/strict";
import test from "node:test";
import type { BufferGeometry, Mesh, Object3D } from "three";
import { createKit } from "../kit/index.ts";
import craterDawn from "../platz-abend-krater-m/index.ts";
import ringDawn from "../platz-abend-ring-m/index.ts";
import ring from "../platz-abend-ring/index.ts";
import crater from "./index.ts";

const nets = async (asset: typeof crater) => { const root = await asset.build(createKit(asset.id).kit) as Object3D, out = new Map<string, BufferGeometry>(); root.traverse((o) => { if ((o as Mesh).isMesh) out.set(o.parent!.name, (o as Mesh).geometry); }); return out; };
const PAIRS = [[crater, "part:krater", craterDawn, "part:krater-m"], [ring, "part:heute-ring", ringDawn, "part:ring-m"]] as const;
const channels = (g: BufferGeometry) => { const c = g.attributes.color!, sum = [0, 0, 0]; for (let i = 0; i < c.count; i++) { sum[0]! += c.getX(i); sum[1]! += c.getY(i); sum[2]! += c.getZ(i); } return sum.map((v) => v / c.count) as [number, number, number]; };

test("FA-E-32: Krater und Ring haben am Morgen dasselbe Netz wie am Abend, aber kühles statt kupfernes Licht", async () => {
  for (const [evening, warm, dawn, cool] of PAIRS) {
    const [a, b] = [(await nets(evening)).get(warm)!, (await nets(dawn)).get(cool)!];
    for (const name of ["position", "normal"] as const) assert.deepEqual(b.attributes[name]!.array, a.attributes[name]!.array, `${cool}: ${name}`);
    assert.deepEqual(b.index!.array, a.index!.array, `${cool}: Dreiecke`);
    const [red, , blue] = channels(a), [r, , bl] = channels(b);
    assert.ok(red > blue * 1.5, `${warm}: Rot ${red.toFixed(2)}, Blau ${blue.toFixed(2)}`);
    assert.ok(Math.abs(r - bl) < 0.05, `${cool}: Rot ${r.toFixed(2)}, Blau ${bl.toFixed(2)}`);
  }
});
