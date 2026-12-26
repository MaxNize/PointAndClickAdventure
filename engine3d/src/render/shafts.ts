// Lichtbahnen im Dunst eines Raums. Rechnet wie GodraysNode aus three (Schritte durch die Schattenkarte), aber:
// - Lampe, Raum und Schattenkarte sind Werte. An der Tür wechselt nur eine Bindung, kein Programm.
// - Die Schattenkarte ist geliehen: Der Hauptpass hat sie in diesem Bild schon gezeichnet.
// - Dunst gibt es nur im Kasten des Raums. Der Strahl beginnt an der offenen Vorderseite und endet an der Rückwand, sonst
//   sammelt er vor der Bühne und hinter der Scheibe Licht.
// - Kegel haben einen runden Rand. Ohne Lampe wird nichts gezeichnet.
// - Mit `opening` (Fenster) steht das Licht in einem dünnen Blatt mitten in der Bahn, geteilt durch die Sprossen. Über die
//   ganze Dicke gerechnet kreuzt jeder Blick mehrere Scheiben, dann bleibt ein gleichmäßiger Schleier ohne Kante.
import { DepthTexture, HalfFloatType, LessEqualCompare, Matrix4, Node, NodeMaterial, NodeUpdateType, QuadMesh, RendererUtils, RenderTarget, SpotLight, UnsignedIntType, Vector2, Vector3, Vector4, type DirectionalLight, type NodeBuilder, type NodeFrame, type PassNode, type PerspectiveCamera, type TextureNode } from "three/webgpu";
import { context, exp, float, Fn, getViewPosition, hash, If, interleavedGradientNoise, Loop, max, min, mix, passTexture, screenCoordinate, smoothstep, texture, uniform, uv, vec3, vec4 } from "three/tsl";

/** Fenster in der Rückwand, durch das die Bahn fällt. Raumlokale Meter. */
export type Opening = {
  /** Punkt, durch den die Mitte des Blatts geht */
  at: Vector3; width: number;
  /** Zahl der Scheiben nebeneinander und Anteil der Lücke dazwischen */
  panes: number; gap: number;
  /** Halbe Dicke des Blatts, an der Scheibe senkrecht gemessen */
  thick: number;
};

export type ShaftSource = {
  /** Lampe mit Schatten */
  lamp: DirectionalLight | SpotLight;
  /** Kasten, in dem Dunst steht, und seine Lage in der Welt */
  toWorld: Matrix4; min: Vector3; max: Vector3;
  opening?: Opening | undefined;
};

/** Ohne Raum: so weit, wie die Schattenkarte reicht */
export function shadowBox(sun: DirectionalLight): ShaftSource {
  const { camera } = sun.shadow;
  return { lamp: sun, toWorld: camera.matrixWorld, min: new Vector3(camera.left, camera.bottom, -camera.far), max: new Vector3(camera.right, camera.top, -camera.near) };
}

/** Trübung je 100 m Weg. Der Dunst rechnet mit dem Mittel über den ganzen Strahl, unter etwa 10 sieht man im Zimmer nichts. */
const DENSITY = 26, MOST = 0.6;
/**
 * Seitenrand einer Scheibe, wenn der Blick an ihm entlangläuft (eine Sonne, die am Fenster vorbeizieht): Dann liegen alle Punkte des
 * Strahls auf derselben Seite, und der Rand stünde als senkrechte Kante im Bild. `along`: Sinus zwischen Blick und Rand, von dort bis dort
 * wird er weich, bis zur Mitte der Scheibe. `gap`: Nur, wo die Lücken schmal sind, breite sind schon weich.
 */
const SIDE = { along: [0.3, 0.12], gap: [0.5, 0.2] } as const;
/** Wie sehr der Blick am Seitenrand entlangläuft, 0 bis 1. `across`: Weg quer zum Rand je Meter Blick, `gap`: Lücke zwischen den Scheiben */
export const alongSide = (across: Node<"float">, gap: Node<"float">): Node<"float"> => smoothstep(...SIDE.along, across.abs()).mul(smoothstep(...SIDE.gap, gap)) as Node<"float">;
/** Wie viel Licht im Abstand `edge` vom Rand der Scheibe steht, die Mitte liegt bei 0,5. Mit `along` 0 ein fester Rand, so breit wie `gap` */
export const paneLight = (edge: Node<"float">, gap: Node<"float">, along: Node<"float">): Node<"float"> => mix(smoothstep(gap.mul(0.3), gap, edge), smoothstep(0, 0.5, edge), along) as Node<"float">;
const quad = new QuadMesh(undefined as never), size = new Vector2(), corner = new Vector3();
let saved: RendererUtils.RendererState;

