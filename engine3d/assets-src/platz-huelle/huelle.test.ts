// Die Hülle des Platzes ist aus jeder Kamera geschlossen: Wo nichts steht, wäre das Bild schwarz.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { type Mesh, MeshBasicMaterial, PerspectiveCamera, Raycaster, Vector2, Vector3 } from "three";
import { createKit } from "../kit/index.ts";
import bruestung from "../platz-bruestung/index.ts";
import himmel from "../platz-himmel/index.ts";
import mulde from "../platz-mulde/index.ts";
import ring from "../platz-ring/index.ts";
import stein from "../platz-stein/index.ts";
import huelle from "./index.ts";
import { POSTS } from "./plan.ts";

/** Stellen im Bild, −1 bis 1: vor allem oben und am Rand, dort fehlte zuerst etwas */
const SPOTS = [-0.97, -0.7, -0.4, 0.4, 0.7, 0.97].flatMap((x) => [[x, 0.3], [x, 0.92]] as const).concat([[-0.97, -0.3], [0.97, -0.3]] as never);
type Look = { position: [number, number, number]; target: [number, number, number]; fov: number };
const read = (name: string) => JSON.parse(readFileSync(new URL(`../../kapitel1/world3d/platz/${name}.json`, import.meta.url), "utf8"));
type Hour = "tag" | "nacht";
/** Alles, was den Blick schließt, je Tageszeit mit ihrem Himmel. Klickkörper zählen nicht. */
const nets: Record<Hour, Mesh[]> = { tag: [], nacht: [] };
for (const asset of [huelle, ring, himmel, stein, mulde, bruestung]) {
  const kit = createKit(asset.id), root = await asset.build((kit as unknown as { kit?: never }).kit ?? (kit as never));
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o as Mesh, names = `${o.name} ${o.parent?.name} ${o.parent?.parent?.name}`;
    if (!m.isMesh || /hotspot/.test(names)) return;
    m.material = new MeshBasicMaterial();
    if (!names.includes("himmel-nacht")) nets.tag.push(m);
    if (!names.includes("himmel-tag")) nets.nacht.push(m);
  });
}

for (const hour of ["tag", "nacht"] as const) test(`FA-E-40: Aus keiner Kamera des Platzes blickt man an Mauer, Himmel und Stein vorbei ins Schwarze (${hour})`, () => {
  const { cameras } = read("cameras"), { scenes } = read("szenen"), views: [string, Look][] = [["standard", read("base").cameras.standard], ...Object.entries(cameras as Record<string, Look>)];
  for (const [id, scene] of Object.entries(scenes as Record<string, { shots: { path: Look[] }[] }>)) scene.shots.forEach((shot, i) => shot.path.forEach((p, k) => views.push([`${id} ${i}.${k}`, p])));
  const holes: string[] = [], ray = new Raycaster(), ahead = new Vector3();
  for (const [name, { position, target, fov }] of views) {
    const camera = new PerspectiveCamera(fov, 16 / 9, 0.1, 60);
    camera.position.set(...position); camera.lookAt(...target); camera.updateMatrixWorld(true); camera.getWorldDirection(ahead);
    for (const [x, y] of SPOTS) {
      ray.setFromCamera(new Vector2(x, y), camera);
      const hit = ray.intersectObjects(nets[hour], false)[0];
      if (!hit || hit.point.sub(camera.position).dot(ahead) > 60) holes.push(`${name} bei ${x}, ${y}`);
    }
  }
  assert.ok(views.length > 12, "ohne Kameras prüft der Test nichts");
  assert.deepEqual(holes, []);
});

test("FA-E-40: Wachen und Feuer stehen auf dem Boden oder auf der Krone in einem offenen Bogen, nie in der Luft", () => {
  const down = new Vector3(0, -1, 0), solid = nets.tag.filter((m) => !/himmel|glut/.test(`${m.name} ${m.parent?.name}`));
  for (const { fire, guard } of POSTS) for (const [x, y, z] of [fire, guard]) {
    const hit = new Raycaster(new Vector3(x, y + 0.5, z), down).intersectObjects(solid, false)[0];
    assert.ok(hit && Math.abs(hit.point.y - y) < 0.06, `${[x, y, z].map((v) => v.toFixed(1)).join(", ")}: Halt bei ${hit?.point.y.toFixed(2)}`);
  }
});
