// Kantenglättung am Ende der Bildkette. Alle zeitlichen Filter versetzen die Projektion je Bild um einen Bruchteil eines
// Bildpunkts und mitteln über den Verlauf. Sie unterscheiden sich darin, wie lange sie am Verlauf festhalten:
// - `fsr` (im Spiel, bei jeder Hochskalierung): `@pmndrs/upscaler`, nach AMDs FSR 3 gebaut. Nur WebGPU.
// - `traa` (Ersatz ohne WebGPU, siehe `usableFilter`): TRAA von three, 5 bis 30 % vom neuen Bild. Kann nicht hochskalieren, deshalb immer nativ (`usableScale`).
import { Texture, type Camera, type Matrix4, type Node, type NodeFrame, type PassNode, type PerspectiveCamera, type TextureNode, type WebGPURenderer } from "three/webgpu";
import { int, mix, passTexture, screenUV, smoothstep, velocity as motion } from "three/tsl";
import { traa } from "three/addons/tsl/display/TRAANode.js";
import { upscale } from "@pmndrs/upscaler/three";
import { improveFsr, LIT } from "./fsrProgram.ts";
import type { UpscaleName } from "./quality.ts";
import { UncoveredNode } from "./uncovered.ts";
import { isUnseen, restUnseen } from "./unseen.ts";

export const ANTIALIAS = ["fsr", "traa"] as const;
export type Antialias = (typeof ANTIALIAS)[number];

export type Smoothing = {
  image: TextureNode | Node<"vec4">;
  /** Dasselbe Bild an einer anderen Stelle, für die Bewegungsunschärfe */
  at(uv: Node<"vec2">): Node<"vec4">;
  /** Verlauf vergessen, nach einem Schnitt. Nur `fsr` kann das. */
  cut(): void;
  /** Je Bild: Blendet gerade Licht, hält der Verlauf im Stand nur so kurz wie in Bewegung (fsrProgram.ts), dazu `AFTER` Bilder danach. Ein Schnitt beendet das. Nur `fsr` kann das. */
  follow(light: boolean): void;
  /** Alle Programme stehen, und der Verlauf ist gefüllt. Vorher kommt das ungeglättete Bild durch. Wirft, wenn das Übersetzen scheitert. */
  ready(): boolean;
  dispose(): void;
};
type Options = { image: TextureNode; scenePass: PassNode; /** Bewegung je Bildpunkt, meist die des Hauptpasses */ velocity: TextureNode; camera: Camera; /** Schärfen von `fsr`, 0 bis 1 */ sharpness?: number; };

/**
 * Kurzer Verlauf in Bewegung (im Stand gilt der aus fsrProgram.ts), keine Sperre für dünne Linien, feste Belichtung. So, wie das Paket ausgeliefert wird (32 Bilder, Sperre an), zieht es stark nach.
 * `exposure` ändert die Helligkeit nicht: Vor dem Mitteln staucht das Paket helle Werte, bei 1 verschwinden kleine Glanzlichter samt ihrem Leuchten.
 */
const FSR = { maxAccumulation: 8, lockThinFeatures: false, autoExposure: false, exposure: 0.03 };
/** So viele Bilder gilt der kurze Verlauf nach dem Ende einer Blende noch: Er braucht sie, bis er selbst beim letzten Stand ist. */
export const AFTER = 8;
const broken = new WeakSet<WebGPURenderer>();
/** `fsr` rechnet nur mit WebGPU und nicht mehr, sobald sein Übersetzen einmal gescheitert ist. Dann gilt `traa`. */
export const usableFilter = (renderer: WebGPURenderer, wanted: Antialias): Antialias =>
  wanted === "fsr" && (!(renderer.backend as { isWebGPUBackend?: boolean } | undefined)?.isWebGPUBackend || broken.has(renderer)) ? "traa" : wanted;
/** Innenauflösung, mit der wirklich gerechnet wird. Ohne `fsr` rechnet nichts hoch, dann ist sie immer voll. */
export const usableScale = (renderer: WebGPURenderer, wanted: UpscaleName): UpscaleName => (usableFilter(renderer, "fsr") === "fsr" ? wanted : "native");

type Upscaler = { settings: Record<string, number | boolean>; readonly isReady: boolean; prepare(): Promise<void>; resetHistory(): void };
type UpscalerNode = Node<"vec4"> & { upscaler: (Upscaler & { outputTexture: Texture }) | null; _textureNode: TextureNode; _readyUniform: Node<"float">; updateBefore(frame: NodeFrame): void };