export class ShaftsNode extends Node<"vec4"> {
  static get type() { return "ShaftsNode"; }
  resolutionScale = 0.5;
  /** Zeichnet auch ohne Lampe, damit das Programm schon beim Laden entsteht. */
  warm = false;
  readonly steps = uniform(24);
  private readonly target = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  private readonly material = new NodeMaterial();
  private readonly empty = new DepthTexture(1, 1, UnsignedIntType);
  private readonly shadowMap: TextureNode;
  private readonly image: TextureNode;
  private readonly toBox = uniform(new Matrix4());
  private readonly toShadow = uniform(new Matrix4());
  private readonly low = uniform(new Vector3());
  private readonly high = uniform(new Vector3());
  private readonly lampAt = uniform(new Vector3());
  private readonly lampTo = uniform(new Vector3(0, -1, 0));
  /** Kosinus des äußeren und des inneren Rands */
  private readonly cone = uniform(new Vector2(0, 1));
  private readonly isSpot = uniform(0);
  private readonly reach = uniform(new Vector2(1, 20));
  /** Mitte des Fensters, dahinter Breite. Breite 0: kein Fenster */
  private readonly window = uniform(new Vector4());
  private readonly bars = uniform(new Vector3(1, 0, 1));
  /** Versatz der Bahn je Meter in den Raum hinein: x und y */
  private readonly slope = uniform(new Vector2());
  private readonly cameraWorld = uniform(new Matrix4());
  private readonly cameraInverse = uniform(new Matrix4());

  private readonly sceneDepth: TextureNode;
  private readonly eye: PerspectiveCamera;
  private readonly source: () => ShaftSource | undefined;
  private built = false;

  constructor(depth: TextureNode, camera: PerspectiveCamera, source: () => ShaftSource | undefined) {
    super("vec4");
    this.sceneDepth = depth;
    this.eye = camera;
    this.source = source;
    (this as { updateBeforeType: string }).updateBeforeType = NodeUpdateType.FRAME;
    this.empty.compareFunction = LessEqualCompare;
    this.shadowMap = texture(this.empty) as TextureNode;
    this.target.texture.name = "Godrays";
    this.material.name = "Godrays";
    this.image = passTexture(this as unknown as PassNode, this.target.texture) as unknown as TextureNode;
  }

  getTextureNode(): TextureNode { return this.image; }
  /** Gibt es in diesem Bild Lichtbahnen? */
  get active(): boolean { return this.warm || Boolean(this.source()?.lamp.shadow.map); }

  private place({ lamp, toWorld, min: low, max: high, opening }: ShaftSource): void {
    const toBox = this.toBox.value.copy(toWorld).invert(), { shadow } = lamp, spot = lamp instanceof SpotLight;
    this.toShadow.value.multiplyMatrices(shadow.matrix, toWorld);
    this.low.value.copy(low);
    this.high.value.copy(high);
    this.lampAt.value.setFromMatrixPosition(lamp.matrixWorld).applyMatrix4(toBox);
    this.lampTo.value.copy(corner.setFromMatrixPosition(lamp.target.matrixWorld).applyMatrix4(toBox)).sub(this.lampAt.value).normalize();
    this.isSpot.value = spot ? 1 : 0;
    if (spot) this.cone.value.set(Math.cos(lamp.angle), Math.cos(lamp.angle * (1 - lamp.penumbra)));
    this.reach.value.set(shadow.camera.near, shadow.camera.far);
    this.shadowMap.value = shadow.map?.depthTexture ?? this.empty;
    this.window.value.set(0, 0, 0, 0);
    if (!opening) return;
    const { at, width, panes, gap, thick } = opening, d = this.lampTo.value;
    this.window.value.set(at.x, at.y, at.z, width);
    this.bars.value.set(panes, gap, thick);
    this.slope.value.set(d.x / d.z, d.y / d.z);
  }

  override updateBefore({ renderer }: NodeFrame): undefined {
    if (!renderer || !this.active) return;
    const source = this.source(), output = renderer.getDrawingBufferSize(size);
    if (source) this.place(source); else this.shadowMap.value = this.empty;
    this.cameraWorld.value.copy(this.eye.matrixWorld);
    this.cameraInverse.value.copy(this.eye.projectionMatrixInverse);
    this.target.setSize(Math.max(1, Math.round(output.x * this.resolutionScale)), Math.max(1, Math.round(output.y * this.resolutionScale)));
    saved = RendererUtils.resetRendererState(renderer, saved);
    quad.material = this.material;
    quad.name = "Godrays";
    renderer.setRenderTarget(this.target);
    quad.render(renderer);
    RendererUtils.restoreRendererState(renderer, saved);
  }

