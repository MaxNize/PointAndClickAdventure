// Fassung eines Materials, die sich auflöst. Eine Front läuft über die Ruhelage: Weit vor ihr wird der Stoff stumpf, dann reißt er
// in Platten, an ihr bricht er weg, dahinter fehlen die Bildpunkte (`maskNode`, harte Kante, kein Raster). Es leuchtet nichts.
// Gerechnet wird im Bildpunkt aus `positionGeometry`. Bei Figuren ist das die Bindehaltung, deshalb klebt der Bruch auch an einer
// bewegten Figur. Diesen Wert führen schon die Muster (surface.ts: `place`), es kommt weder ein Attribut noch ein Varying dazu.
import { BackSide, Color, FrontSide, DoubleSide, Matrix4, Vector4, Vector3, type MRTNode, type Node, type NodeMaterial, type Object3D } from "three/webgpu";
import { abs, float, floor, Fn, fract, frontFacing, If, luminance, Loop, max, min, mix, mrt, normalView, positionGeometry, screenCoordinate, select, sin, smoothstep, uniform, vec2, vec3, vec4, velocity } from "three/tsl";
import type { SurfaceNodes } from "./change.ts";
import { ORIGINS } from "./changeState.ts";
import { FRONT_MARK, frontAt, readDissolve, type DissolveRun } from "./dissolveState.ts";
import { footprint, lookup } from "./filter.ts";
import { noiseTextures } from "./noise.ts";
import type { RoomMaterial } from "./roomMaterial.ts";
import { blend, skew, type F, type V3, type V4 } from "./surface.ts";

type Update = { object: Object3D | null };
type Var = Node<"vec3"> & { assign(n: unknown): void };
const run4 = (read: (run: DissolveRun, to: Vector4, arm: boolean) => void) => uniform(new Vector4()).onObjectUpdate(({ object }: Update, self: { value: Vector4 }) => { const { run, arm } = readDissolve(object); read(run, self.value, arm); }) as unknown as V4;
const tone = (read: (run: DissolveRun) => Color) => uniform(new Color()).onObjectUpdate(({ object }: Update, self: { value: Color }) => { self.value.copy(read(readDissolve(object).run)); }) as unknown as V3;

/** Fehlt der Bildpunkt? `ahead`: So weit steht die Front hinter ihm (m), schon ausgefranst. */
export const goneAt = (ahead: F, any: F, all: F): Node<"bool"> => select(all.greaterThan(0.5), float(1), select(any.greaterThan(0.5), ahead, float(-1))).greaterThan(0) as unknown as Node<"bool">;
/** Bleibt der Bildpunkt beim Ausblenden? Dasselbe Raster wie in screened.ts: Ein Material hat nur eine Maske, deshalb steckt beides darin. */
export const staysAt = (pixel: Node<"vec2">, fade: F): Node<"bool"> => fract(float(52.9829189).mul(fract(pixel.dot(vec2(0.06711056, 0.00583715))))).lessThan(fade) as unknown as Node<"bool">;
/** Wie müde der Stoff ist, 0 bis 1: beginnt weit vor der Front und ist an ihr fertig */
export const tiredAt = (ahead: F, reach: F): F => smoothstep(reach.negate(), reach.mul(-0.15), ahead) as F;

/** So viele Schritte weit reicht die Marke der Front: Die Bilder kommen nicht gleichmäßig. Dazu `SEAM` Bildpunkte, denn uncovered.ts nimmt die nächste Fläche daneben. */
const STEPS = 3, SEAM = 2;
/** Marke für die Kantenglättung: Was gleich fehlt, solange die Front läuft. Sonst 1, die Deckkraft. `stride`: ihr letzter Schritt (m), `pixel`: ein Bildpunkt (m) */
export const markAt = (ahead: F, stride: F, pixel: F): F => select(stride.greaterThan(0), select(ahead.greaterThan(stride.mul(STEPS).add(pixel.mul(SEAM)).negate()), float(FRONT_MARK), float(1)), float(1)) as unknown as F;

