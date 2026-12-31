// Prüfseite für tools/check/steps/spiegelung.mjs: Sitzt die Spiegelung an der richtigen Stelle? Eine Kugel steht an drei Orten eines
// leeren, gedrehten Raums. Aus der Aufnahme von der Raummitte muss sie dasselbe Bild zeigen wie aus einer Aufnahme an ihrem Ort.
import { BackSide, BoxGeometry, DataUtils, Group, HalfFloatType, Matrix4, Mesh, MeshBasicNodeMaterial, MeshStandardNodeMaterial, PerspectiveCamera, Quaternion, RenderTarget, Scene, SphereGeometry, Vector3, WebGPURenderer } from "three/webgpu";
import { positionLocal, sin, vec3 } from "three/tsl";
import { RoomMirrorNode, type MirrorPlace } from "../src/features/light/roomMirror.ts";
import { createCapture } from "../src/render/capture.ts";
import { createPipeline } from "../src/render/pipeline.ts";
import { QUALITY } from "../src/render/quality.ts";
import { countPrograms } from "./capture.ts";
import { nextFrame } from "./frames.ts";

export type MirrorCheck = { /** Mittlerer Abstand in Stufen von 255 je Ort */ apart: number[]; /** Dasselbe ohne Kasten, als Gegenprobe */ flat: number[]; /** Neue Programme beim Wechsel der Aufnahme */ programs: number };
const SIZE = 96, ROOM = new Vector3(8, 4, 5);

export async function checkMirror(forceWebGL: boolean): Promise<MirrorCheck> {
  const renderer = new WebGPURenderer({ forceWebGL }), scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.1, 60);
  renderer.setSize(SIZE, SIZE);
  await renderer.init();
  const pipeline = createPipeline({ renderer, scene, camera, quality: QUALITY.niedrig }), capture = createCapture(renderer, () => pipeline.scenePass);
  const room = new Group(), walls = new Mesh(new BoxGeometry(...ROOM.toArray()), new MeshBasicNodeMaterial({ side: BackSide }));
  // Breite Streifen in jeder Achse: Ein Versatz fällt auf, die Auflösung der Aufnahme nicht.
  (walls.material as MeshBasicNodeMaterial).colorNode = vec3(sin(positionLocal.x.mul(1.7)), sin(positionLocal.y.mul(2.1).add(1)), sin(positionLocal.z.mul(1.9).add(2))).mul(0.4).add(0.5);
  walls.position.copy(ROOM).multiplyScalar(0.5);
  room.add(walls);
  room.position.set(3, 0, -7); room.rotation.y = -1;
  scene.add(room);
  scene.updateMatrixWorld(true);
  const turn = room.getWorldQuaternion(new Quaternion()), place = (from: Vector3, wide = 0): MirrorPlace => ({ toRoom: new Matrix4().copy(room.matrixWorld).invert(), low: new Vector3(-wide, -wide, -wide), high: ROOM.clone().addScalar(wide), radius: 1000, from });
  const shoot = (from: Vector3) => { const into = capture.empty(), sides = capture.begin(scene, room.localToWorld(from.clone()), into, turn); do nextFrame(renderer); while (sides.next()); return into.texture; };

  const stage = new Scene(), ball = new Mesh(new SphereGeometry(0.15, 48, 32), new MeshStandardNodeMaterial({ metalness: 1, roughness: 0 })), eye = new PerspectiveCamera(16, 1, 0.1, 20), out = new RenderTarget(SIZE, SIZE, { type: HalfFloatType });
  const middle = new Vector3(4, 1.7, 2.6), fromMiddle = shoot(middle), mirror = new RoomMirrorNode(fromMiddle);
  (ball.material as MeshStandardNodeMaterial).envNode = mirror as unknown as MeshStandardNodeMaterial["envNode"];
  stage.add(ball);
  const picture = async () => {
    nextFrame(renderer);
    renderer.setRenderTarget(out); renderer.clear(); renderer.render(stage, eye); renderer.setRenderTarget(null);
    return (await renderer.readRenderTargetPixelsAsync(out, 0, 0, SIZE, SIZE) as Uint16Array).slice();
  };
  const apart = (a: Uint16Array, b: Uint16Array) => {
    let sum = 0, n = 0;
    // Nur die Mitte der Kugel: Am Rand spiegelt sie die Wand hinter sich, dort zählt jeder Bildpunkt einen halben Raum.
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (Math.hypot(x - SIZE / 2, y - SIZE / 2) < SIZE * 0.3) for (let k = 0; k < 3; k++) { const i = 4 * (y * SIZE + x) + k; sum += 255 * Math.abs(DataUtils.fromHalfFloat(a[i]!) - DataUtils.fromHalfFloat(b[i]!)); n++; }
    return sum / n;
  };
  const result: MirrorCheck = { apart: [], flat: [], programs: 0 };
  let count: { now: number } | undefined;
  for (const at of [new Vector3(1.2, 1.4, 1.2), new Vector3(4.2, 1.1, 4.2), new Vector3(6.9, 2.6, 1.5)]) {
    const own = shoot(at);
    ball.position.copy(room.localToWorld(at.clone())); eye.position.copy(ball.position).add(new Vector3(0.4, 0.3, 1.2)); eye.lookAt(ball.position);
    stage.updateMatrixWorld(true); eye.updateMatrixWorld(true);
    mirror.set(own, place(at), 1);
    const truth = await picture();
    count ??= countPrograms(renderer);
    mirror.set(fromMiddle, place(middle), 1);
    result.apart.push(apart(await picture(), truth));
    mirror.set(fromMiddle, place(middle, 500), 1);
    result.flat.push(apart(await picture(), truth));
  }
  result.programs = count!.now;
  renderer.dispose();
  return result;
}
