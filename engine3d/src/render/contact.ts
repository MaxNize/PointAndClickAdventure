// Kontaktschatten: Von jedem Bildpunkt läuft ein kurzer Strahl zum Hauptlicht durch die Tiefe des Bildes. Trifft er etwas,
// steht dort ein schmaler Schatten, den die Schattenkarte mit ihrem Abstand (bias) nicht mehr zeigt: unter Füßen, Stuhlbeinen,
// Rahmen und Nieten. Statt SSSNode aus three, denn der kennt nur eine Richtung für den ganzen Raum und keine Lampe:
// - Kegel haben je Bildpunkt eine andere Richtung. Mit einer einzigen fiele der Schatten an der Seite des Raums falsch.
// - Gerechnet wird nur, wo das Hauptlicht ankommt: in Kegel und Kasten des Raums, auf zugewandten Flächen, außerhalb seines
//   Schlagschattens (geliehene Karte wie in shafts.ts). Im gebackenen Halbdunkel und im Schatten bleibt das Bild, wie es ist.
// - Dunkler wird es höchstens um den Anteil, den das Hauptlicht an der Helligkeit hat.
// Ohne Lampe wird nichts gezeichnet. Lampe, Raum und Karte sind Werte, an der Tür entsteht kein Programm.
import { DepthTexture, LessEqualCompare, Matrix4, Node, NodeMaterial, NodeUpdateType, QuadMesh, RedFormat, RendererUtils, RenderTarget, SpotLight, UnsignedByteType, UnsignedIntType, Vector2, Vector3, type DirectionalLight, type Light, type NodeBuilder, type NodeFrame, type PassNode, type PerspectiveCamera, type TextureNode } from "three/webgpu";
import { Break, context, float, Fn, getScreenPosition, getViewPosition, If, interleavedGradientNoise, Loop, luminance, max, min, mix, passTexture, screenCoordinate, smoothstep, texture, textureSize, uniform, uv, vec2, vec4 } from "three/tsl";

export type ContactSource = {
  /** Lampe mit Schatten: Ort, Ziel, Kegel und Schattenkarte, wie sie in diesem Bild sind */
  lamp: DirectionalLight | SpotLight;
  /** Woher Stärke und Farbe kommen. Bei festen Plätzen leuchtet der Platz, nicht die Lampe. */
  glow: Light;
  /** Kasten des Raums und seine Lage in der Welt. Der Nachbar hinter der offenen Tür hat ein anderes Hauptlicht. */
  toWorld: Matrix4; min: Vector3; max: Vector3;
};

/** Länge des Strahls und wie dick alles gilt, was er trifft (m). Dicker gäbe Ränder um Figuren weit vor der Wand. */
export const REACH = 0.18, THICK = 0.07;
const STEPS = 14;
/** So viel seines Lichts wirft eine Fläche mittlerer Helligkeit zurück, schon durch π geteilt */
const BOUNCE = 0.05;
/** Darunter bleibt alles, wie es ist: Auf fast schwarzen Figuren stünden sonst noch schwärzere Flecken. */
const DARK = 0.03;
/** Versatz von Bild zu Bild (goldener Schnitt). Eine kurze Runde, etwa 8 feste Schritte, bliebe als Riffelung im Schatten stehen. */
const GOLDEN = 0.618034;
const quad = new QuadMesh(undefined as never), size = new Vector2();
let saved: RendererUtils.RendererState;

/** Richtung zum Licht für einen Punkt der Welt */
export function towardLamp(lamp: DirectionalLight | SpotLight, point: Vector3, out = new Vector3()): Vector3 {
  out.setFromMatrixPosition(lamp.matrixWorld);
  return out.sub(lamp instanceof SpotLight ? point : new Vector3().setFromMatrixPosition(lamp.target.matrixWorld)).normalize();
}

export type ContactInput = { depth: TextureNode; /** Normale im Blickraum */ normal: Node<"vec3">; color: TextureNode; camera: PerspectiveCamera; source: () => ContactSource | undefined; /** Versatz von Bild zu Bild, nur mit Kantenglättung */ moving: boolean };

