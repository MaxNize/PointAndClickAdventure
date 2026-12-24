// Prüfseite für tools/check/steps/hauptpass.mjs: Bewegungsvektoren je Ecke gegen die je Bildpunkt, wie three sie rechnet.
import { Bone, BoxGeometry, CylinderGeometry, Float32BufferAttribute, FloatType, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, PlaneGeometry, RenderTarget, Scene, Skeleton, SkinnedMesh, Uint16BufferAttribute, WebGPURenderer } from "three/webgpu";
import { mrt, output, velocity } from "three/tsl";
import { moveVelocityToVertices } from "../src/render/velocity.ts";
import { nextFrame } from "./frames.ts";

const SIZE = 256;
/** Schlauch mit zwei Gelenken. Knickt das obere ab, bewegt sich nur seine obere Hälfte. */
function createTube() {
  const geometry = new CylinderGeometry(0.4, 0.4, 2, 12, 8), y = geometry.getAttribute("position"), index: number[] = [], weight: number[] = [];
  for (let i = 0; i < y.count; i++) { const up = Math.min(1, Math.max(0, y.getY(i) + 0.5)); index.push(0, 1, 0, 0); weight.push(1 - up, up, 0, 0); }
  geometry.setAttribute("skinIndex", new Uint16BufferAttribute(index, 4));
  geometry.setAttribute("skinWeight", new Float32BufferAttribute(weight, 4));
  const root = new Bone(), top = new Bone(), tube = new SkinnedMesh(geometry, new MeshBasicNodeMaterial());
  root.position.y = -1; top.position.y = 1;
  root.add(top); tube.add(root); tube.bind(new Skeleton([root, top]));
  return { tube, root, top };
}

async function shoot(forceWebGL: boolean, perVertex: boolean): Promise<Float32Array> {
  const node = velocity as unknown as { setup?: unknown; setProjectionMatrix(m: unknown): void };
  delete node.setup; // zurück auf den Weg von three
  if (perVertex) moveVelocityToVertices();
  const renderer = new WebGPURenderer({ forceWebGL }), target = new RenderTarget(SIZE, SIZE, { type: FloatType, count: 2 });
  target.textures[0]!.name = "output"; target.textures[1]!.name = "velocity";
  await renderer.init();
  renderer.setMRT(mrt({ output, velocity }));
  const scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.1, 50), { tube, root, top } = createTube();
  const floor = new Mesh(new PlaneGeometry(12, 12), new MeshBasicNodeMaterial()), box = new Mesh(new BoxGeometry(), new MeshBasicNodeMaterial());
  floor.rotation.x = -Math.PI / 2; floor.position.y = -1;
  const pieces = new InstancedMesh(new BoxGeometry(0.4, 0.4, 0.4), new MeshBasicNodeMaterial(), 2);
  scene.add(tube, floor, box, pieces);
  camera.updateProjectionMatrix();
  // Wie die Kantenglättung: Das Bild ist um einen halben Bildpunkt versetzt, die Bewegung rechnet ohne Versatz.
  node.setProjectionMatrix(camera.projectionMatrix.clone());
  camera.setViewOffset(SIZE, SIZE, 0.5, -0.3, SIZE, SIZE);
  for (let i = 0; i < 4; i++) {
    camera.position.set(0.1 * i, 0.6, 4 - 0.08 * i); camera.lookAt(0, 0, 0);
    tube.position.x = -0.8 + 0.05 * i; root.rotation.y = 0.1 * i; top.rotation.z = -0.15 * i;
    box.position.set(1.4, 0.05 * i, 0); box.rotation.y = 0.12 * i;
    for (const k of [0, 1]) pieces.setMatrixAt(k, new Matrix4().makeRotationY(0.1 * i * (k + 1)).setPosition(k * 0.8, 1 - 0.06 * i, 0.5));
    pieces.instanceMatrix.needsUpdate = true;
    nextFrame(renderer);
    renderer.setRenderTarget(target); renderer.render(scene, camera);
  }
  const px = await renderer.readRenderTargetPixelsAsync(target, 0, 0, SIZE, SIZE, 1) as Float32Array;
  node.setProjectionMatrix(null);
  renderer.dispose();
  return px;
}

/** In Bildpunkten: größter Abstand der beiden Wege und größte Bewegung im Bild */
export async function compareVelocity(forceWebGL: boolean): Promise<{ apart: number; largest: number }> {
  try {
    const fragment = await shoot(forceWebGL, false), vertex = await shoot(forceWebGL, true);
    let apart = 0, largest = 0;
    for (let i = 0; i < fragment.length; i++) {
      if (i % 4 > 1) continue;
      apart = Math.max(apart, Math.abs(fragment[i]! - vertex[i]!) * SIZE / 2);
      largest = Math.max(largest, Math.abs(fragment[i]!) * SIZE / 2);
    }
    return { apart, largest };
  } finally { moveVelocityToVertices(); }
}
