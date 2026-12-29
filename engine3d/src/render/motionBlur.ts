// Bewegungsunschärfe nur für das, was sich selbst und auch im Bild bewegt: Zahnräder, Besen, Arme, Haar. Fahrt und Drehung der Kamera
// verwischen nichts, und wer mit der Kamera geht, bleibt scharf.
// Der Hauptpass schreibt je Bildpunkt die Bewegung seit dem vorigen Bild. Hier wird der Anteil der Kamera abgezogen: Die Tiefe sagt, wo der
// Punkt im Raum liegt, die Matrizen des vorigen Bildes sagen, wo er damals gestanden hätte. Was übrig bleibt, hat sich selbst bewegt.
// Verwischt wird der Weg im Bild, aber nie länger als dieser eigene Weg, und weniger, je mehr die Kamera davon auffängt.
// Zwei winzige Durchgänge suchen je Kachel die größte Bewegung, auch in den Nachbarn. So reicht die Unschärfe über die Kante hinaus.
// Das Verwischen selbst steckt im letzten Durchgang der Kette, hinter FSR: Wo sich nichts schnell bewegt, liest er nur die Kachel.
import { HalfFloatType, Matrix4, NearestFilter, Node, NodeMaterial, NodeUpdateType, QuadMesh, RendererUtils, RenderTarget, Vector2, WebGLCoordinateSystem, type NodeBuilder, type NodeFrame, type PassNode, type PerspectiveCamera, type TextureNode } from "three/webgpu";
import { context, float, Fn, If, int, Loop, max, mix, passTexture, smoothstep, texture, uniform, uv, vec2, vec3, vec4, velocity as motion } from "three/tsl";

/** So lange (s) ist der Verschluss offen, bei jeder Bildrate. Bei 60 Bildern je Sekunde ist das das ganze Bild, bei 30 das halbe. */
export const SHUTTER = 1 / 60;
/** Weg in Teilen der Bildhöhe, solange der Verschluss offen ist: Bis zum ersten Wert bleibt alles scharf, ab dem zweiten gilt der volle Weg. In 1440p sind das 2 und 6 Bildpunkte. */
const SHARP_BELOW = 0.0014, FULL_FROM = 0.0042;
/** Kacheln in der Höhe. Eine Kachel ist zugleich der weiteste Weg zu jeder Seite. */
const TILES = 48;
/** Weiter bewegt sich in einem Bild nichts, das ist ein Sprung (Teile der Bildhöhe). */
const JUMP = 0.25;
/** Abstand der Griffe in Teilen der Bildhöhe, zwei Bildpunkte in 1440p, weiter auseinander sähe man helle Ränder als Kamm */
const STEP = 0.0014, MOST = 25;

/** Bleibt vom eigenen Weg im Bild nur dieser Anteil, weil die Kamera mitgeht, ist alles scharf. Der volle Weg gilt erst, wenn sie ihn gar nicht kürzt. */
const FOLLOWED = 0.25;
/**
 * Der Weg, der verwischt: Richtung wie im Bild (`seen`), Länge höchstens die kürzere von `own` und `seen`. Steht der Punkt im Raum oder im
 * Bild, ist er null, steht die Kamera, ist er die eigene Bewegung. Geht sie mit, nickt eine gehende Figur trotzdem noch: Dieser kleine Rest
 * (FOLLOWED) verwischt nicht, sonst pulste die Schärfe des Gesichts mit jedem Schritt. Arme und Beine schwingen fast so weit, wie sie geht,
 * ihr Weg bleibt. Alles ändert sich stetig. Wählte man den kürzeren der beiden Wege samt Richtung, kippte sie, wo beide gleich lang sind.
 */
export function blurWay(own: Node<"vec2">, seen: Node<"vec2">): Node<"vec2"> {
  const mine = own.length(), shown = seen.length();
  return seen.mul(mine.div(max(shown, 1e-6)).min(1)).mul(smoothstep(FOLLOWED, 1, shown.div(max(mine, 1e-6))));
}

