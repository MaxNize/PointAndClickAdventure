// Spiegelbild des Raums im polierten Boden: die Szene ein zweites Mal gezeichnet, von unter dem Boden aus (floorEye.ts) und mit den
// Programmen des Hauptpasses. Was davon wie stark zu sehen ist, entscheidet mirror.ts je Bildpunkt. Hinter dem Hauptpass gezeichnet:
// Dann stehen Weltmatrizen, Knochen und Schattenkarten dieses Bildes schon.
import { Frustum, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Node, NodeUpdateType, PerspectiveCamera, RendererUtils, RenderTarget, Vector2, type Box3, type NodeFrame, type Object3D, type PassNode, type Scene, type TextureNode, type WebGPURenderer } from "three/webgpu";
import { passTexture, texture, uniform } from "three/tsl";
import { aimFloorEye } from "./floorEye.ts";
import { shapeOf, targetLike } from "./likeMain.ts";
import { borrowShadows } from "./shadowCache.ts";
import { keepMotion } from "./velocity.ts";

export type FloorSource = {
  /** Höhe des Bodens in der Welt, m */
  height: number;
  /** Fläche des Bodens in der Welt. Liegt sie außerhalb des Bildes, zeichnet nichts. */
  area: Box3;
  /** Das Spiegelbild zeigt den ganzen Raum. Sonst nur einen Teil, dahinter bleibt die ruhende Aufnahme stehen. */
  whole: boolean;
  /** Was nicht ins Spiegelbild gehört, in jedem Bild neu gefragt */
  skip(): readonly Object3D[];
};
/** Leuchtende Teilchen, die einen eigenen Durchgang haben (features/effects/overlay.ts). `depth`: der Knoten, an dem sie sich verdecken */
export type FloorEffects = { scene: Scene; busy: boolean; depth: TextureNode };

/** So hoch muss die Kamera über dem Boden stehen, m. Darunter gibt es kein Spiegelbild. */
const LEAST = 0.02;
const sees = new Frustum(), view = new Matrix4();
type State = RendererUtils.RendererState;
/** Die Typen kennen nur die Fassungen ohne Zustand. */
const { resetRendererAndSceneState: reset, restoreRendererAndSceneState: restore } = RendererUtils as unknown as { resetRendererAndSceneState(r: object, s: Scene, state?: State): State; restoreRendererAndSceneState(r: object, s: Scene, state: State): void };
let saved: State;
type Inner = { _callDepth: number };

const smoothMips = { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter };

export class FloorMirrorNode extends Node<"vec4"> {
  static get type() { return "FloorMirrorNode"; }
  /** 1, wenn das Spiegelbild zu diesem Bild gehört */
  readonly on = uniform(0);
  readonly whole = uniform(0);
  readonly glowing = uniform(0);
  readonly height = uniform(0);
  readonly shift = uniform(new Vector2());
  readonly toWorld = uniform(new Matrix4());
  /** Kehrwert der Projektion des gespiegelten Auges */
  readonly lens = uniform(new Matrix4());
  /** Bildpunkte im Verhältnis zum Hauptpass */
  scale = 0.5;
  warm = false;
  readonly picture: TextureNode;
  readonly far: TextureNode;
  readonly motion: TextureNode;
  readonly glow: TextureNode;
  private readonly eye = new PerspectiveCamera();
  private readonly glowTarget = new RenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private side: RenderTarget | undefined;
  private readonly source: PassNode;
  private readonly ask: () => FloorSource | undefined;
  private readonly effects: () => FloorEffects | undefined;

  constructor(source: PassNode, ask: () => FloorSource | undefined, effects: () => FloorEffects | undefined) {
    super("vec4");
    this.source = source; this.ask = ask; this.effects = effects;
    (this as { updateBeforeType: string }).updateBeforeType = NodeUpdateType.FRAME;
    this.eye.matrixAutoUpdate = this.eye.matrixWorldAutoUpdate = false;
    this.glowTarget.texture.name = "effekte"; // wie in overlay.ts, dann gelten deren Programme
    Object.assign(this.glowTarget.texture, smoothMips);
    this.side = targetLike(source.renderTarget, 4, 4);
    Object.assign(this.side.texture, smoothMips);
    const read = (t: RenderTarget["texture"]) => passTexture(this as unknown as PassNode, t) as unknown as TextureNode;
    this.picture = read(this.side.texture);
    this.far = read(this.side.depthTexture!);
    this.motion = read(this.motionOf(this.side));
    this.glow = texture(this.glowTarget.texture) as TextureNode;
  }