/** Weg eines Orts in Ruhe, dieselbe Rechnung wie `wayOf`. `tip.w`: 1 für einen Arm, sonst 0 */
export function wayAt(at: V3, { axis, tip, up, origins }: { axis: V4; tip: V4; up: V4; origins: readonly V3[] }): F {
  const line = at.dot(axis.xyz).add(axis.w).add(up.w) as F, arm = vec3(abs(at.x), at.y, at.z).sub(tip.xyz).dot(up.xyz) as F, points = origins.map((o) => at.distance(o) as F).reduce((a, b) => min(a, b) as F);
  return select(axis.xyz.dot(axis.xyz).greaterThan(0.5), select(tip.w.greaterThan(0.5), min(line, arm), line), points) as F;
}

const dice = (cell: V3): V3 => fract(sin(vec3(cell.dot(vec3(127.1, 311.7, 74.7)), cell.dot(vec3(269.5, 183.3, 246.1)), cell.dot(vec3(113.5, 271.9, 124.6)))).mul(43758.5453)) as V3;
/** Zerlegt den Raum in Platten. xyz: Mitte der Platte, zu der `p` gehört, w: Abstand zu ihrem Rand, beides in Zellen. Acht Nachbarn genügen, weil die Mitten nur halb wandern. */
const plates = Fn(([p]: [V3]) => {
  const base = floor(p.sub(0.5)).toVar(), first = float(9).toVar(), second = float(9).toVar(), centre = vec3(0).toVar();
  Loop({ start: 0, end: 8, type: "int", condition: "<" }, ({ i }) => {
    const cell = base.add(vec3(float(i.mod(2)), float(i.div(2).mod(2)), float(i.div(4)))).toVar(), at = cell.add(0.5).add(dice(cell as V3).sub(0.5).mul(0.62)).toVar(), d = at.distance(p).toVar();
    If(d.lessThan(first), () => { second.assign(first); first.assign(d); centre.assign(at); }).ElseIf(d.lessThan(second), () => { second.assign(d); });
  });
  return vec4(centre, second.sub(first).mul(0.5));
}) as unknown as (p: V3) => V4;

export type Crumbled = SurfaceNodes & { maskNode: Node<"bool">; /** 1, sobald die Front läuft */ any: F; /** Wie müde der Stoff ist */ tired: F; /** 1 im Riss und am Bruch */ broken: F; /** Farbe der hohlen Innenseite */ inside: V3; dust: V3; /** Marke für die Kantenglättung */ mark: F };