/** Mal der Bewegung eines Bildes: der Weg bei offenem Verschluss. `calm`: „Bewegung verringern“ */
export const shutterShare = (dt: number, calm: boolean): number => (calm || dt <= 0 ? 0 : SHUTTER / dt);

type Eye = { matrixWorld: Matrix4; projectionMatrixInverse: Matrix4; coordinateSystem: number };
const depthRange = new Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 2, -1, 0, 0, 0, 1);
/** Vom Punkt im jetzigen Bild (x und y von -1 bis 1, Tiefe aus der Textur) dorthin, wo er im vorigen Bild lag, wenn er im Raum stillsteht */
export function backProjection(to: Matrix4, eye: Eye, lastView: Matrix4, lastProjection: Matrix4): Matrix4 {
  to.multiplyMatrices(lastProjection, lastView).multiply(eye.matrixWorld).multiply(eye.projectionMatrixInverse);
  return eye.coordinateSystem === WebGLCoordinateSystem ? to.multiply(depthRange) : to;
}

/** Felder aus nodes/accessors/VelocityNode.js: Kamera des vorigen Bildes, so wie der Hauptpass sie benutzt hat */
type LastCamera = { previousProjectionMatrix: { value: Matrix4 }; previousCameraViewMatrix: { value: Matrix4 }; currentProjectionMatrix: { value: Matrix4 } };
type V2 = Node<"vec2">;
type Value = Node<"float"> & { value: number };

const quad = new QuadMesh(undefined as never);
let saved: RendererUtils.RendererState;
const target = (name: string) => {
  const t = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter });
  t.texture.name = name;
  return t;
};

/** Was die Kette braucht: das Bild mit Unschärfe, und ob dieses Bild alle Programme übersetzen soll. */
export type MovingBlur = { over: MotionBlurNode["over"]; warm(on: boolean): void };
/** Ausgeschaltet: Das Bild bleibt, wie es ist. */
export const NO_BLUR: MovingBlur = { over: (sharp) => sharp, warm() {} };
export const movingBlur = (node: MotionBlurNode): MovingBlur => ({ over: (sharp, at) => node.over(sharp, at), warm(on) { node.warm = on; } });

export class MotionBlurNode extends Node<"vec4"> {
  static get type() { return "MotionBlurNode"; }
  /** Dieses Bild zeichnet beide Durchgänge, auch wenn alles steht. Dann entstehen ihre Programme beim Laden. */
  warm = false;
  private readonly most = target("Bewegung");
  private readonly around = target("BewegungUmkreis");
  private readonly tileMaterial = new NodeMaterial();
  private readonly aroundMaterial = new NodeMaterial();
  private readonly image: TextureNode;
  private readonly sceneDepth: TextureNode;
  private readonly velocity: TextureNode;
  private readonly source: PassNode;
  private readonly shutter: Value;
  private readonly tiles = uniform(new Vector2(1, 1));
  private readonly size = uniform(new Vector2(1, 1));
  // Erst unmittelbar vor dem Zeichnen gerechnet: Vorher gehören die Matrizen von `velocity` noch zum vorigen Hauptpass.
  private readonly back: Node<"mat4">;
  /** Versatz der Kantenglättung in diesem Bild. Die Bewegung kennt ihn nicht. */
  private readonly shift: V2;
  /** Tiefe aus der Textur in Meter vor der Kamera: 1 / (x · Tiefe + y) */
  private readonly range: V2;
  private built = false;