  private motionOf(side: RenderTarget) { return side.textures.find((t) => t.name === "velocity") ?? side.texture; }

  /** Ziel in der Größe dieses Bildes. Der Hauptpass kann seine Texturen gewechselt haben. */
  private ready(): RenderTarget {
    const { renderTarget: main } = this.source, size = (n: number) => Math.max(4, Math.round(n * this.scale)), width = size(main.width), height = size(main.height);
    if (!this.side || shapeOf(this.side) !== shapeOf(main)) {
      this.side?.dispose();
      this.side = targetLike(main, width, height);
      Object.assign(this.side.texture, smoothMips);
      this.picture.value = this.side.texture; this.far.value = this.side.depthTexture!; this.motion.value = this.motionOf(this.side);
    }
    if (this.side.width !== width || this.side.height !== height) { this.side.setSize(width, height); this.glowTarget.setSize(width, height); }
    return this.side;
  }

  private wanted(camera: PerspectiveCamera): FloorSource | undefined {
    const source = this.ask();
    if (!source || camera.matrixWorld.elements[13]! < source.height + LEAST) return undefined;
    sees.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    return this.warm || sees.intersectsBox(source.area) ? source : undefined;
  }

  override updateBefore(frame: NodeFrame): undefined {
    const { renderer } = frame, { scene, camera } = this.source as unknown as { scene: Scene; camera: PerspectiveCamera };
    if (!renderer) return;
    // Der Versatz der Kantenglättung und alles, was sich bewegt, gelten erst nach dem Hauptpass.
    (frame as unknown as { updateBeforeNode(n: Node): void }).updateBeforeNode(this.source);
    const source = this.wanted(camera);
    this.on.value = source ? 1 : 0;
    if (!source) return;
    const target = this.ready(), { eye } = this;
    aimFloorEye(eye, camera, source.height, this.scale, this.shift.value);
    this.whole.value = source.whole ? 1 : 0;
    this.height.value = source.height;
    this.toWorld.value.copy(camera.matrixWorld);
    this.lens.value.copy(eye.projectionMatrixInverse);
    saved = reset(renderer, scene, saved);
    const hidden = source.skip().filter((o) => o.visible), auto = scene.matrixWorldAutoUpdate, inner = renderer as unknown as Inner, depth = inner._callDepth;
    for (const o of hidden) o.visible = false;
    scene.matrixWorldAutoUpdate = false;
    inner._callDepth = 0; // wie der Hauptpass, three trennt danach seine Schlüssel
    try {
      renderer.setClearColor(0x000000, 0);
      renderer.autoClear = true;
      renderer.setMRT(this.source.getMRT());
      renderer.setRenderTarget(target);
      keepMotion(() => borrowShadows(() => renderer.render(scene, eye)));
      this.drawEffects(renderer as WebGPURenderer, target);
    } finally {
      inner._callDepth = depth;
      scene.matrixWorldAutoUpdate = auto;
      for (const o of hidden) o.visible = true;
      restore(renderer, scene, saved);
    }
  }

  /** Flammen und Funken mit ihren eigenen Programmen, verdeckt durch die Tiefe des Spiegelbilds */
  private drawEffects(renderer: WebGPURenderer, { depthTexture }: RenderTarget): void {
    const effects = this.effects(), on = !!effects && (effects.busy || this.warm);
    this.glowing.value = on ? 1 : 0;
    if (!on) return;
    const { value } = effects.depth;
    effects.depth.value = depthTexture!;
    renderer.setMRT(null);
    renderer.setRenderTarget(this.glowTarget);
    try { renderer.render(effects.scene, this.eye); } finally { effects.depth.value = value; }
  }

  override setup(): TextureNode { return this.picture; }

  override dispose(): void {
    super.dispose();
    this.side?.dispose(); this.glowTarget.dispose();
  }
}
