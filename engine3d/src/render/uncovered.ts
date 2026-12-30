// Maske der eben frei gewordenen Bildpunkte: Stellen, an denen im vorigen Bild noch etwas Näheres stand, meist eine gehende Figur.
// `fsr` erkennt sie zum Teil selbst, wirft den Verlauf dort aber nicht ganz weg: Liegt kein Messpunkt nah genug, bleiben bis zu 75 % vom alten
// Bild stehen. Hinter dunklen Figuren sind das die Striche. Dazu übersieht es, was im neuen Bild gar nicht mehr zu sehen ist (ein Bein hinter dem
// Mantel), denn es rechnet die alte Tiefe aus dem neuen Bild zurück. Hier steht die wirkliche Tiefe des vorigen Bildes daneben.
// Löst sich etwas Stehendes auf, bewegt sich nichts. Dort markiert das Material das Band um seine laufende Front (`FRONT_MARK`, materials/dissolve.ts)
// in w der Bewegung. Staub davor ändert w nicht, und der Nachklang wird getrennt von seiner Maske gemerkt: Mit und ohne Staub wird dasselbe frei.
// Dazu kommt, was sich selbst meldet: Staub im Hauptpass schreibt seine Maske in z der Bewegung (features/effects/dust.ts).
import { HalfFloatType, Matrix4, Node, NodeMaterial, NodeUpdateType, QuadMesh, RendererUtils, RenderTarget, Vector2, type NodeBuilder, type NodeFrame, type PassNode, type PerspectiveCamera, type TextureNode } from "three/webgpu";
import { abs, context, float, floor, Fn, getViewPosition, If, ivec2, Loop, max, min, passTexture, select, screenCoordinate, smoothstep, texture, uniform, vec2, vec4 } from "three/tsl";

const quad = new QuadMesh(undefined as never), turn = new Matrix4();
let saved: RendererUtils.RendererState;

const target = (name: string) => {
  const t = new RenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType });
  t.texture.name = name;
  return t;
};

type F = Node<"float">;
/**
 * Ist eine Stelle frei geworden? `apart`: So viel weiter weg ist dort jetzt die nächste Fläche (m), `moved`: Unterschied der Bewegungen in Bildpunkten,
 * `front`: 1, wenn dort im vorigen Bild eine Front lief. Dann genügt der Abstand, denn was sich auflöst, bewegt sich nicht.
 * `before`: Nachklang des vorigen Bildes ohne Staub (`echoOf`). Hinter einer Front klingt sie über wenige Bilder ab (`KEEP`, bis `REST`): Der Rand ist zerfranst, ein einziges Bild
 * trifft beim Hochrechnen nicht jeden Bildpunkt. Solange sie abklingt, beginnt sie nicht neu, sonst flackerte eine Kante daneben für immer.
 */
export const freeAt = ({ apart, moved, front, before }: Record<"apart" | "moved" | "front" | "before", F>, gap: Node<"vec2">, shift: Node<"vec2">): F =>
  max(smoothstep(gap.x, gap.y, apart).mul(max(smoothstep(shift.x, shift.y, moved), select(before.lessThan(REST), front, 0))), before.mul(front).mul(KEEP)) as F;
const KEEP = 0.6, REST = 0.1, STEPS = 32, ROOM = 31 / 32;
/** Maske und Nachklang in einem Kanal, nur an der Front: 32 Stufen für die Maske, dazwischen der Nachklang. Als Maske gelesen stimmt es auf 1/32. */
export const withEcho = (mask: F, echo: F): F => { const between = echo.mul(ROOM); return floor(mask.mul(STEPS).sub(between).add(0.5)).clamp(0, STEPS - 1).add(between).div(STEPS) as F; };
export const echoOf = (mask: F): F => mask.mul(STEPS).fract().div(ROOM) as F;

/** Schreibt je Bildpunkt der Innenauflösung: Maske (an einer Front mit Nachklang), Abstand der nächsten Fläche im Umkreis von einem Bildpunkt (unter 0: dort läuft eine Front) und deren Bewegung. Das nächste Bild liest die letzten drei. */
export class UncoveredNode extends Node<"vec4"> {
  static get type() { return "UncoveredNode"; }
  /** So stark verdrängt das neue Bild den Verlauf, 0 bis 1 */
  readonly strength = uniform(1);
  /** Ab so vielen Metern Abstand ist es eine andere Fläche, ganz sicher ab dem zweiten Wert */
  readonly gap = uniform(new Vector2(0.05, 0.12));
  /** Ab so vielen Bildpunkten Unterschied der Bewegungen. Ohne ihn flackerten ruhige Kanten, weil der Versatz sie hin und her schiebt. */
  readonly shift = uniform(new Vector2(0.3, 1));
  private now = target("Freigeworden");
  private before = target("Freigeworden");
  private readonly material = new NodeMaterial();
  private readonly image: TextureNode;
  private readonly last: TextureNode;
  private readonly sceneDepth: TextureNode;
  private readonly velocity: TextureNode;
  private readonly source: PassNode;
  private readonly eye: PerspectiveCamera;
  /** 0, solange es kein voriges Bild gibt */
  private readonly known = uniform(0);
  private readonly size = uniform(new Vector2(1, 1));
  private readonly inverse = uniform(new Matrix4());
  /** Vom jetzigen in den vorigen Kameraraum */
  private readonly back = uniform(new Matrix4());
  private readonly lastView = new Matrix4();
  private built = false;

