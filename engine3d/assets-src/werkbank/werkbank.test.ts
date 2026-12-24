// Der Uhrwerkvogel steht bei 885, 365 auf der Platte, Höhe genau 0,9 m, nichts liegt dort im Weg.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { Raycaster, Vector3, type Mesh, type MeshStandardMaterial } from "three";
import { ROOT } from "../../tools/lib/alias.mjs";
import { createKit } from "../kit/index.ts";
import asset from "./index.ts";

test("FA-E-32: wo der Uhrwerkvogel steht, ist die Platte leer und genau 0,9 m hoch", async () => {
  const places = JSON.parse(fs.readFileSync(`${ROOT}world3d/werkstatt/base.json`, "utf8")).assets as { id: string; at: [number, number]; elevation?: number }[];
  const bench = places.find((a) => a.id === "werkbank")!, bird = places.find((a) => a.id === "uhrwerkvogel")!;
  const root = await asset.build(createKit("werkbank").kit), meshes: Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverse((o) => { if ((o as Mesh).isMesh) meshes.push(o as Mesh); });
  const x = (bird.at[0] - bench.at[0]) * 0.005, z = (bird.at[1] - bench.at[1]) * 0.005, ray = new Raycaster(), seams: number[] = [];
  // Kasten aus dem Grundriss: 45 × 35 cm um die Mitte
  for (let i = -9; i <= 9; i++) for (let k = -7; k <= 7; k++) {
    ray.set(new Vector3(x + i * 0.025, 2, z + k * 0.025 + 0.0007), new Vector3(0, -1, 0));
    const hit = ray.intersectObjects(meshes, false)[0], y = 2 - hit.distance;
    if (y < 0.9 - 1e-6) { seams.push(y); continue; }
    assert.ok(Math.abs(y - bird.elevation!) < 1e-5, `Höhe ${y.toFixed(4)} bei ${i}, ${k} (${(hit.object as Mesh<never, MeshStandardMaterial>).material.name})`);
  }
  // Nur die Fugen zwischen den Bohlen liegen tiefer
  assert.ok(seams.length <= 2 * 19, `${seams.length} Punkte unter der Oberkante`);
});
