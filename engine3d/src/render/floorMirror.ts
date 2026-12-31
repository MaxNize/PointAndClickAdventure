// Spiegelbild des Raums im polierten Boden: die Szene ein zweites Mal gezeichnet, von unter dem Boden aus (floorEye.ts) und mit den
// Programmen des Hauptpasses. Was davon wie stark zu sehen ist, entscheidet mirror.ts je Bildpunkt. Hinter dem Hauptpass gezeichnet:
// Dann stehen Weltmatrizen, Knochen und Schattenkarten dieses Bildes schon.
import { DataTexture, Frustum, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Node, NodeUpdateType, PerspectiveCamera, RedFormat, RendererUtils, RenderTarget, Vector2, Vector4, type NodeFrame, type Object3D, type PassNode, type Scene, type TextureNode, type WebGPURenderer } from "three/webgpu";
import { passTexture, texture, uniform } from "three/tsl";
import { partOf, type FloorArea } from "./floorArea.ts";
import { FloorCalm } from "./floorCalm.ts";
import { aimFloorEye } from "./floorEye.ts";
import { setFloorMap, type FloorMap } from "./floorMap.ts";
import { SmallParts } from "./floorSmall.ts";
import { shapeOf, targetLike } from "./likeMain.ts";
import { borrowShadows } from "./shadowCache.ts";
import { keepMotion } from "./velocity.ts";

export type FloorSource = {
  /** Höhe des Bodens in der Welt, m */
  height: number;
  /** Fläche des Bodens in der Welt. Liegt sie außerhalb des Bildes, zeichnet nichts. */
  area: FloorArea;
  /** Wo dieser Boden nass ist, in jedem Bild neu gefragt. Ohne Karte überall */
  map?(): FloorMap | undefined;
  /** Was nicht ins Spiegelbild gehört, in jedem Bild neu gefragt. Eine neue Liste heißt: Es wurde neu gesucht. */
  skip(): readonly Object3D[];
  /** Figuren, die im Spiegelbild eine eigene Haltung haben: setzt sie ein und gibt zurück, was sie wieder wegnimmt */
  pose?(): () => void;
};
/** Leuchtende Teilchen, die einen eigenen Durchgang haben (features/effects/overlay.ts). `depth`: der Knoten, an dem sie sich verdecken */
export type FloorEffects = { scene: Scene; busy: boolean; depth: TextureNode };

type Asks = { ask: () => FloorSource | undefined; effects: () => FloorEffects | undefined; /** Siehe `ChainOptions` in chain.ts */ later: (free: () => void) => void };

/** Heller wird kein Punkt des Spiegelbilds, sonst stehen Glanzlichter als Krümel im Mosaik. */
export const CAP = 3;
/** So hoch muss die Kamera über dem Boden stehen, m. Darunter gibt es kein Spiegelbild. */
const LEAST = 0.02;
const sees = new Frustum(), view = new Matrix4(), part = new Vector4();
type State = RendererUtils.RendererState;
/** Die Typen kennen nur die Fassungen ohne Zustand. */
const { resetRendererAndSceneState: reset, restoreRendererAndSceneState: restore } = RendererUtils as unknown as { resetRendererAndSceneState(r: object, s: Scene, state?: State): State; restoreRendererAndSceneState(r: object, s: Scene, state: State): void };
let saved: State;

/** Steht da, bis der erste Boden seine Fläche nennt. Filtert wie sie (floorArea.ts), denn three schreibt die Art zu filtern fest ins Programm. */
const noShape = () => Object.assign(new DataTexture(new Uint8Array(1), 1, 1, RedFormat), { minFilter: LinearFilter, magFilter: LinearFilter });
const smoothMips = { generateMipmaps: true, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter };

