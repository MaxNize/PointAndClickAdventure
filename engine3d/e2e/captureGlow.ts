// Prüfseite für tools/check/steps/spiegelung.mjs: Sitzen gemalte Flammen (src/render/captureGlow.ts) in der Aufnahme dort, wo
// eine leuchtende Kugel säße, auf allen sechs Seiten? Und verdeckt ein Gegenstand davor sie?
import { BackSide, BoxGeometry, Color, DataUtils, Mesh, MeshBasicNodeMaterial, PerspectiveCamera, PMREMGenerator, Quaternion, Scene, SphereGeometry, Vector3, WebGPURenderer, type CubeRenderTarget } from "three/webgpu";
import { CAPTURE_SIZE, createCapture } from "../src/render/capture.ts";
import type { Glow } from "../src/render/captureGlow.ts";
import { createPipeline } from "../src/render/pipeline.ts";
import { QUALITY } from "../src/render/quality.ts";
import { countPrograms, readFace } from "./capture.ts";
import { nextFrame } from "./frames.ts";

export type GlowCheck = {
  /** Abstand der hellsten Stelle zur Kugel in Bildpunkten je Seite, unendlich: nichts zu sehen */ apart: number[];
  /** Hellster Wert der Seite, auf der etwas vor der Flamme steht */ hidden: number;
  /** Neue Programme der zweiten Aufnahme */ programs: number;
};

/** Schwerpunkt des Hellen auf einer Seite und ihr hellster Wert */
function brightest(face: Uint16Array): { x: number; y: number; most: number } {
  let x = 0, y = 0, sum = 0, most = 0;
  for (let i = 0; i < face.length; i += 4) {
    const v = DataUtils.fromHalfFloat(face[i]!);
    most = Math.max(most, v);
    if (v < 0.5) continue;
    x += v * ((i / 4) % CAPTURE_SIZE); y += v * Math.floor(i / 4 / CAPTURE_SIZE); sum += v;
  }
  return { x: x / sum, y: y / sum, most };
}

export async function checkGlow(forceWebGL: boolean): Promise<GlowCheck> {
  const renderer = new WebGPURenderer({ forceWebGL }), scene = new Scene(), camera = new PerspectiveCamera(50, 1, 0.1, 60);
  renderer.setSize(64, 64);
  await renderer.init();
  const pipeline = createPipeline({ renderer, scene, camera, quality: QUALITY.niedrig }), capture = createCapture(renderer, () => pipeline.scenePass);
  const dark = new MeshBasicNodeMaterial({ color: 0x050505, side: BackSide });
  scene.add(new Mesh(new BoxGeometry(12, 12, 12), dark));
  const from = new Vector3(0.3, 0.4, -0.2), white = new MeshBasicNodeMaterial({ color: new Color(4, 4, 4) });
  // Je Seite ein Punkt, überall anders neben der Mitte: So fällt eine gedrehte oder gespiegelte Seite auf.
  const spots = [[3, 0.9, 0.5], [-3, 0.7, 1.1], [0.8, 3, -0.6], [-0.9, -3, -0.7], [1, 0.6, 3], [-0.7, 1.2, -3]].map((p) => new Vector3(...p as [number, number, number]).add(from));
  const shoot = (glows: readonly Glow[]) => { const into = capture.empty(), sides = capture.begin(scene, from, into, new Quaternion(), glows); do nextFrame(renderer); while (sides.next()); return into; };
  const centers = async (target: CubeRenderTarget) => { const out = []; for (let f = 0; f < 6; f++) out.push(brightest(await readFace(renderer, target, f))); return out; };
  const glows = spots.map((at): Glow => ({ at, radius: 0.12, color: new Color(4, 4, 4) })), got = await centers(shoot(glows));

  const count = countPrograms(renderer), block = new Mesh(new BoxGeometry(0.8, 0.8, 0.8).scale(-1, 1, 1), dark); // von außen zu sehen, mit demselben Material
  block.position.copy(spots[0]!).sub(from).multiplyScalar(0.5).add(from);
  scene.add(block); scene.updateMatrixWorld(true);
  // Welche Seite nach rechts zeigt, hängt an der Schnittstelle: Es zählt die dunkelste, die übrigen fünf bleiben hell.
  const hidden = Math.min(...(await centers(shoot(glows))).map((c) => c.most)), programs = count.now;
  scene.remove(block);

  scene.add(...spots.map((at) => { const ball = new Mesh(new SphereGeometry(0.12, 24, 16), white); ball.position.copy(at); return ball; }));
  const wanted = await centers(new PMREMGenerator(renderer).fromScene(scene, 0, 0.05, 40, { size: CAPTURE_SIZE, position: from }) as CubeRenderTarget);
  const apart = got.map((g, i) => { const d = Math.hypot(g.x - wanted[i]!.x, g.y - wanted[i]!.y); return Number.isFinite(d) ? d : 999; });
  renderer.dispose();
  return { apart, hidden, programs };
}