  /**
   * three ruft `setup` jedes Mal auf, wenn ein Durchgang neu entsteht, der dieses Bild liest. Der Shader ist dabei immer
   * derselbe. Ein neues Material würfe das fertige Programm weg, und in Räumen ohne Hauptlicht fiele der Neubau in die
   * nächste Fahrt.
   */
  override setup(builder: NodeBuilder): TextureNode {
    if (this.built) return this.image;
    this.built = true;
    /** Helligkeit im Blatt: weich nach oben und unten, Lücken an den Sprossen, jede Scheibe etwas anders, zum Boden hin schwächer. */
    const sheet = (p: Node<"vec3">, along: Node<"float">) => {
      const inside = p.z.sub(this.window.z), off = p.y.sub(this.window.y).sub(inside.mul(this.slope.y)).div(this.bars.z), soft = off.mul(off).oneMinus().max(0);
      const pane = p.x.sub(this.window.x).sub(inside.mul(this.slope.x)).div(this.window.w).add(0.5).mul(this.bars.x).toVar(), at = pane.fract(), edge = min(at, at.oneMinus());
      const open = paneLight(edge as Node<"float">, this.bars.y, along).mul(pane.greaterThan(0).and(pane.lessThan(this.bars.x)).select(1, 0));
      const uneven = mix(hash(pane.floor().add(3)).mul(0.3).add(0.7), 0.85, along), grain = pane.mul(11.3).sin().mul(pane.mul(27.1).add(1).sin()).mul(0.12).add(1);
      return soft.mul(soft).mul(open).mul(uneven).mul(grain).mul(inside.div(4.5).clamp(0, 1).mul(-0.45).add(1));
    };
    const march = Fn(() => {
      const depth = this.sceneDepth.sample(uv()).r.toVar(), result = float(0).toVar();
      const toBox = (p: Node<"vec3">) => this.toBox.mul(this.cameraWorld.mul(vec4(p, 1))).xyz;
      const from = toBox(vec3(0)).toVar(), way = toBox(getViewPosition(uv(), depth, this.cameraInverse) as unknown as Node<"vec3">).sub(from).toVar();
      // Wo der Strahl in den Kasten tritt und wo er ihn verlässt, als Anteil am Weg bis zur Fläche. Nie durch 0 teilen.
      const flat = way.abs().lessThan(1e-5).select(vec3(1e-5), way), a = this.low.sub(from).div(flat), b = this.high.sub(from).div(flat), near = min(a, b), far = max(a, b);
      const enter = max(max(near.x, near.y), max(near.z, 0)).toVar(), leave = min(min(far.x, far.y), min(far.z, 1)).toVar();
      // Abstand von der Mitte des Blatts, an die Scheibe zurückgerechnet. Er wächst entlang des Strahls gleichmäßig.
      const framed = this.window.w.greaterThan(0), above = (p: Node<"vec3">) => p.y.sub(this.window.y).sub(p.z.sub(this.window.z).mul(this.slope.y));
      const start = above(from).toVar(), rise = way.y.sub(way.z.mul(this.slope.y)).toVar(), climb = rise.abs().lessThan(1e-4).select(float(1e-4), rise).toVar();
      const along = alongSide(way.x.sub(way.z.mul(this.slope.x)).div(way.length()) as Node<"float">, this.bars.y).toVar();
      If(framed, () => {
        const one = this.bars.z.negate().sub(start).div(climb), two = this.bars.z.sub(start).div(climb);
        enter.assign(max(enter, min(one, two)));
        leave.assign(min(leave, max(one, two)));
      });
      If(leave.greaterThan(enter), () => {
        // Je Bildpunkt etwas andere Schrittzahl, Kantenglättung und Weichzeichnen danach machen daraus eine glatte Fläche.
        const count = this.steps.add(this.steps.div(8).add(2).mul(interleavedGradientNoise(screenCoordinate.xy))).round().toVar(), light = float(0).toVar();
        Loop({ start: 0, end: count.toInt(), type: "int", condition: "<" }, ({ i }) => {
          const p = from.add(way.mul(mix(enter, leave, float(i).div(count)))).toVar(), clip = this.toShadow.mul(vec4(p, 1)).toVar(), at = clip.xyz.div(clip.w).toVar();
          If(at.greaterThanEqual(0).all().and(at.lessThanEqual(1).all()), () => {
            const lit = this.shadowMap.sample(vec3(at.x, at.y.oneMinus(), 0).xy).compare(at.z).r, off = p.sub(this.lampAt).toVar();
            const away = mix(mix(this.reach.x, this.reach.y, at.z), off.length(), this.isSpot), round = smoothstep(this.cone.x, this.cone.y, off.normalize().dot(this.lampTo));
            const beam = away.div(this.reach.y).oneMinus().max(0).mul(mix(float(1), round, this.isSpot)).toVar();
            If(framed, () => { beam.assign(sheet(p, along)); });
            light.addAssign(lit.mul(beam));
          });
        });
        // Im Blatt zählt nur, wie viel davon beleuchtet vor der Fläche liegt, 1 ist die ganze Dicke. Sonst der Dunst des ganzen Wegs.
        const share = light.div(count).mul(leave.sub(enter)).mul(climb.abs()).div(this.bars.z).mul(15 / 16);
        result.assign(framed.select(share.clamp(0, 1), exp(light.div(count).mul(way.length()).mul(leave.sub(enter)).mul(-DENSITY / 100)).oneMinus().clamp(0, MOST)));
      });
      return vec4(vec3(result), depth);
    });
    this.material.contextNode = context((builder as unknown as { getSharedContext(): object }).getSharedContext()) as never;
    this.material.fragmentNode = march() as unknown as Node<"vec4">;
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