export class FloorMirrorNode extends Node<"vec4"> {
  static get type() { return "FloorMirrorNode"; }
  /** 1, wenn das Spiegelbild zu diesem Bild gehört */
  readonly on = uniform(0);
  readonly glowing = uniform(0); readonly height = uniform(0);
  /** Schärfe des Spiegelbilds im Verhältnis zur Güte Hoch. Damit ist der Boden in jeder Güte gleich weit verwischt (floorSeen.ts). */
  readonly fine = uniform(1);
  /** Fläche des Bodens, siehe `FloorArea` */
  readonly shape = texture(noShape()) as TextureNode;
  readonly place = uniform(new Vector4(0, 0, 1, 1));
  readonly shift = uniform(new Vector2());
  readonly toWorld = uniform(new Matrix4());
  /** Kehrwert der Projektion des gespiegelten Auges */
  readonly lens = uniform(new Matrix4());
  /** Bildpunkte im Verhältnis zum Hauptpass. `least`: Teile mit weniger fehlen im Spiegelbild, 0: keine */
  scale = 0.5; least = 0; warm = false;
  readonly picture: TextureNode;
  readonly far: TextureNode;
  readonly motion: TextureNode;
  readonly glow: TextureNode;
  /** Mittelt das Spiegelbild, solange die Kamera steht. Dann zeigt `picture` sein Bild. */
  readonly calm: FloorCalm;
  private readonly small = new SmallParts();
  private readonly eye = new PerspectiveCamera();
  private readonly glowTarget = new RenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private side: RenderTarget | undefined;
  private readonly source: PassNode; private readonly asks: Asks;

  constructor(source: PassNode, asks: Asks) {
    super("vec4");
    this.source = source; this.asks = asks;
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
    this.calm = new FloorCalm(this.side, CAP, smoothMips);
  }

  private motionOf(side: RenderTarget) { return side.textures.find((t) => t.name === "velocity") ?? side.texture; }

  /** Ziel in der Größe dieses Bildes. Der Hauptpass kann seine Texturen gewechselt haben. */
  private ready(): RenderTarget {
    const { renderTarget: main } = this.source, size = (n: number) => Math.max(4, Math.round(n * this.scale)), width = size(main.width), height = size(main.height);
    if (!this.side || shapeOf(this.side) !== shapeOf(main)) {
      this.free(this.side);
      this.side = targetLike(main, width, height);
      Object.assign(this.side.texture, smoothMips);
      this.far.value = this.side.depthTexture!; this.motion.value = this.motionOf(this.side);
    }
    // Jedes für sich: Ein eben erst neu angelegtes Ziel hat schon die richtige Größe, das andere noch nicht.
    for (const t of [this.side, this.glowTarget]) if (t.width !== width || t.height !== height) t.setSize(width, height);
    return this.side;
  }

  private wanted(camera: PerspectiveCamera): FloorSource | undefined {
    const source = this.asks.ask();
    if (!source || camera.matrixWorld.elements[13]! < source.height + LEAST) return undefined;
    sees.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    return this.warm || sees.intersectsBox(source.area.box) ? source : undefined;
  }

  /** Zeichnet nur, was der Boden davon zeigt, sonst liest es niemand. `false`: Er ist nicht im Bild. */
  private narrow(target: RenderTarget, { corners }: FloorArea): boolean {
    const { width, height } = target;
    if (this.warm) part.set(0, 0, width, height); else partOf(corners, this.eye, width, height, part);
    for (const t of [target, this.glowTarget]) { t.scissor.copy(part); t.scissorTest = true; }
    return part.z > 0 && part.w > 0;
  }

  /** Erst, wenn nichts mehr übersetzt: three liest die Formate gleicher Ziele am zuletzt benutzten ab (holdTargets.ts). */
  private free(...targets: (RenderTarget | undefined)[]): void { this.asks.later(() => { for (const t of targets) t?.dispose(); }); }