  constructor(source: PassNode, camera: PerspectiveCamera, shutter: Value) {
    super("vec4");
    this.source = source;
    this.shutter = shutter;
    this.sceneDepth = source.getTextureNode("depth");
    this.velocity = source.getTextureNode("velocity");
    const last = motion as unknown as LastCamera, back = new Matrix4(), shift = new Vector2(), range = new Vector2();
    this.back = uniform(back).onRenderUpdate(() => backProjection(back, camera, last.previousCameraViewMatrix.value, last.previousProjectionMatrix.value)) as unknown as Node<"mat4">;
    this.shift = uniform(shift).onRenderUpdate(() => { const now = camera.projectionMatrix.elements, plain = last.currentProjectionMatrix.value.elements; return shift.set(plain[8]! - now[8]!, plain[9]! - now[9]!); }) as unknown as V2;
    this.range = uniform(range).onRenderUpdate(() => { const e = camera.projectionMatrixInverse.elements; return camera.coordinateSystem === WebGLCoordinateSystem ? range.set(2 * e[11]!, e[15]! - e[11]!) : range.set(e[11]!, e[15]!); }) as unknown as V2;
    (this as { updateBeforeType: string }).updateBeforeType = NodeUpdateType.FRAME;
    this.tileMaterial.name = "Bewegung";
    this.aroundMaterial.name = "BewegungUmkreis";
    this.image = passTexture(this as unknown as PassNode, this.around.texture) as unknown as TextureNode;
  }

  /** Der Weg, der an dieser Stelle verwischt, bei offenem Verschluss, in Teilen der Bildhöhe (y nach oben), dahinter der Abstand in Metern */
  private moved(at: V2): Node<"vec3"> {
    const p = at.mul(this.size).floor().add(0.5).div(this.size).toVar(), depth = this.sceneDepth.sample(p).level(int(0)).r.toVar();
    const now = vec2(p.x, p.y.oneMinus()).mul(2).sub(1).toVar(), then = this.back.mul(vec4(now, depth, 1)).toVar();
    const camera = now.sub(this.shift).sub(then.xy.div(then.w)), toHeights = vec2(this.size.x.div(this.size.y), 1).mul(0.5);
    const seen = this.velocity.sample(p).level(int(0)).xy.mul(toHeights).toVar(), own = seen.sub(camera.mul(toHeights)).toVar();
    // Hinter allem steht nichts, was sich bewegen könnte.
    const real = depth.lessThan(1).and(own.length().lessThan(JUMP)).select(1, 0), way = blurWay(own, seen).mul(this.shutter).mul(real).toVar(), length = way.length().toVar();
    const kept = smoothstep(SHARP_BELOW, FULL_FROM, length).mul(float(2 / TILES).div(max(length, 1e-6)).min(1));
    return vec3(way.mul(kept), float(1).div(depth.mul(this.range.x).add(this.range.y)));
  }

  override updateBefore({ renderer }: NodeFrame): undefined {
    if (!renderer || !(this.warm || this.shutter.value > 0)) return;
    const { width, height } = this.source.renderTarget, wide = Math.max(1, Math.round((TILES * width) / height));
    this.size.value.set(width, height);
    this.tiles.value.set(wide, TILES);
    this.most.setSize(wide, TILES);
    this.around.setSize(wide, TILES);
    saved = RendererUtils.resetRendererState(renderer, saved);
    for (const [to, material] of [[this.most, this.tileMaterial], [this.around, this.aroundMaterial]] as const) {
      quad.material = material;
      quad.name = material.name;
      renderer.setRenderTarget(to);
      quad.render(renderer);
    }
    RendererUtils.restoreRendererState(renderer, saved);
  }

  /** Nur einmal bauen, Grund wie bei `ShaftsNode.setup` */
  override setup(builder: NodeBuilder): TextureNode {
    if (this.built) return this.image;
    this.built = true;
    const longest = (count: number, read: (x: Node<"int">, y: Node<"int">) => V2) => Fn(() => {
      const found = vec2(0).toVar();
      Loop({ start: 0, end: count * count, type: "int", condition: "<" }, ({ i }) => {
        const v = read(i.mod(count) as unknown as Node<"int">, i.div(count) as unknown as Node<"int">).toVar();
        If(v.dot(v).greaterThan(found.dot(found)), () => { found.assign(v); });
      });
      return vec4(found, 0, 1);
    })();
    const shared = context((builder as unknown as { getSharedContext(): object }).getSharedContext()), most = texture(this.most.texture);
    const corner = uv().mul(this.tiles).floor().div(this.tiles);
    this.tileMaterial.fragmentNode = longest(8, (x, y) => this.moved(corner.add(vec2(x, y).add(0.5).div(8).div(this.tiles)) as unknown as V2).xy as unknown as V2);
    this.aroundMaterial.fragmentNode = longest(3, (x, y) => most.sample(uv().add(vec2(x, y).sub(1).div(this.tiles))).level(int(0)).xy as unknown as V2);
    for (const material of [this.tileMaterial, this.aroundMaterial]) { material.contextNode = shared as never; material.needsUpdate = true; }
    return this.image;
  }

