// Fassung der Figurenmaterialien im Schatten (`library.shaded`, FA-E-96): schwarze Tusche, die am Rand in ziehende Fäden ausläuft.
// Die Figur wird nach allem Undurchsichtigen gezeichnet, liest die Kopie des Bildes hinter ihr (behind.ts) und schreibt weiter Tiefe. So
// sieht man immer nur ihre vorderste Fläche, ohne Raster und ohne Sortieren. Alle Muster hängen an der Figur in Bindehaltung.
import type { Object3D } from "three";
import { MeshBasicNodeMaterial, NoBlending, Vector3, type NodeMaterial } from "three/webgpu";
import { float, luminance, mix, mrt, normalLocal, normalView, output, positionGeometry, positionLocal, positionViewDirection, screenUV, sin, smoothstep, uniform, vec3, vec4, velocity } from "three/tsl";
import { behind, read } from "./behind.ts";
import { alsoWrites } from "./dissolve.ts";
import { isMaterialName } from "./names.ts";
import { createShade, type Shade } from "./shadeState.ts";
import { detail, type F, type V2, type V3, type V4 } from "./surface.ts";

/** Läuft mit der Spielzeit, damit die Tusche bei angehaltenem Spiel steht */
export const SHADE_TIME = uniform(0);

/** Diese Netze behalten ihr Material: Leuchtendes, Glas und was selbst durchsichtig oder nur ein Bild ist */
const BARE = /^(leuchten|glas|schnitt|wasser|himmel|bild)/;
export const isShaded = (name: string): boolean => isMaterialName(name) && !BARE.test(name);
/** Daraus weht Ruß */
export const isSooty = (name: string): boolean => /^figur-(stoff|haar|leder)$|^figur(-hell)?$/.test(name);

type Frame = { object: Object3D | null };
const NONE = createShade(), shadeOf = ({ object }: Frame) => (object?.userData.shade as Shade | undefined) ?? NONE;
const own = (key: "on" | "lift" | "crumble" | "fade" | "height" | "reach") => uniform(NONE[key]).onObjectUpdate((frame: Frame) => shadeOf(frame)[key]) as unknown as F;
const place = (of: (shade: Shade) => Vector3) => uniform(new Vector3()).onObjectUpdate((frame: Frame, self: { value: Vector3 }) => { self.value.copy(of(shadeOf(frame))); }) as unknown as V3;
const on = own("on"), lift = own("lift"), crumble = own("crumble"), fade = own("fade"), height = own("height"), reach = own("reach");
const hands = [place((s) => s.hands[0]), place((s) => s.hands[1])] as const, eyes = place((s) => s.eyes);
const at = positionGeometry as unknown as V3, time = SHADE_TIME as unknown as F;
const facing = () => normalView.dot(positionViewDirection).clamp(0, 1) as F;
/** Muster auf 0 bis 1 gespreizt, das Rauschen selbst liegt eng um 0,5 */
const spread = (x: F): F => smoothstep(0.28, 0.72, x) as F;

/** Wie weit die Tusche an dieser Stelle deckt, und die Bruchkante der Kruste. Aufgetragen wird von den Händen her, Licht nimmt sie weich von oben, Angst bricht sie in Flecken heraus. */
function cover(): { share: F; crust: F } {
  const coarse = detail(at.mul(1.6) as V3).toVar() as unknown as V4, fine = detail(at.mul(9) as V3).toVar() as unknown as V4, ragged = coarse.x.sub(0.5).mul(0.35) as F;
  const far = at.distance(hands[0]).min(at.distance(hands[1])).div(height) as F, down = at.y.div(height).oneMinus() as F;
  const wet = smoothstep(0, 0.25, on.mul(reach.add(0.3)).sub(far).add(ragged.mul(on).mul(on.oneMinus()).mul(4)));
  const lifted = smoothstep(0, 0.35, lift.mul(1.5).sub(down).add(ragged.mul(lift).mul(lift.oneMinus()).mul(4)));
  const chip = spread(fine.x as F).mul(0.3).add(spread(coarse.y as F).mul(0.7)).sub(crumble.mul(1.12)).add(0.06).toVar() as unknown as F;
  const whole = smoothstep(0, 0.03, chip), running = smoothstep(0, 0.05, crumble).mul(smoothstep(0.95, 1, crumble).oneMinus());
  return { share: wet.mul(lifted.oneMinus()).mul(whole).mul(fade).toVar() as unknown as F, crust: whole.mul(smoothstep(0.03, 0.075, chip).oneMinus()).mul(running).mul(fade) as F };
}

/** So viel deckt die Tusche in der Fläche. Vor hellem Grund bleibt damit gut ein Siebtel des Hintergrunds stehen. */
const COVER = 0.8;
const INK = vec3(0.0036, 0.003, 0.0032), SOOT = vec3(0.0032, 0.0026, 0.0028);
const inked = (back: V3): V3 => {
  const flow = detail(at.mul(2.2).add(vec3(0, time.mul(-0.035), time.mul(0.02))) as V3), dense = smoothstep(0.12, 0.62, facing().add(spread(flow.x as F).sub(0.5).mul(0.6)));
  return mix(back.mul(0.75), INK, dense.mul(COVER)) as V3;
};

/** Macht aus einem frischen Material seine Fassung im Schatten. Ohne `userData.shade` am Netz zeichnet sie das gewöhnliche. */
export function shading(m: NodeMaterial): NodeMaterial {
  const { share, crust } = cover(), back = read(behind, screenUV as unknown as V2).rgb as V3, shown = mix(output.rgb, inked(back), share) as V3;
  m.name = `${m.name}-schatten`;
  m.outputNode = vec4(mix(shown, luminance(back).mul(0.7).add(0.02).mul(vec3(1, 0.95, 0.9)), crust.mul(0.6)), 1);
  // Durchsichtig nur für die Reihenfolge. Gemischt wird im Shader: Sonst bliebe im Ziel `normal` die Fläche dahinter stehen, bei der Tiefe
  // der Figur, und Verdeckung und Kontaktschatten rechneten mit zwei verschiedenen Flächen (render/pipeline.ts).
  m.transparent = true; m.depthWrite = true; m.blending = NoBlending;
  return m;
}

/** Ruß um die Figur: dieselbe Form, nach außen und oben gezogen, mit weichen, langsam steigenden Schwaden. Vor den Augen bleibt er weg. */
export function sootMaterial(): NodeMaterial {
  const m = new MeshBasicNodeMaterial(), wave = sin(at.x.mul(19).add(at.y.mul(11)).sub(time.mul(1.1))).mul(sin(at.z.mul(23).sub(at.y.mul(7)).add(time.mul(0.7)))).mul(0.5).add(0.5) as F;
  m.name = "russ";
  m.positionNode = positionLocal.add(normalLocal.mul(wave.mul(0.045).add(0.014))).add(vec3(0, wave.mul(0.03), 0)) as never;
  const smoke = detail(at.mul(1.9).add(vec3(0, time.mul(-0.06), 0)) as V3), { share } = cover();
  const alpha = spread(smoke.x as F).mul(smoothstep(0.05, 0.6, facing())).mul(share).mul(smoothstep(0.05, 0.12, at.distance(eyes))).mul(0.5).toVar() as unknown as F;
  m.colorNode = SOOT; m.opacityNode = alpha;
  alsoWrites(m, mrt({ velocity: vec4(velocity, float(0.6), alpha) }));
  m.transparent = true; m.depthWrite = false;
  return m;
}
