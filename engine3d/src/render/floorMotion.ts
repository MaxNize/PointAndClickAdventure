// Bewegung für den Kantenfilter. Er holt den Verlauf dort, wo die Fläche herkam. Im Spiegelbild wäre das falsch: Was sich spiegelt,
// liegt so tief unter dem Boden, wie es darüber steht, und wandert bei einer Fahrt anders als die Fliesen. Wo das Spiegelbild
// überwiegt, gilt deshalb seine eigene Bewegung, sonst wird es in jeder Fahrt weich und zieht Schlieren.
// In z steht, wo sich im Spiegelbild eben ein Umriss bewegt hat. Dort hat der Kantenfilter keinen Verlauf, floorSeen.ts dämpft Blitzer.
import { HalfFloatType, Matrix4, Node, NodeMaterial, NodeUpdateType, QuadMesh, RendererUtils, RenderTarget, type NodeBuilder, type NodeFrame, type PassNode, type TextureNode } from "three/webgpu";
import { context, float, Fn, int, ivec2, luminance, max, passTexture, screenCoordinate, select, smoothstep, texture, uniform, vec2, vec4 } from "three/tsl";
import { mirroredUv } from "./floorSeen.ts";
import type { FloorMirrorNode } from "./floorMirror.ts";
import { isUnseen } from "./unseen.ts";

type F = Node<"float">;
/** So hell muss das Spiegelbild neben den Fliesen sein, damit seine Bewegung gilt. Darunter zeichnen die Fugen, und die sollen scharf bleiben. */
const RULES = 0.5;
/** Verkleinerungsstufe für diesen Vergleich: Er soll nicht mit jeder Kleinigkeit im Spiegelbild umschlagen. */
const COARSE = 3;
/** So weit neben der Stelle (Bildpunkte des Spiegelbilds) zählt andere Bewegung */
const NEAR = 4;
/** Ab so vielen Bildpunkten Unterschied je Bild ist es ein bewegter Umriss, ganz sicher ab dem zweiten Wert. So wenig genügt, damit der Kantenfilter den Verlauf verwirft. */
const STIRS = [0.004, 0.02] as const;
/** Anteil am Tempo, den der Unterschied haben muss. Innerhalb eines nickenden Kopfs ist er klein, sonst verlören die Augen ihr Licht. */
const APART = [0.35, 0.65] as const;
/** So viele Bilder klingt das nach. Fiele es schneller weg, hielte der Kantenfilter den Strich für einen Lichtwechsel und zeigte ihn. */
const HOLD = 60;
/** Weicht keine Zahl der Kameramatrix mehr als das ab, ruht sie. */
const RESTS = 1e-5;
const quad = new QuadMesh(undefined as never);
let saved: RendererUtils.RendererState;

export class FloorMotionNode extends Node<"vec4"> {
  static get type() { return "FloorMotionNode"; }
  warm = false;
  private target = new RenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private before = new RenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false });
  private readonly material = new NodeMaterial();
  private readonly image: TextureNode;
  private readonly plain: TextureNode;
  private readonly last: TextureNode;
  /** 0, solange `before` nichts über das vorige Bild weiß */
  private readonly known = uniform(0);
  /** 1, solange die Kamera ruht. In einer Fahrt bewegt sich jede Kante gegen ihre Umgebung, und schmale Lichter verlören überall ihren Glanz. */
  private readonly rests = uniform(0);
  private readonly eye = new Matrix4();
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
    this.material.name = this.target.texture.name = this.before.texture.name = "Bodenbewegung";
    this.last = texture(this.before.texture) as TextureNode;
    this.image = passTexture(this as unknown as PassNode, this.target.texture) as unknown as TextureNode;
  }

  getTextureNode(): TextureNode { return this.image; }
  /** 1, wo sich im Spiegelbild gerade etwas gegen seine Umgebung bewegt, also am Umriss einer Figur. Danach fällt es auf 0. */
  get stirred(): F { return this.image.z as F; }

  /** Voriges Bild vergessen, nach einem Schnitt */
  forget(): void { this.known.value = 0; }

  override updateBefore(frame: NodeFrame): undefined {
    const { renderer } = frame, run = (n: Node) => { (frame as unknown as { updateBeforeNode(n: Node): void }).updateBeforeNode(n); };
    if (!renderer) return;
    run(this.source); run(this.ground);
    if (isUnseen()) return;
    // Ohne Spiegelbild gilt die Bewegung des Hauptpasses, ohne Umweg.
    const active = this.ground.on.value > 0 || this.warm;
    if (active) [this.target, this.before] = [this.before, this.target];
    this.image.value = active ? this.target.texture : this.source.getTexture("velocity");
    if (!active) { this.known.value = 0; return; }
    this.last.value = this.before.texture;
    const { matrixWorld } = this.source.camera;
    this.rests.value = matrixWorld.elements.every((e, i) => Math.abs(e - this.eye.elements[i]!) < RESTS) ? 1 : 0;
    this.eye.copy(matrixWorld);
    const { width, height } = this.source.renderTarget;
    if (this.target.width !== width || this.target.height !== height) {
      this.target.setSize(width, height); this.before.setSize(width, height);
      this.known.value = 0;
    }
    saved = RendererUtils.resetRendererState(renderer, saved);
    quad.material = this.material; quad.name = "Bodenbewegung";
    renderer.setRenderTarget(this.target);
    quad.render(renderer);
    RendererUtils.restoreRendererState(renderer, saved);
    this.known.value = 1;
  }

  private stir(at: Node<"vec2">, own: Node<"vec2">): F {
    const size = vec2(this.ground.picture.size(int(0) as never) as never);
    const inPixels = (v: Node<"vec2">) => v.mul(size).length().mul(0.5) as F, apart = float(0).toVar(), speed = inPixels(own).toVar();
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const beside = this.ground.motion.sample(at.add(vec2(x, y).mul(NEAR).div(size))).xy.toVar() as Node<"vec2">;
      apart.assign(max(apart, inPixels(beside.sub(own) as Node<"vec2">))); speed.assign(max(speed, inPixels(beside)));
    }
    const now = smoothstep(STIRS[0], STIRS[1], apart).mul(smoothstep(APART[0], APART[1], apart.div(speed.max(1e-4)))).mul(this.rests);
    return max(now, this.last.load(ivec2(screenCoordinate.xy)).z.mul(this.known).sub(1 / HOLD)) as F;
  }

  /** Nur einmal bauen, Grund wie bei `ShaftsNode.setup` */
  override setup(builder: NodeBuilder): TextureNode {
    if (this.built) return this.image;
    this.built = true;
    const at = mirroredUv(this.ground), raw = this.ground.motion.sample(at).xy, own = raw.mul(vec2(-1, 1));
    const shown = luminance(this.ground.picture.sample(at).level(float(COARSE)).rgb).mul(this.share), tiles = luminance(this.source.getTextureNode("output").rgb).mul(this.share.oneMinus());
    this.material.contextNode = context((builder as unknown as { getSharedContext(): object }).getSharedContext()) as never;
    this.material.fragmentNode = Fn(() => vec4(select(shown.greaterThan(tiles.mul(RULES)), own, this.plain.xy), this.stir(at, raw), 1))() as unknown as Node<"vec4">;
    return this.image;
  }

  override dispose(): void { super.dispose(); this.target.dispose(); this.before.dispose(); this.material.dispose(); }
}
