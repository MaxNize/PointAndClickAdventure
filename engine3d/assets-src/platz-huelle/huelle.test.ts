// Die Hülle des Platzes ist aus jeder Kamera geschlossen: Wo nichts steht, wäre das Bild schwarz.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { type Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import huelle from "./index.ts";

/** Stellen im Bild, −1 bis 1: vor allem oben und am Rand, dort fehlte zuerst etwas */
const SPOTS = [-0.97, -0.7, -0.4, 0.4, 0.7, 0.97].flatMap((x) => [[x, 0.3], [x, 0.92]] as const).concat([[-0.97, -0.3], [0.97, -0.3]] as never);
type Look = { position: [number, number, number]; target: [number, number, number]; fov: number };
const read = (name: string) => JSON.parse(readFileSync(new URL(`../../kapitel1/world3d/platz/${name}.json`, import.meta.url), "utf8"));
const kit = createKit("platz-huelle"), hull = await huelle.build((kit as unknown as { kit?: never }).kit ?? (kit as never)), nets: Mesh[] = [];
hull.updateMatrixWorld(true);
hull.traverse((o) => { const m = o as Mesh; if (m.isMesh && !/hotspot/.test(`${o.name} ${o.parent?.name}`)) { m.material = new MeshBasicMaterial(); nets.push(m); } });

test("FA-E-40: Aus keiner Kamera des Platzes blickt man an der Hülle vorbei ins Schwarze", () => {
  const { cameras } = read("cameras"), { scenes } = read("szenen"), views: [string, Look][] = [["standard", read("base").cameras.standard], ...Object.entries(cameras as Record<string, Look>)];
  for (const [id, scene] of Object.entries(scenes as Record<string, { shots: { path: Look[] }[] }>)) scene.shots.forEach((shot, i) => shot.path.forEach((p, k) => views.push([`${id} ${i}.${k}`, p])));
  const holes: string[] = [], ray = new Raycaster(), ahead = new Vector3();
  for (const [name, { position, target, fov }] of views) {
    const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 60);
    camera.position.set(...position); camera.lookAt(...target); camera.updateMatrixWorld(true); camera.getWorldDirection(ahead);
    for (const [x, y] of SPOTS) {
      ray.setFromCamera(new Vector2(x, y), camera);
      const hit = ray.intersectObjects(nets, false)[0];
      if (!hit || hit.point.sub(camera.position).dot(ahead) > 60) holes.push(`${name} bei ${x}, ${y}`);
    }
  }
  assert.ok(views.length > 12, "ohne Kameras prüft der Test nichts");
  assert.deepEqual(holes, []);
});
