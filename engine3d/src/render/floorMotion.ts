// Bewegung für den Kantenfilter. Er holt den Verlauf dort, wo die Fläche herkam. Im Spiegelbild wäre das falsch: Was sich spiegelt,
// liegt so tief unter dem Boden, wie es darüber steht, und wandert bei einer Fahrt anders als die Fliesen. Wo das Spiegelbild
// überwiegt, gilt deshalb seine eigene Bewegung, sonst wird es in jeder Fahrt weich und zieht Schlieren.
import { HalfFloatType, Node, NodeMaterial, NodeUpdateType, QuadMesh, RendererUtils, RenderTarget, type NodeBuilder, type NodeFrame, type PassNode, type TextureNode } from "three/webgpu";
import { context, float, luminance, passTexture, select, vec2, vec4 } from "three/tsl";
import { mirroredUv } from "./floorSeen.ts";
import type { FloorMirrorNode } from "./floorMirror.ts";

type F = Node<"float">;
/** So hell muss das Spiegelbild neben den Fliesen sein, damit seine Bewegung gilt. Darunter zeichnen die Fugen, und die sollen scharf bleiben. */
const RULES = 0.5;
/** Verkleinerungsstufe für diesen Vergleich: Er soll nicht mit jeder Kleinigkeit im Spiegelbild umschlagen. */
const COARSE = 3;
const quad = new QuadMesh(undefined as never);
let saved: RendererUtils.RendererState;

export class FloorMotionNode extends Node<"vec4"> {
  static get type() { return "FloorMotionNode"; }
  warm = false;
  private readonly target = new RenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private readonly material = new NodeMaterial();
  private readonly image: TextureNode;
  private readonly plain: TextureNode;
  private readonly source: PassNode;
  private readonly ground: FloorMirrorNode;
  private readonly share: F;
  private built = false;

  /** `share`: Anteil des Spiegelbilds am Bildpunkt */
  constructor(source: PassNode, floor: FloorMirrorNode, share: F) {
    super("vec4");
    this.source = source; this.ground = floor; this.share = share;
    this.plain = source.getTextureNode("velocity");
    (this as { updateBeforeType: string }).updateBeforeType = NodeUpdateType.FRAME;
    this.material.name = this.target.texture.name = "Bodenbewegung";
    this.image = passTexture(this as unknown as PassNode, this.target.texture) as unknown as TextureNode;
  }

  getTextureNode(): TextureNode { return this.image; }

  override updateBefore(frame: NodeFrame): undefined {
    const { renderer } = frame, run = (n: Node) => { (frame as unknown as { updateBeforeNode(n: Node): void }).updateBeforeNode(n); };
    if (!renderer) return;
    run(this.source); run(this.ground);
    // Ohne Spiegelbild gilt die Bewegung des Hauptpasses, ohne Umweg.
    const active = this.ground.on.value > 0 || this.warm;
    this.image.value = active ? this.target.texture : this.source.getTexture("velocity");
    if (!active) return;
    const { width, height } = this.source.renderTarget;
    if (this.target.width !== width || this.target.height !== height) this.target.setSize(width, height);
    saved = RendererUtils.resetRendererState(renderer, saved);
    quad.material = this.material; quad.name = "Bodenbewegung";
    renderer.setRenderTarget(this.target);
    quad.render(renderer);
    RendererUtils.restoreRendererState(renderer, saved);
  }

  /** Nur einmal bauen, Grund wie bei `ShaftsNode.setup` */
  override setup(builder: NodeBuilder): TextureNode {
    if (this.built) return this.image;
    this.built = true;
    const at = mirroredUv(this.ground), own = this.ground.motion.sample(at).xy.mul(vec2(-1, 1));
    const shown = luminance(this.ground.picture.sample(at).level(float(COARSE)).rgb).mul(this.share), tiles = luminance(this.source.getTextureNode("output").rgb).mul(this.share.oneMinus());
    this.material.contextNode = context((builder as unknown as { getSharedContext(): object }).getSharedContext()) as never;
    this.material.fragmentNode = vec4(select(shown.greaterThan(tiles.mul(RULES)), own, this.plain.xy), 0, 1) as unknown as Node<"vec4">;
    return this.image;
  }

  override dispose(): void { super.dispose(); this.target.dispose(); this.material.dispose(); }
}