  /**
   * Das verwischte Bild. `sharp` ist das Bild an dieser Stelle, `at` liest es anderswo. Je Griff entlang der größten Bewegung: Deckt die Fläche
   * dort diese Stelle, solange der Verschluss offen ist, zählt ihre Farbe, sonst die eigene. So stimmt der Anteil auch am Rand, und
   * Stehendes davor bleibt scharf. Ohne Rauschen, sonst stünde im Standbild ein Punktmuster.
   */
  over(sharp: Node<"vec4">, at: (uv: V2) => Node<"vec4">): Node<"vec4"> {
    return Fn(() => {
      const here = uv(), result = sharp.toVar(), way = this.image.sample(here).level(int(0)).xy.mul(this.shutter.greaterThan(0).select(1, 0)).toVar(), length = way.length().toVar();
      If(length.greaterThan(1e-5), () => {
        const count = length.div(STEP).ceil().clamp(3, MOST).toVar(), nudge = this.shift.mul(vec2(0.5, -0.5)).toVar(), own = this.moved(here.add(nudge) as unknown as V2).toVar(), sum = vec3(0).toVar(), middle = result.rgb.toVar(), flat = vec2(this.size.y.div(this.size.x), -1);
        // Zwei Bewegungen in einer Kachel: Jeder zweite Griff folgt der eigenen, wenn es eine gibt.
        const mine = own.xy.length().greaterThan(1e-5).select(own.xy, way).toVar();
        Loop({ start: 0, end: count.toInt(), type: "int", condition: "<" }, ({ i }) => {
          const line = i.mod(2).equal(0).select(way, mine).toVar(), along = float(i).add(0.5).div(count).sub(0.5).toVar(), place = here.add(line.mul(flat).mul(along)).toVar();
          // Tiefe und Bewegung liegen in Innenauflösung. Jeder Griff liest sie quer zur Bewegung ein anderes
          // Stück daneben, sonst stünden deren Punkte als Stufen am Rand.
          const direction = line.div(line.length()).toVar(), aside = vec2(direction.y, direction.x).mul(float(i).mul(0.618).fract().sub(0.5)).div(this.size);
          const there = this.moved(place.add(nudge).add(aside) as unknown as V2).toVar(), off = along.abs().mul(line.length()).toVar();
          /** Reicht eine Fläche mit dieser Bewegung so weit? */
          const reaches = (v: V2) => smoothstep(0.85, 1.1, off.div(max(v.dot(direction as unknown as V2).abs().mul(0.5), 1e-6))).oneMinus();
          const deeper = there.z.sub(own.z).div(own.z.mul(0.015)).toVar();
          const before = deeper.oneMinus().clamp(0, 1).mul(reaches(there.xy as unknown as V2)), behind = deeper.add(1).clamp(0, 1).mul(reaches(own.xy as unknown as V2));
          sum.addAssign(mix(middle, at(place as unknown as V2).rgb, max(before, behind)));
        });
        result.assign(vec4(sum.div(count), result.a));
      });
      return result;
    })() as unknown as Node<"vec4">;
  }

  getTextureNode(): TextureNode { return this.image; }

  override dispose(): void {
    super.dispose();
    this.most.dispose();
    this.around.dispose();
    this.tileMaterial.dispose();
    this.aroundMaterial.dispose();
  }
}
