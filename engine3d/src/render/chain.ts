// Alles, was hinter dem Hauptpass kommt: Verdeckung, Kontaktschatten, Spiegelung, Lichtbahnen und Tiefenschärfe in Innenauflösung, dann
// Kantenglättung auf Ausgabegröße (antialias.ts), Bewegungsunschärfe, Leuchten, Vignette. Was rauscht, liegt vor ihr, damit es mitgeglättet wird. Die Tiefenschärfe
// liegt davor, weil sie in Ausgabegröße mehr als doppelt so viel kostet. Der Hauptpass gehört pipeline.ts und bleibt, wenn
// hier ein Effekt dazukommt oder wegfällt.
import type { Camera, Node, NodeBuilder, NodeFrame, PassNode, PerspectiveCamera, TextureNode } from "three/webgpu";
import { float, mix, rtt, sample, screenUV, uniform, unpackRGBToNormal, uv, vec3, vec4 } from "three/tsl";
import { bilateralBlur, type default as BilateralBlurNode } from "three/addons/tsl/display/BilateralBlurNode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { createSmoothing, type Smoothing } from "./antialias.ts";
import type { Controls } from "./controls.ts";
import { SwitchableDof } from "./dof.ts";
import { ContactNode, type ContactSource } from "./contact.ts";
import { FloorMirrorNode, type FloorEffects, type FloorSource } from "./floorMirror.ts";
import { FloorMotionNode } from "./floorMotion.ts";
import { createMirror } from "./mirror.ts";
import { MotionBlurNode, movingBlur, NO_BLUR, type MovingBlur } from "./motionBlur.ts";
import type { Quality } from "./quality.ts";
import { ShaftsNode, type ShaftSource } from "./shafts.ts";

export type ChainOptions = {
  scenePass: PassNode;
  camera: Camera;
  controls: Controls;
  quality: Quality;
  /** Licht für die Lichtbahnen, in jedem Bild neu gefragt. Ohne kosten sie nichts. */
  shafts: () => ShaftSource | undefined;
  /** Hauptlicht für die Kontaktschatten, in jedem Bild neu gefragt. Ohne kosten sie nichts. */
  contact: () => ContactSource | undefined;
  /** Boden, der spiegelt, in jedem Bild neu gefragt. Ohne kostet er nichts. */
  floor: () => FloorSource | undefined;
  /** Flammen und Funken für sein Spiegelbild */
  floorEffects: () => FloorEffects | undefined;
  noTemporal: boolean;
  debug?: "velocity" | "still" | undefined;
};

export type Chain = {
  /** Fertiges Bild ohne das, was darüberliegt */
  output: Node<"vec4">;
  /** Übernimmt alles, was nur ein Wert ist: Innenauflösung, Zahl der Proben. Die Teile selbst stehen fest, siehe `chainKey`. */
  tune(quality: Quality): void;
  /** `warm`: Dieses Bild soll jedes Programm übersetzen, auch was gerade nichts zu tun hat. */
  beforeRender(warm: boolean): void;
  /** Siehe `Smoothing` in antialias.ts */
  cut(): void;
  ready(): boolean;
  dispose(): void;
};

/** Gleicher Schlüssel: Die Kette kann stehen bleiben, `tune` genügt. */
export const chainKey = ({ ao: occlusion, godrays: rays, bloom: glow, dof: focus, ssr: mirror, floor, contact, motion, antialias }: Quality): string =>
  [occlusion, rays, glow, focus, mirror, floor, contact, motion].map((on) => (on ? 1 : 0)).join("") + antialias;

/** Braucht die Kette die Normalen des Hauptpasses? */
export const needsNormals = (q: Quality): boolean => q.ao !== null || q.ssr || q.floor !== null || q.contact;

/** Der Weichzeichner baut sein Material nur einmal, aus demselben Grund wie `ShaftsNode.setup`. */
export function buildOnce(node: BilateralBlurNode): BilateralBlurNode {
  const inner = node as unknown as { setup(builder: NodeBuilder): TextureNode }, make = inner.setup.bind(node);
  let image: TextureNode | undefined;
  inner.setup = (builder) => {
    if (!image) return (image = make(builder));
    // Das gehört jedem Leser einzeln: Daran hängt, dass die Quelle des Weichzeichners vorher läuft.
    (builder as unknown as { getNodeProperties(of: Node): { textureNode?: TextureNode } }).getNodeProperties(node).textureNode = node.textureNode as TextureNode;
    return image;
  };
  return node;
}