export class ContactNode extends Node<"vec4"> {
  static get type() { return "ContactNode"; }
  resolutionScale = 1;
  /** Zeichnet auch ohne Lampe, damit das Programm schon beim Laden entsteht. */
  warm = false;
  private readonly target = new RenderTarget(1, 1, { depthBuffer: false, format: RedFormat, type: UnsignedByteType });
  private readonly material = new NodeMaterial();
  private readonly empty = new DepthTexture(1, 1, UnsignedIntType);
  private readonly shadowMap: TextureNode;
  private readonly image: TextureNode;
  private readonly toBox = uniform(new Matrix4());
  private readonly toShadow = uniform(new Matrix4());
  private readonly low = uniform(new Vector3());
  private readonly high = uniform(new Vector3());
  /** Ort der Lampe im Blickraum, bei der Sonne die Richtung zu ihr */
  private readonly lampAt = uniform(new Vector3(0, 1, 0));
  private readonly lampTo = uniform(new Vector3(0, -1, 0));
  private readonly cone = uniform(new Vector2(0, 1));
  /** Reichweite und Abnahme mit dem Abstand */
  private readonly fall = uniform(new Vector2(0, 2));
  private readonly isSpot = uniform(0);
  private readonly power = uniform(0);
  private readonly projection = uniform(new Matrix4());
  private readonly inverse = uniform(new Matrix4());
  private readonly pixel = uniform(0.001);
  private readonly turn = uniform(0);
  private built = false;
  private readonly input: ContactInput;

  constructor(input: ContactInput) {
    super("vec4");
    this.input = input;
    (this as { updateBeforeType: string }).updateBeforeType = NodeUpdateType.FRAME;
    this.empty.compareFunction = LessEqualCompare;
    this.shadowMap = texture(this.empty) as TextureNode;
    this.target.texture.name = "Kontaktschatten";
    this.material.name = "Kontaktschatten";
    this.image = passTexture(this as unknown as PassNode, this.target.texture) as unknown as TextureNode;
  }

  /** 1 = unverändert, 0 = ganz dunkel */
  getTextureNode(): TextureNode { return this.image; }
  /** Gibt es in diesem Bild ein Hauptlicht mit Karte? */
  get active(): boolean { const s = this.input.source(); return this.warm || Boolean(s && s.glow.intensity > 0 && s.lamp.shadow.map); }

  private place({ lamp, glow, toWorld, min: low, max: high }: ContactSource): void {
    const { matrixWorld: eye, matrixWorldInverse: toView } = this.input.camera, { shadow } = lamp, spot = lamp instanceof SpotLight;
    this.toBox.value.copy(toWorld).invert().multiply(eye);
    this.toShadow.value.multiplyMatrices(shadow.matrix, eye);
    this.low.value.copy(low); this.high.value.copy(high);
    this.lampTo.value.copy(towardLamp(lamp, size0.setFromMatrixPosition(lamp.target.matrixWorld))).negate().transformDirection(toView);
    this.isSpot.value = spot ? 1 : 0;
    if (spot) {
      this.lampAt.value.setFromMatrixPosition(lamp.matrixWorld).applyMatrix4(toView);
      this.cone.value.set(Math.cos(lamp.angle), Math.cos(lamp.angle * (1 - lamp.penumbra)));
      this.fall.value.set(lamp.distance, lamp.decay);
    } else this.lampAt.value.copy(this.lampTo.value).negate();
    this.power.value = glow.intensity;
    this.shadowMap.value = shadow.map?.depthTexture ?? this.empty;
  }

  override updateBefore({ renderer }: NodeFrame): undefined {
    if (!renderer || !this.active) return;
    const source = this.input.source(), output = renderer.getDrawingBufferSize(size), { camera } = this.input;
    if (source) this.place(source); else { this.shadowMap.value = this.empty; this.power.value = 0; }
    this.projection.value.copy(camera.projectionMatrix);
    this.inverse.value.copy(camera.projectionMatrixInverse);
    const width = Math.max(1, Math.round(output.x * this.resolutionScale)), height = Math.max(1, Math.round(output.y * this.resolutionScale));
    this.pixel.value = (2 * camera.projectionMatrixInverse.elements[5]!) / height;
    this.turn.value = this.input.moving ? (this.turn.value + GOLDEN) % 1 : 0;
    this.target.setSize(width, height);
    saved = RendererUtils.resetRendererState(renderer, saved);
    quad.material = this.material;
    quad.name = "Kontaktschatten";
    renderer.setRenderTarget(this.target);
    quad.render(renderer);
    RendererUtils.restoreRendererState(renderer, saved);
  }

