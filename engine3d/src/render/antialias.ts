// Kantenglättung am Ende der Bildkette. Alle zeitlichen Filter versetzen die Projektion je Bild um einen Bruchteil eines
// Bildpunkts und mitteln über den Verlauf. Sie unterscheiden sich darin, wie lange sie am Verlauf festhalten:
// - `fsr` (im Spiel, bei jeder Hochskalierung): `@pmndrs/upscaler`, nach AMDs FSR 3 gebaut. Nur WebGPU.
// - `traa` (Ersatz ohne WebGPU, siehe `usableFilter`): TRAA von three, 5 bis 30 % vom neuen Bild. Kann nicht hochskalieren, deshalb immer nativ (`usableScale`).
import type { Camera, Matrix4, Node, NodeFrame, PassNode, PerspectiveCamera, TextureNode, WebGPURenderer } from "three/webgpu";
import { velocity as motion } from "three/tsl";
import { traa } from "three/addons/tsl/display/TRAANode.js";
import { upscale } from "@pmndrs/upscaler/three";
import { improveFsr } from "./fsrProgram.ts";
import type { UpscaleName } from "./quality.ts";
import { UncoveredNode } from "./uncovered.ts";

export const ANTIALIAS = ["fsr", "traa"] as const;
export type Antialias = (typeof ANTIALIAS)[number];

export type Smoothing = {
  image: TextureNode | Node<"vec4">;
  /** Verlauf vergessen, nach einem Schnitt. Nur `fsr` kann das. */
  cut(): void;
  /** Alle Programme stehen, und der Verlauf ist gefüllt. Vorher kommt das ungeglättete Bild durch. Wirft, wenn das Übersetzen scheitert. */
  ready(): boolean;
  dispose(): void;
};
type Options = { image: TextureNode; scenePass: PassNode; camera: Camera; /** Schärfen von `fsr`, 0 bis 1 */ sharpness?: number };

/**
 * Kurzer Verlauf in Bewegung (im Stand gilt der aus fsrProgram.ts), keine Sperre für dünne Linien, feste Belichtung. So, wie das Paket ausgeliefert wird (32 Bilder, Sperre an), zieht es stark nach.
 * `exposure` ändert die Helligkeit nicht: Vor dem Mitteln staucht das Paket helle Werte, bei 1 verschwinden kleine Glanzlichter samt ihrem Leuchten.
 */
const FSR = { maxAccumulation: 8, lockThinFeatures: false, autoExposure: false, exposure: 0.03 };

const broken = new WeakSet<WebGPURenderer>();
/** `fsr` rechnet nur mit WebGPU und nicht mehr, sobald sein Übersetzen einmal gescheitert ist. Dann gilt `traa`. */
export const usableFilter = (renderer: WebGPURenderer, wanted: Antialias): Antialias =>
  wanted === "fsr" && (!(renderer.backend as { isWebGPUBackend?: boolean } | undefined)?.isWebGPUBackend || broken.has(renderer)) ? "traa" : wanted;
/** Innenauflösung, mit der wirklich gerechnet wird. Ohne `fsr` rechnet nichts hoch, dann ist sie immer voll. */
export const usableScale = (renderer: WebGPURenderer, wanted: UpscaleName): UpscaleName => (usableFilter(renderer, "fsr") === "fsr" ? wanted : "native");

type Upscaler = { settings: Record<string, number | boolean>; readonly isReady: boolean; prepare(): Promise<void>; resetHistory(): void };
type UpscalerNode = Node<"vec4"> & { upscaler: Upscaler | null; updateBefore(frame: NodeFrame): void };

function createFsr({ image, scenePass, camera, sharpness = 0 }: Options): Smoothing {
  // Der Bewegungsknoten gehört allen Ketten. Beim Umbau setzt der andere Filter dessen Projektion nach jedem Bild zurück,
  // deshalb trägt `fsr` seine je Bild neu ein. Sonst steckte sein Versatz in jeder Bewegung.
  const source = { velocity: motion, projectionMatrix: null as Matrix4 | null, beginFrame() { motion.setProjectionMatrix(this.projectionMatrix); } };
  const depth = scenePass.getTextureNode("depth"), velocity = scenePass.getTextureNode("velocity");
  const uncovered = new UncoveredNode(scenePass, camera as PerspectiveCamera);
  const node = upscale(image as never, depth as never, velocity as never, camera as never, { velocityNode: source as never, reactive: uncovered.getTextureNode() as never }) as unknown as UpscalerNode;
  const setup = node.setup.bind(node), dispatch = node.updateBefore.bind(node);
  let frames = 0, error: unknown, asked = false, gone = false;
  node.setup = (b) => {
    improveFsr((b.renderer as unknown as { backend: { device: GPUDevice } }).backend.device);
    const out = setup(b), { upscaler } = node;
    if (upscaler) Object.assign(upscaler.settings, FSR, { sharpness });
    if (upscaler && !asked) {
      asked = true;
      upscaler.prepare().catch((e: unknown) => { if (!gone) { error = e; broken.add(b.renderer as WebGPURenderer); } });
    }
    return out;
  };
  node.updateBefore = (frame) => { if (node.upscaler?.isReady) frames++; dispatch(frame); };
  return {
    image: node,
    cut() { node.upscaler?.resetHistory(); uncovered.forget(); },
    ready() { if (error) throw error; return frames >= FSR.maxAccumulation; },
    dispose() { gone = true; motion.setProjectionMatrix(null as never); node.dispose(); uncovered.dispose(); },
  };
}

export function createSmoothing(kind: Antialias, options: Options): Smoothing {
  if (kind === "fsr") return createFsr(options);
  const { image, scenePass, camera } = options, node = traa(image, scenePass.getTextureNode("depth"), scenePass.getTextureNode("velocity"), camera);
  return { image: (node as unknown as { getTextureNode(): TextureNode }).getTextureNode(), cut() {}, ready: () => true, dispose: () => node.dispose() };
}
