// Ruhiges Spiegelbild, solange die Kamera steht. Das Spiegelbild hat nur ein Viertel der Bildpunkte des Hauptpasses, und eine sonnige
// Fensterkante ist darin schmaler als einer: Je nach Versatz der Kantenglättung steht sie voll hell da oder gar nicht. Bei großem
// Hochrechnen hielte der Kantenfilter das für einen Wechsel des Lichts und zeigte es, die Kante flackerte. Hier mittelt das Spiegelbild
// deshalb selbst über seine Versätze, bevor er es liest. Der Boden wird davon nicht matter: Es ist dasselbe Mittel, nur eine Stufe früher.
// Wo sich etwas bewegt, gilt das neue Bild allein, sonst zöge eine Figur im Boden nach.
import { HalfFloatType, LinearFilter, NodeMaterial, QuadMesh, RendererUtils, RenderTarget, Vector2, type Matrix4, type Node, type PerspectiveCamera, type TextureNode, type WebGPURenderer } from "three/webgpu";
import { abs, float, Fn, int, ivec2, luminance, max, outputStruct, property, screenCoordinate, screenUV, select, texture, uniform, vec2, vec4 } from "three/tsl";
import { isUnseen } from "./unseen.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V4 = Node<"vec4">;

/** So viele Bilder zählen höchstens. Mehr als eine halbe Runde der Versätze, aber ein Licht, das angeht, steht nach einer Viertelsekunde auch im Boden. */
const FRAMES = 16;
/** Wie schnell das Gewicht mit dem Abstand des Messpunkts fällt, je Bildpunkt². Ohne es würde das Spiegelbild weicher. */
const STEEP = 2.5;
/** Ab so vielen Bildpunkten je Bild bewegt sich etwas, geprüft auch so weit daneben. Weniger verwischt über `FRAMES` Bilder nichts. */
const MOVES = 0.05, NEAR = 2;
/** Weicht keine Zahl der Kamera mehr als das ab, steht sie, auch wenn sie noch ausrollt: je Bild 1 mm oder ein Tausendstel der Drehung. */
const RESTS = 1e-3;

const quad = new QuadMesh(undefined as never);
let saved: RendererUtils.RendererState;

const createTarget = () => {
  const t = new RenderTarget(4, 4, { type: HalfFloatType, depthBuffer: false, count: 2 });
  t.textures[0]!.name = "Bodenruhe"; t.textures[1]!.name = "Bodenverlauf";
  return t;
};

export class FloorCalm {
  /** Versatz, um den das ruhige Bild gegen das eben gezeichnete steht (UV). 0, solange dieses gilt */
  readonly shift = uniform(new Vector2());
  private now = createTarget();
  private before = createTarget();
  private readonly material = new NodeMaterial();
  private readonly jitter = uniform(new Vector2());
  private readonly known = uniform(0);
  private readonly last: TextureNode;
  private readonly age: TextureNode;
  private readonly pose = new Float64Array(18);
  private readonly picture: TextureNode;
  private readonly motion: TextureNode;

  /** `raw`: das gezeichnete Spiegelbild. `cap`: heller zählt kein Punkt. `mips`: wie es verkleinert wird */
  constructor(raw: RenderTarget, cap: number, mips: object) {
    const picture = this.picture = texture(raw.texture) as TextureNode, motion = this.motion = texture(raw.texture) as TextureNode;
    for (const t of [this.now, this.before]) { Object.assign(t.textures[0]!, mips); t.textures[1]!.minFilter = t.textures[1]!.magFilter = LinearFilter; }
    this.last = texture(this.before.textures[0]!) as TextureNode;
    this.age = texture(this.before.textures[1]!) as TextureNode;
    this.material.name = "Bodenruhe";
    const count = property("float") as unknown as F & { assign(v: F): void };
    const mean = Fn(() => {
      const size = vec2(picture.size(int(0) as never) as never).toVar() as V2, pixel = ivec2(screenCoordinate.xy);
      // Der nächste Messpunkt des versetzten Bildes und sein Abstand zur Mitte dieses Bildpunkts
      const at = screenUV.add(this.jitter).mul(size).toVar() as V2, texel = at.floor().toVar() as V2, off = texel.add(0.5).sub(at).toVar();
      const fresh = picture.load(ivec2(texel.clamp(vec2(0), size.sub(1)))).toVar() as V4;
      const tame = vec4(fresh.rgb.mul(float(cap).div(luminance(fresh.rgb).max(1e-4)).min(1)), fresh.a).toVar();
      const speed = float(0).toVar();
      for (const [x, y] of [[0, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]] as const) speed.assign(max(speed, abs(motion.load(ivec2(texel.add(vec2(x, y).mul(NEAR)).clamp(vec2(0), size.sub(1)))).xy.mul(size).mul(0.5)).length()));
      const past = select(speed.greaterThan(MOVES), float(0), this.age.load(pixel).x.mul(this.known)).toVar() as F;
      const weight = off.dot(off).mul(-STEEP).exp().toVar() as F, all = past.add(weight).toVar();
      count.assign(all.min(FRAMES) as F);
      return this.last.load(pixel).mul(past).add(tame.mul(weight)).div(all);
    })() as unknown as V4;
    this.material.fragmentNode = outputStruct(mean, vec4(count, 0, 0, 1)) as unknown as V4;
  }

  /** Steht die Kamera seit dem vorigen Bild? Der Versatz der Kantenglättung zählt nicht. */
  private rests({ matrixWorld, projectionMatrix }: PerspectiveCamera): boolean {
    const here = [...matrixWorld.elements, projectionMatrix.elements[0]!, projectionMatrix.elements[5]!], same = here.every((e, i) => Math.abs(e - this.pose[i]!) < RESTS);
    this.pose.set(here);
    return same;
  }

  /** Voriges Bild vergessen, nach einem Schnitt oder solange der Boden nicht zu sehen ist */
  forget(): void { this.known.value = 0; }

  /** Ergebnis: das Bild, das der Boden zeigt. `eye`: Projektion des gespiegelten Auges, `offset`: wie weit dessen Bild gegen den Hauptpass steht. `raw`: das eben gezeichnete, `motion`: seine Bewegung */
  update(renderer: WebGPURenderer, camera: PerspectiveCamera, eye: Matrix4, offset: Vector2, raw: RenderTarget, motion: RenderTarget["texture"], warm: boolean): RenderTarget["texture"] {
    this.shift.value.set(0, 0);
    if (isUnseen()) return raw.texture;
    if (!this.rests(camera) && !warm) { this.forget(); return raw.texture; }
    const { width, height } = raw, [x, y] = [eye.elements[8]! / 2, eye.elements[9]! / 2];
    if (this.now.width !== width || this.now.height !== height) { this.now.setSize(width, height); this.before.setSize(width, height); this.forget(); }
    [this.now, this.before] = [this.before, this.now];
    this.last.value = this.before.textures[0]!; this.age.value = this.before.textures[1]!;
    this.picture.value = raw.texture; this.motion.value = motion;
    this.jitter.value.set(-x, y);
    saved = RendererUtils.resetRendererState(renderer, saved);
    quad.material = this.material; quad.name = "Bodenruhe";
    renderer.setRenderTarget(this.now);
    quad.render(renderer);
    RendererUtils.restoreRendererState(renderer, saved);
    this.known.value = 1;
    const e = camera.projectionMatrix.elements;
    this.shift.value.set(-e[8]! / 2 - offset.x, -e[9]! / 2 - offset.y);
    return this.now.textures[0]!;
  }

  dispose(): void { this.now.dispose(); this.before.dispose(); this.material.dispose(); }
}