  constructor(source: PassNode, camera: PerspectiveCamera) {
    super("vec4");
    this.source = source;
    this.eye = camera;
    this.sceneDepth = source.getTextureNode("depth");
    this.velocity = source.getTextureNode("velocity");
    this.last = texture(this.before.texture) as TextureNode;
    (this as { updateBeforeType: string }).updateBeforeType = NodeUpdateType.FRAME;
    this.material.name = "Freigeworden";
    this.image = passTexture(this as unknown as PassNode, this.now.texture) as unknown as TextureNode;
  }

  getTextureNode(): TextureNode { return this.image; }
  /** Voriges Bild vergessen, nach einem Schnitt */
  forget(): void { this.known.value = 0; }

  override updateBefore({ renderer }: NodeFrame): undefined {
    if (!renderer) return;
    const { width, height } = this.source.renderTarget;
    if (this.size.value.x !== width || this.size.value.y !== height) {
      this.size.value.set(width, height);
      this.now.setSize(width, height);
      this.before.setSize(width, height);
      this.known.value = 0;
    }
    [this.now, this.before] = [this.before, this.now];
    this.image.value = this.now.texture;
    this.last.value = this.before.texture;
    this.inverse.value.copy(this.eye.projectionMatrixInverse);
    this.back.value.multiplyMatrices(this.lastView, this.eye.matrixWorld);
    saved = RendererUtils.resetRendererState(renderer, saved);
    quad.material = this.material;
    quad.name = "Freigeworden";
    renderer.setRenderTarget(this.now);
    quad.render(renderer);
    RendererUtils.restoreRendererState(renderer, saved);
    this.lastView.copy(turn.copy(this.eye.matrixWorld).invert());
    this.known.value = 1;
  }

  /** Nur einmal bauen, Grund wie bei `ShaftsNode.setup` */
  override setup(builder: NodeBuilder): TextureNode {
    if (this.built) return this.image;
    this.built = true;
    const compare = Fn(() => {
      const here = ivec2(screenCoordinate.xy).toVar(), most = ivec2(this.size).sub(1).toVar(), inside = (p: Node<"ivec2">) => min(max(p as never, ivec2(0) as never), most as never) as unknown as Node<"ivec2">;
      const near = float(2).toVar(), at = here.toVar(), fleeting = float(0).toVar();
      Loop({ start: 0, end: 9, type: "int", condition: "<" }, ({ i }) => {
        const p = inside(here.add(ivec2(i.mod(3), i.div(3))).sub(1) as unknown as Node<"ivec2">).toVar(), d = this.sceneDepth.load(p).r.toVar();
        If(d.lessThan(near), () => { near.assign(d); at.assign(p); });
        // Auch einen Bildpunkt neben dem Staub: Beim Hochrechnen landet sein Licht dort mit.
        fleeting.assign(max(fleeting, this.velocity.load(p).z));
      });
      const own = this.velocity.load(at).toVar(), motion = own.xy.toVar(), uv = screenCoordinate.xy.div(this.size), place = vec4(getViewPosition(uv, near, this.inverse) as unknown as Node<"vec3">, 1).toVar();
      const then = this.back.mul(place).z.negate(), from = screenCoordinate.xy.sub(motion.mul(vec2(0.5, -0.5)).mul(this.size)).sub(0.5).toVar(), corner = ivec2(from.floor()).toVar();
      const found = vec4(0, 1e4, 0, 0).toVar();
      Loop({ start: 0, end: 4, type: "int", condition: "<" }, ({ i }) => {
        const old = this.last.load(inside(corner.add(ivec2(i.mod(2), i.div(2))) as unknown as Node<"ivec2">)).toVar();
        If(abs(old.y).lessThan(abs(found.y)), () => { found.assign(old); });
      });
      const apart = then.sub(abs(found.y)), moved = found.zw.sub(motion).mul(0.5).mul(this.size).length();
      const front = select(found.y.lessThan(0), 1, 0).toVar(), free = freeAt({ apart, moved, front, before: echoOf(found.x as F) } as never, this.gap as never, this.shift as never).mul(this.known).toVar();
      const marked = own.w.lessThan(0).or(free.mul(front).greaterThan(REST)).toVar(), mask = min(free.add(fleeting), 1).mul(this.strength).toVar();
      return vec4(select(marked, withEcho(mask as F, free as F), mask), place.z.negate().mul(select(marked, -1, 1)), motion);
    });
    this.material.contextNode = context((builder as unknown as { getSharedContext(): object }).getSharedContext()) as never;
    this.material.fragmentNode = compare() as unknown as Node<"vec4">;
    this.material.needsUpdate = true;
    return this.image;
  }

  override dispose(): void {
    super.dispose();
    this.now.dispose();
    this.before.dispose();
    this.material.dispose();
  }
}