  /** Nur einmal, aus demselben Grund wie `ShaftsNode.setup`. */
  override setup(builder: NodeBuilder): TextureNode {
    if (this.built) return this.image;
    this.built = true;
    const { depth, normal, color } = this.input;
    const positionAt = (at: Node<"vec2">, d: Node<"float">) => getViewPosition(at, d, this.inverse) as unknown as Node<"vec3">;
    const trace = Fn(() => {
      const here = uv(), d = depth.sample(here).r.toVar(), p = positionAt(here, d).toVar(), n = normal.toVar(), result = float(1).toVar();
      const off = this.lampAt.sub(p).toVar(), away = off.length().toVar(), light = mix(this.lampAt, off.div(away), this.isSpot).normalize().toVar();
      const slope = n.dot(light).toVar(), round = mix(float(1), smoothstep(this.cone.x, this.cone.y, light.negate().dot(this.lampTo)), this.isSpot).toVar();
      const room = this.toBox.mul(vec4(p, 1)).xyz.toVar();
      const inside = room.greaterThan(this.low.sub(0.05)).all().and(room.lessThan(this.high.add(0.05)).all());
      If(inside.and(slope.greaterThan(0.02)).and(round.greaterThan(0)).and(this.power.greaterThan(0)), () => {
        const clip = this.toShadow.mul(vec4(p.add(n.mul(0.015)), 1)).toVar(), at = clip.xyz.div(clip.w).toVar(), lit = float(1).toVar();
        // Außerhalb der Karte gilt alles als beschienen, wie im Hauptpass.
        If(at.greaterThanEqual(0).all().and(at.lessThanEqual(1).all()), () => { 
          // Vier Griffe um den Punkt: Der Rand im Hauptpass ist weich. Ein einzelner Griff schnitte hart an der Rasterung der Karte ab, dann stehen helle Punkte im Schatten.
          const step = vec2(1.5).div(vec2(textureSize(this.shadowMap) as unknown as Node<"vec2">)).toVar(), tap = (x: number, y: number) => this.shadowMap.sample(vec2(at.x, at.y.oneMinus()).add(step.mul(vec2(x, y)))).compare(at.z.sub(0.0005)).r;
          lit.assign(tap(1, 0.4).add(tap(-1, -0.4)).add(tap(-0.4, 1)).add(tap(0.4, -1)).mul(0.5).min(1));
        });
        const seen = luminance(color.sample(here).rgb).toVar();
        // Anteil des Hauptlichts an dem, was hier zu sehen ist. Was andere Lampen und das gebackene Licht beitragen, bleibt stehen.
        const far = this.fall.x.greaterThan(0).select(away.div(this.fall.x).pow(4).oneMinus().clamp(0, 1), float(1)), weaker = mix(float(1), away.pow(this.fall.y.negate()).mul(far.mul(far)), this.isSpot);
        const share = this.power.mul(weaker).mul(round).mul(slope).mul(BOUNCE).div(max(seen, 1e-4)).min(1).mul(lit).mul(smoothstep(DARK / 4, DARK, seen)).toVar();
        If(share.greaterThan(0.02), () => {
          // Einen Bildpunkt über der Fläche beginnen, sonst trifft der Strahl sie selbst.
          const foot = p.z.negate().mul(this.pixel).toVar(), from = p.add(n.mul(foot.mul(1.2))).toVar(), reach = max(float(REACH), foot.mul(6)).toVar();
          const shift = interleavedGradientNoise(screenCoordinate.xy).add(this.turn).fract().toVar();
          Loop({ start: 0, end: STEPS, type: "int", condition: "<" }, ({ i }) => {
            const s = float(i).add(shift).add(0.2).div(STEPS).toVar(), q = from.add(light.mul(reach.mul(s))).toVar(), look = getScreenPosition(q, this.projection).toVar() as unknown as Node<"vec2">;
            If(look.lessThan(0).any().or(look.greaterThan(1).any()), () => { Break(); });
            const before = positionAt(look, depth.sample(look).r).z.sub(q.z).toVar();
            If(before.greaterThan(foot.mul(0.6)).and(before.lessThan(max(float(THICK), foot.mul(4)))), () => {
              // Nah am Gegenstand voll, zum Ende des Strahls aus: Der Schatten hat keine Kante im Nichts.
              result.assign(min(result, s.mul(s).oneMinus().clamp(0, 1).mul(share).oneMinus()));
              Break();
            });
          });
        });
      });
      return vec4(result, 0, 0, 1);
    });
    this.material.contextNode = context((builder as unknown as { getSharedContext(): object }).getSharedContext()) as never;
    this.material.fragmentNode = trace() as unknown as Node<"vec4">;
    this.material.needsUpdate = true;
    return this.image;
  }

  override dispose(): void {
    super.dispose();
    this.target.dispose();
    this.material.dispose();
    this.empty.dispose();
  }
}
const size0 = new Vector3();
