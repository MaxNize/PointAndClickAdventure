// Ein Raum wird vorgezeigt, gleich danach folgt das Bild des Spiels. Die echte Bildkette läuft auf der nachgebauten Grafikkarte,
// mitgeschrieben wird jeder Durchgang und welche Netze in ihm liegen.
import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, MeshStandardNodeMaterial, PlaneGeometry, SpotLight, Vector3, type Camera, type Matrix4, type Object3D } from "three/webgpu";
import { velocity } from "three/tsl";
import { createPreviews } from "../app/previews.ts";
import type { Stage } from "../world/stage.ts";
import type { Antialias } from "./antialias.ts";
import { createFloorArea } from "./floorArea.ts";
import { createPipeline } from "./pipeline.ts";
import { QUALITY } from "./quality.ts";

/** Was über mehrere Bilder mittelt: Kantenfilter, seine Maske, Spiegelbild im Stand und dessen Bewegung */
const HISTORY = { fsr: ["Bodenbewegung", "Bodenruhe", "Freigeworden", "upscale"], traa: ["Bodenbewegung", "Bodenruhe", "TRAA"] };
type Pictured = { passes: string[]; meshes: string[][]; shadows: string[] };

async function setup(antialias: Antialias) {
  const { renderer, scene, camera } = await createFakeGpu(), rooms = new Map<string, { id: string; group: Group }>(), now: Pictured = { passes: [], meshes: [], shadows: [] };
  for (const id of ["hier", "fremd"]) {
    const group = new Group(), box = new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial());
    group.visible = id === "hier";
    box.castShadow = box.receiveShadow = true; box.frustumCulled = false;
    box.onBeforeRender = () => { now.meshes.at(-1)!.push(id); };
    box.onBeforeShadow = () => { now.shadows.push(id); };
    group.add(box); scene.add(group); rooms.set(id, { id, group });
  }
  const floor = new Mesh(new PlaneGeometry(4, 4).rotateX(-Math.PI / 2), new MeshStandardNodeMaterial()), lamp = new SpotLight();
  lamp.castShadow = true; lamp.position.set(0, 4, 4);
  scene.add(floor, lamp, lamp.target);
  camera.position.set(0, 1, 5); camera.updateMatrixWorld();

  const render = renderer.render.bind(renderer) as (o: Object3D, c: Camera) => void;
  renderer.render = ((o: Object3D, c: Camera) => {
    if (o !== scene || c === lamp.shadow.camera) now.passes.push(o.name || "Schatten"); else { now.passes.push("Szene"); now.meshes.push([]); }
    render(o, c);
  }) as never;
  // Der Kantenfilter `fsr` rechnet an three vorbei, er meldet sich nur hier.
  const { device } = renderer.backend as unknown as { device: { createCommandEncoder(d: { label?: string }): unknown } }, encoder = device.createCommandEncoder;
  device.createCommandEncoder = (d) => { if (d.label === "upscale") now.passes.push(d.label); return encoder(d); };

  const pipeline = createPipeline({ renderer, scene, camera, quality: { ...QUALITY.hoch, antialias } });
  pipeline.setFloor({ height: -0.5, area: createFloorArea([[-3, -3], [3, -3], [3, 3], [-3, 3]].map(([x, z]) => new Vector3(x, -0.5, z))), skip: () => [] });
  const stage = { rooms, show(ids: string[]) { for (const r of rooms.values()) r.group.visible = ids.includes(r.id); } } as unknown as Stage;
  const taken = (run: () => void): Pictured => { Object.assign(now, { passes: [], meshes: [], shadows: [] }); run(); return { passes: [...now.passes].sort(), meshes: now.meshes.map((m) => [...new Set(m)]), shadows: [...new Set(now.shadows)] }; };
  let unseen: Pictured | undefined;
  const previews = createPreviews({ renderer, stage, refresh() {}, draw() { unseen = taken(pipeline.render); } });
  const { nodeFrame } = (renderer as unknown as { _nodes: { nodeFrame: { update(): void } } })._nodes;
  /** Ein Bild des Spiels, wie in app/startGame.ts: erst die Vorschau, dann bewegt sich etwas, dann das Bild */
  const frame = (move = () => {}): Pictured => { unseen = undefined; nodeFrame.update(); previews.run(); move(); camera.updateMatrixWorld(); return taken(pipeline.render); };
  for (let i = 0; i < 40 && (i < 3 || !pipeline.smoothed); i++) { frame(); await new Promise((r) => setTimeout(r, 1)); }
  assert.ok(pipeline.smoothed, "Der Kantenfilter ist bereit");
  return { camera, box: rooms.get("hier")!.group, frame, reveal: () => void previews.reveal("fremd"), unseen: () => unseen! };
}

for (const antialias of ["fsr", "traa"] as const) {
  test(`FA-E-31: Wird ein Raum vorgezeigt, zeigt dasselbe Bild trotzdem nur den eigenen, auch im Boden und im Schatten (${antialias})`, async () => {
    const { frame, reveal, unseen } = await setup(antialias), usual = frame();
    assert.deepEqual([usual.meshes, usual.shadows], [[["hier"], ["hier"]], ["hier"]], "Hauptpass und Spiegelbild");
    reveal(); reveal();
    assert.deepEqual(frame(), usual, "Kein Durchgang fehlt, und der fremde Raum ist in keinem");
    assert.deepEqual([unseen().meshes, unseen().shadows], [[["hier", "fremd"], ["hier", "fremd"]], ["hier", "fremd"]], "Vorgezeigt wird er ganz, auch der zweite im selben Bild");
    assert.deepEqual(frame(), usual);
  });

  test(`FA-E-31: Wird ein Raum vorgezeigt, ruht jeder Verlauf, alles andere läuft (${antialias})`, async () => {
    const { frame, reveal, unseen } = await setup(antialias), usual = frame();
    reveal(); frame();
    const rests = HISTORY[antialias];
    assert.deepEqual(rests.filter((name) => !usual.passes.includes(name)), [], "Sonst laufen sie alle");
    assert.deepEqual(unseen().passes, usual.passes.filter((name) => !rests.includes(name)));
  });
}

test("FA-E-31: Nach dem Vorzeigen kennt das Bild die Bewegung seit dem vorigen, von der Kamera und von Dingen", async () => {
  const { frame, reveal, camera, box } = await setup("fsr"), { previousCameraViewMatrix: view, previousModelWorldMatrix: model } = velocity as unknown as Record<string, { value: Matrix4 }>;
  const seen: number[] = [];
  box.children[0]!.onAfterRender = () => { seen.push(model!.value.elements[12]!); };
  const move = () => { seen.length = 0; camera.position.x += 0.1; box.position.x += 0.2; };
  frame(move); frame(move);
  const before = camera.matrixWorldInverse.clone(), at = box.position.x;
  reveal(); frame(move);
  assert.deepEqual(view!.value.elements, before.elements);
  assert.ok(seen.length > 0 && Math.abs(seen.at(-1)! - at) < 1e-6, `${seen.at(-1)} statt ${at}`);
});