function createFsr({ image, scenePass, velocity, camera, sharpness = 0 }: Options): Smoothing {
  // Der Bewegungsknoten gehört allen Ketten. Beim Umbau setzt der andere Filter dessen Projektion nach jedem Bild zurück,
  // deshalb trägt `fsr` seine je Bild neu ein. Sonst steckte sein Versatz in jeder Bewegung.
  const source = { velocity: motion, projectionMatrix: null as Matrix4 | null, beginFrame() { motion.setProjectionMatrix(this.projectionMatrix); } };
  const depth = scenePass.getTextureNode("depth");
  const uncovered = restUnseen(new UncoveredNode(scenePass, camera as PerspectiveCamera));
  const node = upscale(image as never, depth as never, velocity as never, camera as never, { velocityNode: source as never, reactive: uncovered.getTextureNode() as never }) as unknown as UpscalerNode;
  const setup = node.setup.bind(node), dispatch = node.updateBefore.bind(node);
  // Das Paket legt diesen Knoten erst beim Übersetzen an. `at` braucht ihn vorher, das Bild dazu kommt in `setup`.
  const picture = (node._textureNode = passTexture(node as unknown as PassNode, new Texture()) as unknown as TextureNode);
  let frames = 0, left = 0, error: unknown, asked = false, gone = false;
  node.setup = (b) => {
    improveFsr((b.renderer as unknown as { backend: { device: GPUDevice } }).backend.device);
    const out = setup(b), { upscaler } = node;
    if (upscaler) { Object.assign(upscaler.settings, FSR, { sharpness }); picture.value = upscaler.outputTexture; }
    if (upscaler && !asked) {
      asked = true;
      upscaler.prepare().catch((e: unknown) => { if (!gone) { error = e; broken.add(b.renderer as WebGPURenderer); } });
    }
    return out;
  };
  node.updateBefore = (frame) => { if (isUnseen()) return; if (node.upscaler?.isReady) frames++; dispatch(frame); };
  return {
    image: node,
    at: (uv) => mix(image.sample(uv).level(int(0)), picture.sample(uv).level(int(0)), node._readyUniform) as unknown as Node<"vec4">,
    cut() { left = 0; node.upscaler?.resetHistory(); uncovered.forget(); },
    follow(light) {
      const lit = light || left > 0;
      left = light ? AFTER : Math.max(0, left - 1);
      if (node.upscaler) node.upscaler.settings.maxAccumulation = FSR.maxAccumulation + (lit ? LIT : 0);
    },
    ready() { if (error) throw error; return frames >= FSR.maxAccumulation; },
    dispose() { gone = true; motion.setProjectionMatrix(null as never); node.dispose(); uncovered.dispose(); },
  };
}

/**
 * Staub und Schnee melden sich mit einer Maske in z der Bewegung (uncovered.ts). `traa` kennt sie nicht und mittelt schnelle Flocken fast weg. Deshalb kommen
 * sie danach aus dem neuen Bild dazu. Eine Flocke hat 0,55 und kommt ganz.
 * Ein Staubteilchen (höchstens 0,3) bleibt, wie es war: Es ist langsam genug. Masken addieren sich, deshalb können zwei helle Staubteilchen übereinander
 * über die Schwelle kommen, dann stammt dieser Bildpunkt teilweise aus dem neuen Bild. Das gibt es nur ohne WebGPU.
 */
export const fleetingOver = (smooth: Node<"vec4">, now: Node<"vec4">, mask: Node<"float">): Node<"vec4"> => mix(smooth, now, smoothstep(0.3, 0.55, mask)) as unknown as Node<"vec4">;

export function createSmoothing(kind: Antialias, options: Options): Smoothing {
  if (kind === "fsr") return createFsr(options);
  const { image, scenePass, velocity, camera } = options, node = restUnseen(traa(image, scenePass.getTextureNode("depth"), velocity, camera));
  const picture = (node as unknown as { getTextureNode(): TextureNode }).getTextureNode(), moves = scenePass.getTextureNode("velocity") as TextureNode;
  const at = (uv: Node<"vec2">) => fleetingOver(picture.sample(uv).level(int(0)) as unknown as Node<"vec4">, image.sample(uv).level(int(0)) as unknown as Node<"vec4">, moves.sample(uv).level(int(0)).z as Node<"float">);
  return { image: at(screenUV as Node<"vec2">), at, cut() {}, follow() {}, ready: () => true, dispose: () => node.dispose() };
}