export function crumbling(old: SurfaceNodes): Crumbled {
  const toRest = uniform(new Matrix4()).onObjectUpdate(({ object }: Update, self: { value: Matrix4 }) => { self.value.copy(readDissolve(object).toRest); }) as unknown as Node<"mat4">;
  const front = run4((r, to) => { const f = frontAt(r); to.set(f.line, f.any, f.all, r.look.cracks.ahead); }), shape = run4(({ look: { cracks, edge } }, to) => { to.set(cracks.scale, edge.width, edge.ragged, edge.plates); }), axis = run4((r, to) => { to.copy(r.axis); }), tip = run4((r, to, arm) => { const { x, y, z } = r.limb.tip; to.set(x, y, z, arm ? 1 : 0); }), up = run4((r, to) => { to.copy(r.limb.up); });
  const origins = Array.from({ length: ORIGINS }, (_, i) => uniform(new Vector3()).onObjectUpdate(({ object }: Update, self: { value: Vector3 }) => { self.value.copy(readDissolve(object).run.origins[i]!); }) as unknown as V3), fade = uniform(1).onObjectUpdate(({ object }: Update) => readDissolve(object).run.fade) as unknown as F, stride = uniform(0).onObjectUpdate(({ object }: Update) => readDissolve(object).stride) as unknown as F, dust = tone((r) => r.color), dark = tone((r) => r.dark);
  const wayTo = (at: V3): F => wayAt(at, { axis, tip, up, origins });

  const at = toRest.mul(vec4(positionGeometry, 1)).xyz.toVar() as unknown as V3, scale = shape.x;
  // Gebogene Ränder: Gerade Schnitte sähen nach Kristall aus, nicht nach Lehm.
  const spots = lookup(noiseTextures().detail, skew(at.mul(scale.mul(0.35)) as V3)).toVar(), fine = lookup(noiseTextures().detail, skew(at.mul(scale.mul(1.9)) as V3)).toVar();
  const cell = plates(at.mul(scale).add(spots.xyz.sub(0.5).mul(1.3)).add(fine.xyz.sub(0.5).mul(0.35)) as V3).toVar(), own = dice(floor(cell.xyz.mul(16)) as V3).x as F;
  const centre = at.add(cell.xyz.sub(at.mul(scale).add(spots.xyz.sub(0.5).mul(1.3))).div(scale)) as V3;
  const torn = mix(spots.x.mul(0.6).add(fine.z.mul(0.4)).sub(0.5).mul(2.4), own.sub(0.5).mul(2), shape.w).clamp(-1, 1) as F;
  // Bei Schollen zählt die Mitte der Platte: Sie geht als Ganzes. Am Rand bröckelt sie dabei zuerst.
  const plain = front.x.sub(wayTo(at)).toVar() as F, ahead = mix(plain, front.x.sub(wayTo(centre)), shape.w).add(torn.mul(shape.z)).toVar() as F;
  // Der Riss öffnet sich: haarfein weit vorn, breit kurz vor dem Bruch, nie schmaler als ein Bildpunkt, sonst flimmert er.
  const near = smoothstep(front.w.mul(-0.75), 0, ahead).toVar() as F, rim = cell.w.div(scale) as F, pixel = footprint.mul(0.9) as F;
  const open = near.mul(near).mul(mix(0.05, 0.2, shape.w)).div(scale) as F, wide = max(open, pixel) as F;
  const crack = smoothstep(wide.mul(1.6), wide.mul(0.5), rim).mul(open.div(wide).clamp(0, 1).pow(0.6)).mul(near).mul(front.y).toVar() as F;
  // Breite Risse klaffen: Dort sieht man ins hohle Innere
  const gapes = open.greaterThan(pixel.mul(1.5)).and(near.greaterThan(0.55)), lost = max(ahead, select(gapes, open.mul(0.7).sub(rim), float(-1))) as F;
  const tired = tiredAt(plain, front.w).mul(front.y).toVar() as F, bruise = smoothstep(shape.y.negate(), 0, ahead).mul(front.y) as F, broken = max(crack, bruise.mul(0.55)).toVar() as F;
  const dull = blend(vec3(luminance(old.color)) as V3, dust, 0.45);
  return {
    maskNode: goneAt(lost, front.y as F, front.z as F).not().and(staysAt(screenCoordinate.xy as never, fade)) as unknown as Node<"bool">, any: front.y as F, tired, broken, dust, mark: markAt(ahead, stride, footprint), inside: dark.mul(fine.w.mul(0.5).add(0.6)) as V3,
    color: blend(blend(old.color, dull, tired.mul(0.8) as F), dark, broken), rough: mix(old.rough, 1, max(tired.mul(0.85), broken)) as F, metal: old.metal.mul(tired.oneMinus()) as F,
    normal: old.normal, emissive: old.emissive ? (old.emissive.mul(tired.oneMinus()) as V3) : null, ao: old.ao, tone: old.tone,
  };
}