  override updateBefore(frame: NodeFrame): undefined {
    const { renderer } = frame, { scene, camera } = this.source as unknown as { scene: Scene; camera: PerspectiveCamera };
    if (!renderer) return;
    // Der Versatz der Kantenglättung und alles, was sich bewegt, gelten erst nach dem Hauptpass.
    (frame as unknown as { updateBeforeNode(n: Node): void }).updateBeforeNode(this.source);
    const source = this.wanted(camera), { eye } = this;
    this.on.value = 0;
    setFloorMap(undefined); // Bliebe die Karte des vorigen Raums hängen, lüde three sie nach ihrer Freigabe neu hoch.
    if (!source) {
      if (this.warm) this.settle(renderer as WebGPURenderer, camera, this.ready()); // sonst käme das Programm erst auf der Fahrt zum ersten Spiegelboden dazu
      this.calm.forget(); this.small.forget();
      return;
    }
    const target = this.ready();
    aimFloorEye(eye, camera, source.height, this.scale, this.shift.value);
    if (!this.narrow(target, source.area)) { this.calm.forget(); return; }
    this.on.value = 1;
    this.height.value = source.height;
    this.shape.value = source.area.image;
    setFloorMap(source.map?.());
    this.place.value.copy(source.area.place);
    this.toWorld.value.copy(camera.matrixWorld);
    this.lens.value.copy(eye.projectionMatrixInverse);
    saved = reset(renderer, scene, saved);
    const auto = scene.matrixWorldAutoUpdate, inner = renderer as unknown as { _callDepth: number }, depth = inner._callDepth;
    let hidden: Object3D[] = [], unpose: (() => void) | undefined;
    try {
      hidden = this.small.add(source.skip(), { scene, eye, height: target.height, least: this.least, all: this.warm }).filter((o) => o.visible);
      for (const o of hidden) o.visible = false;
      unpose = source.pose?.();
      scene.matrixWorldAutoUpdate = false;
      inner._callDepth = 0; // wie der Hauptpass, three trennt danach seine Schlüssel
      // Durchsichtiges bräuchte eine eigene Kopie des Bildes dahinter, Staub und heiße Luft sieht man im Boden nicht.
      renderer.transparent = false;
      renderer.setClearColor(0x000000, 0);
      renderer.autoClear = true;
      renderer.setMRT(this.source.getMRT());
      renderer.setRenderTarget(target);
      keepMotion(() => borrowShadows(() => renderer.render(scene, eye)));
      this.drawEffects(renderer as WebGPURenderer, target);
    } finally {
      unpose?.();
      inner._callDepth = depth;
      scene.matrixWorldAutoUpdate = auto;
      for (const o of hidden) o.visible = true;
      restore(renderer, scene, saved);
    }
    this.settle(renderer as WebGPURenderer, camera, target);
  }

  /** Der Boden zeigt danach das gemittelte Spiegelbild, solange die Kamera steht, sonst das eben gezeichnete. */
  private settle(renderer: WebGPURenderer, camera: PerspectiveCamera, target: RenderTarget): void {
    this.picture.value = this.calm.update(renderer, camera, this.eye.projectionMatrix, this.shift.value, target, this.motionOf(target), this.warm);
  }

  /** Flammen und Funken mit ihren eigenen Programmen, verdeckt durch die Tiefe des Spiegelbilds */
  private drawEffects(renderer: WebGPURenderer, { depthTexture }: RenderTarget): void {
    const effects = this.asks.effects(), on = !!effects && (effects.busy || this.warm);
    this.glowing.value = on ? 1 : 0;
    if (!on) return;
    const { value } = effects.depth;
    effects.depth.value = depthTexture!;
    renderer.transparent = true; // Teilchen sind durchsichtig
    renderer.setMRT(null);
    renderer.setRenderTarget(this.glowTarget);
    try { renderer.render(effects.scene, this.eye); } finally { effects.depth.value = value; }
  }

  override setup(): TextureNode { return this.picture; }

  override dispose(): void {
    super.dispose();
    this.free(this.side, this.glowTarget);
    this.asks.later(() => { this.calm.dispose(); });
  }
}
