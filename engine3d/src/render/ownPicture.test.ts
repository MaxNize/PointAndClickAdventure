// Bilder von Hand zeigen den Stand ihres Schritts, ohne echte Grafik (FA-E-34). Ohne eigene Bildnummer sind beide Tests rot.
import { createFakeGpu } from "../../tools/lib/fakeGpu.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Mesh, MeshStandardNodeMaterial, SpotLight, type Camera, type PassNode, type Scene } from "three/webgpu";
import { warmPass } from "../world/warmPass.ts";
import { ownPicture } from "./ownPicture.ts";

/** Wand, Figur und Lampe mit Schatten. `seen`: je Zeichnen, ob es die Schattenkarte ist, wo die Lampe steht und ob die Figur dabei ist */
async function setup() {
  const { renderer, scene, camera, main } = await createFakeGpu(), lamp = new SpotLight(0xffffff, 5), wall = new Mesh(new BoxGeometry(), new MeshStandardNodeMaterial()), figure = wall.clone();
  for (const o of [wall, figure]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; }
  lamp.position.set(0, 0, 3); lamp.castShadow = true;
  scene.add(wall, figure, lamp, lamp.target);
  const seen: { map: boolean; x: number; figure: boolean }[] = [], render = renderer.render.bind(renderer);
  renderer.render = (s: Scene, c: Camera) => { seen.push({ map: c !== camera, x: lamp.position.x, figure: figure.visible }); render(s, c); };
  const inner = renderer as unknown as { _callDepth: number; _nodes: { nodeFrame: { renderer: unknown; updateBeforeNode(node: PassNode): void } } }, { nodeFrame } = inner._nodes;
  // Wie der Ausgang der Bildkette: three fragt den Hauptpass über seine Bildnummer.
  const picture = () => { inner._callDepth++; nodeFrame.renderer = renderer; try { nodeFrame.updateBeforeNode(main); } finally { inner._callDepth--; } };
  const step = ownPicture(renderer, picture);
  step(); seen.length = 0;
  return { renderer, main, lamp, figure, seen, step };
}

test("FA-E-34: Zwei Schritte im selben Bild des Browsers zeigen Lampe und Schatten je an ihrem neuen Ort", async () => {
  const { lamp, seen, step } = await setup();
  for (const x of [0.1, 0.2]) { lamp.position.x = x; step(); }
  for (const map of [true, false]) assert.deepEqual(seen.filter((s) => s.map === map).map((s) => s.x), [0.1, 0.2], map ? "Schattenkarte" : "Bild");
});

test("FA-E-34: Nach dem Aufwärmen zeigt der nächste Schritt wieder Figur und Schatten, nicht das Bild des Aufwärmens", async () => {
  const { renderer, main, figure, seen, step } = await setup();
  figure.visible = false; warmPass(renderer, () => main).draw(); figure.visible = true;
  seen.length = 0; step();
  for (const map of [true, false]) assert.deepEqual(seen.filter((s) => s.map === map).map((s) => s.figure), [true], map ? "Schattenkarte" : "Bild");
});