type Finish = { finish(b: { context: { outgoingLight: Var; irradiance: V3 } }): void };
/** Letzte Schicht über der fertigen Lichtantwort. Der feine Lichtrand dunkler Figuren entsteht erst dort, also muss er auch dort erlöschen. `hollow`: Rückseiten sind das Innere einer Hülle. Dünner Stoff mit zwei Seiten hat keins, er wird auf beiden gleich müde. */
function weary(model: object, { tired, broken, inside, dust }: Crumbled, hollow: boolean): void {
  const m = model as Finish, finish = m.finish.bind(m);
  m.finish = (b) => {
    finish(b);
    const { outgoingLight, irradiance } = b.context, light = irradiance.div(Math.PI) as V3, bright = luminance(outgoingLight);
    // Staubig heißt: weniger Glanz und Farbe, dafür trockenes Grau aus dem Raumlicht. In den Rissen bleibt es dunkel.
    const matt = mix(outgoingLight, dust.mul(bright.min(0.6)).mul(1.1).add(dust.mul(light).mul(1.5)), tired.mul(0.85));
    const worn = mix(matt, inside.mul(light), broken);
    outgoingLight.assign(hollow ? select(frontFacing, worn, inside.mul(light).mul(0.8)) : worn);
  };
}

const GLOWS = /^(glas|leuchten|schnitt|wasser|himmel|bild)/;
/** Was ein Material zeichnet, mit Vorgaben für alles, was es offen lässt */
function drawn({ colorNode, roughnessNode, metalnessNode, emissiveNode }: RoomMaterial): SurfaceNodes {
  const one = float(1) as F;
  return { color: (colorNode ?? vec3(0.2)) as V3, rough: (roughnessNode ?? one) as F, metal: (metalnessNode ?? float(0)) as F, normal: normalView as V3, emissive: (emissiveNode ?? null) as V3 | null, ao: one, tone: one };
}
/** Wie ein Material vor der Fassung war: seine letzte Schicht, und ob es nur außen zeichnet. Der Schalter „Samt“ (library.ts) rechnet dieselbe Fassung noch einmal, dann zählt das hier. */
const before = new WeakMap<NodeMaterial, { top?: RoomMaterial["top"]; hollow: boolean }>();
/** Schreibt zusätzlich in Ziele des Hauptpasses, was das Material dort schon schreibt, bleibt */
export const alsoWrites = (m: NodeMaterial, targets: MRTNode): void => { m.mrtNode = m.mrtNode?.merge(targets) ?? targets; };
/** Meldet der Kantenglättung die Front. Durchsichtiges schreibt keine Tiefe, von ihm bleibt ihr nichts. */
const tell = (m: NodeMaterial, mark: F): void => { if (!m.transparent) alsoWrites(m, mrt({ velocity: vec4(velocity.xy, 0, mark) })); };
/** Macht aus einem frischen Material seine Fassung zum Auflösen. Glas und Leuchtendes bekommen nur die Maske, es verlischt an der Kante. */
export function dissolving(m: NodeMaterial): NodeMaterial {
  const own = m as RoomMaterial, next = crumbling(drawn(own)), first = before.get(m) ?? { top: own.top, hollow: m.side === FrontSide };
  before.set(m, first);
  m.maskNode = next.maskNode as never;
  if ("sheenNode" in m && m.sheenNode) m.sheenNode = (m.sheenNode as V3).mul(next.tired.oneMinus());
  m.name = `${m.name}-aufloesen`;
  tell(m, next.mark);
  if (GLOWS.test(m.name)) { if (own.emissiveNode) own.emissiveNode = next.emissive; return m; }
  if (own.colorNode) Object.assign(own, { colorNode: next.color, roughnessNode: next.rough, metalnessNode: next.metal, emissiveNode: next.emissive });
  if ("top" in own) own.top = (model) => { first.top?.(model); weary(model, next, first.hollow); };
  // Die hohle Hülle zeigt ihre Innenseite. Der Schatten bleibt, wie er war: three nähme sonst auch für ihn beide Seiten, das gäbe Streifen.
  // Vor dem Lauf fehlt sie wie bisher, sonst sähe man durch Saum und Ärmel schon vorher hinein. Der Schatten zeichnet Rückseiten, also gilt das nur im Bild.
  if (first.hollow) { m.side = DoubleSide; m.shadowSide ??= BackSide; m.maskShadowNode = next.maskNode as never; m.maskNode = next.maskNode.and(frontFacing.or(next.any.greaterThan(0.5))) as never; }
  return m;
}