/** Kantenglättung und dahinter die Bewegungsunschärfe, wenn die Stufe sie hat. Ohne Bewegungsvektoren gibt es beides nicht. */
function smoothed(image: TextureNode, velocity: TextureNode, { scenePass, camera, controls, quality }: ChainOptions, own: <T extends object>(node: T) => T): { smoothing: Smoothing; blur: MovingBlur } {
  const smoothing = own(createSmoothing(quality.antialias, { image, scenePass, velocity, camera }));
  return { smoothing, blur: quality.motion ? movingBlur(own(new MotionBlurNode(scenePass, camera as PerspectiveCamera, controls.shutter))) : NO_BLUR };
}

export function buildChain(options: ChainOptions): Chain {
  const { scenePass, camera, controls, quality, shafts, contact, noTemporal, debug } = options;
  const disposables: { dispose(): void }[] = [], tuners: ((q: Quality) => void)[] = [];
  const own = <T extends object>(node: T): T => { disposables.push(node as T & { dispose(): void }); return node; };
  const depth = scenePass.getTextureNode("depth"), color = scenePass.getTextureNode("output");
  /** Zwischenbild in Innenauflösung */
  const compose = (node: Node<"vec4">) => {
    const target = own(rtt(node, null, null, { resolutionScale: quality.renderScale, depthBuffer: false }));
    tuners.push((q) => { target.setResolutionScale(q.renderScale); });
    return target as unknown as TextureNode;
  };

  let beauty: Node<"vec4"> = color;
  let composed = false;
  if (quality.ao) {
    const normal = sample((at) => unpackRGBToNormal(scenePass.getTextureNode("normal").sample(at)));
    const aoPass = own(ao(depth, normal, camera));
    tuners.push((q) => { if (q.ao) { aoPass.resolutionScale = q.ao.scale * q.renderScale; aoPass.samples.value = q.ao.samples; } });
    aoPass.radius.value = 0.35;
    aoPass.useTemporalFiltering = !noTemporal;
    const occlusion = aoPass.getTextureNode().r;
    beauty = vec4(beauty.rgb.mul(mix(float(1), occlusion, controls.aoStrength)), beauty.a);
    composed = true;
  }
  let march = (_warm: boolean) => {}, touch = (_warm: boolean) => {};
  if (quality.contact) {
    const packed = scenePass.getTextureNode("normal"), touching = own(new ContactNode({ depth, color, normal: unpackRGBToNormal(packed.sample(uv()).rgb) as unknown as Node<"vec3">, camera: camera as PerspectiveCamera, source: contact, moving: !noTemporal }));
    tuners.push((q) => { touching.resolutionScale = q.renderScale; });
    // Ohne Lampe steht in der Textur noch das letzte Bild.
    const level = uniform(0);
    touch = (warm) => { touching.warm = warm; level.value = touching.active ? 1 : 0; };
    beauty = vec4(beauty.rgb.mul(mix(float(1), touching.getTextureNode().r, controls.contactStrength.mul(level))), beauty.a);
    composed = true;
  }
  // Vor dem Dunst: Er steht vor den Flächen, nicht in ihnen.
  let velocity = scenePass.getTextureNode("velocity"), mirrorFloor = (_warm: boolean) => {};
  if (quality.ssr || quality.floor) {
    const floor = quality.floor ? own(new FloorMirrorNode(scenePass, options.floor, options.floorEffects)) : undefined;
    const mirror = createMirror({ color, depth, packed: scenePass.getTextureNode("normal"), camera, rays: quality.ssr, floor }), { node } = mirror;
    if (node) { own(node); tuners.push((q) => { node.resolutionScale = q.renderScale * 0.5; }); }
    if (floor) {
      const moves = own(new FloorMotionNode(scenePass, floor, mirror.floorShare()));
      tuners.push((q) => { if (q.floor) floor.scale = q.floor.scale; });
      mirrorFloor = (warm) => { floor.warm = moves.warm = warm; };
      if (!noTemporal) velocity = moves.getTextureNode();
    }
    beauty = vec4(mirror.over(beauty.rgb), beauty.a);
    composed = true;
  }
  if (quality.godrays) {
    const rays = own(new ShaftsNode(depth, camera as PerspectiveCamera, shafts));
    // Jedes Bild andere Schrittzahl: Die Abtastpunkte wandern, die Kantenglättung mittelt sie. Bei fester Zahl steht ein Muster im Dunst.
    let turn = 0, steps = quality.godrays.steps;
    tuners.push((q) => { if (q.godrays) { rays.resolutionScale = q.godrays.scale * q.renderScale; ({ steps } = q.godrays); rays.steps.value = steps; } });
    const level = uniform(0);
    march = (warm) => { rays.warm = warm; level.value = shafts() ? 1 : 0; rays.steps.value = steps - 4 + ((turn = (turn + 5) % 9)); };
    // Ohne Weichzeichnen steht das Rauschen der Schritte als Kreuzschraffur auf dunklen Flächen.
    const smooth = own(buildOnce(bilateralBlur(rays.getTextureNode(), undefined, 4, 0.12))), soften = smooth.updateBefore.bind(smooth);
    smooth.updateBefore = (frame: NodeFrame) => (rays.active ? soften(frame) : undefined);
    // Vor dunklen Flächen nur ein Siebtel: Figuren und Möbel bleiben Scherenschnitt, der Dunst steht vor Wand und Boden.
    const dark = beauty.rgb.dot(vec3(0.3, 0.5, 0.2)).smoothstep(0.018, 0.11).mul(0.85).add(0.15);
    const amount = smooth.getTextureNode().r.mul(controls.godrayStrength).mul(level).mul(dark);
    beauty = vec4(beauty.rgb.add((controls.godrayColor as unknown as Node<"vec3">).mul(amount)), beauty.a);
    composed = true;
  }

  let image = composed ? compose(beauty) : (color as TextureNode);
  if (composed) image.name = "compose"; // landet als Bezeichner im Shader, deshalb nur ASCII
  if (quality.dof) image = own(new SwitchableDof(image, scenePass.getViewZNode(), controls.focusDistance, controls.blur)).getTextureNode();
  let result: Node<"vec4"> = image;
  let smoothing: Smoothing | undefined, seen: Node<"vec4"> = image, blur = NO_BLUR;
  if (!noTemporal) {
    ({ smoothing, blur } = smoothed(image, velocity, options, own));
    result = smoothing.image;
    // Im letzten Durchgang gerechnet, ohne eigenen in Ausgabegröße. Das Leuchten nimmt das scharfe Bild, es ist ohnehin weich.
    seen = blur.over(result, smoothing.at);
  }
  if (quality.bloom) {
    // Schwelle knapp unter 1, die helle Wand bleibt bei 0,7: Nur Leuchtakzente und Glanzlichter leuchten, nicht die helle Wand.
    const glow = own(bloom(result, controls.bloomStrength, 0.55, 0.95));
    tuners.push((q) => { if (q.bloom) glow.setResolutionScale(q.bloom.scale); });
    result = seen.add(glow as unknown as Node<"vec4">);
  } else result = seen;
  const edge = screenUV.sub(0.5).length().smoothstep(0.35, 0.85).mul(controls.vignette).oneMinus();
  const output = debug === "velocity" ? vec4(scenePass.getTextureNode("velocity").rg.abs().mul(60), 0, 1) : vec4(result.rgb.mul(edge).mul(controls.exposure), 1);
  const tune = (q: Quality) => { for (const set of tuners) set(q); };
  tune(quality);
  return { output, tune, beforeRender: (warm) => { march(warm); touch(warm); mirrorFloor(warm); blur.warm(warm); }, cut: () => smoothing?.cut(), ready: () => smoothing?.ready() ?? true, dispose() { for (const node of disposables) node.dispose?.(); } };
}
