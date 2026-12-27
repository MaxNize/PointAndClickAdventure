// Rückwurf vom hellen Boden auf die Hände an der Box (FA-E-41). Im Gegenlicht wären sie in der Nahaufnahme schwarz. Er hängt allein
// an der fertigen Kamera, nicht an einer Szene oder Uhr: Er kommt und geht mit ihr, auch nach schnellen Klicks, Überspringen und Laden.
// Geliehen sind Lampen, die der Vorplatz ohnehin rechnet, deshalb gibt es kein neues Programm und keinen neuen Schatten.
import { Color, MathUtils, Vector3, type DirectionalLight, type Light, type PerspectiveCamera, type SpotLight } from "three/webgpu";
import { smooth } from "./plan.ts";
import { BOUNCE } from "./tones.ts";

type Eye = Pick<PerspectiveCamera, "position" | "fov">;
type Lamp = SpotLight | DirectionalLight;
type Loan = { /** Ort und Ziel, von `PLACE` aus (m) */ from: readonly [number, number, number]; aim: readonly [number, number, number]; color: number; intensity: number; /** nur Kegel: halber Öffnungswinkel in Grad, weicher Rand, Reichweite */ angle?: number; soft?: number; range?: number };

/** Hier wechselt die Box die Hände. Das Licht steht fest wie der Boden, von dem es kommt, die Hände gehen darin um. */
export const PLACE = new Vector3(2.76, 0.97, 2.2);
/** So viele Meter zeigt das Bild dort von oben nach unten: ab `none` nichts, bis `full` ganz. Die Nahaufnahme zeigt 0,34, die nächste andere Ansicht 0,78. */
export const CLOSE = { full: 0.36, none: 0.76 } as const;
/** Fast von unten und nah: So bleibt oben Schatten, zwischen den Fingern auch, und auf Ärmel und Gesicht kommt kaum etwas an. Der Kegel
 *  endet vor dem Kolben am Gürtel, sonst sitzt ein heller Fleck auf dem Glas, und das Grün wird gelb. */
const HANDS: Loan = { from: [0.08, -0.47, 0.22], aim: [-0.02, 0.02, 0.02], color: BOUNCE, intensity: 7.5, angle: 29, soft: 0.35, range: 1.6 };
/** Dasselbe für die Box. Sie gehört zum Raum und sieht die Lampen der Figuren nicht, deshalb dreht sich dessen Fülllicht. */
const BOX: Loan = { from: [-3, -8, 14], aim: [0, 0, 0], color: BOUNCE, intensity: 0.9 };

const step = new Vector3(), tint = new Color();
/** 0: weit weg, 1: Nahaufnahme */
export const closeness = ({ position, fov }: Eye): number => 1 - smooth(CLOSE.full, CLOSE.none, 2 * position.distanceTo(PLACE) * Math.tan((fov * MathUtils.DEG2RAD) / 2));

/** Stellt eine Lampe um, bei `share` 1 ganz, und gibt zurück, was das wieder aufhebt. */
function lend(lamp: Lamp, share: number, { from, aim, color, intensity, angle, soft, range }: Loan): () => void {
  const cone = (lamp as SpotLight).isSpotLight ? (lamp as SpotLight) : undefined, dark = lamp.intensity <= 0, k = dark ? 1 : share;
  const old = { position: lamp.position.clone(), target: lamp.target.position.clone(), color: lamp.color.clone(), intensity: lamp.intensity, cone: cone && { angle: cone.angle, penumbra: cone.penumbra, distance: cone.distance, decay: cone.decay } };
  // Eine dunkle Lampe geht dort an, wo sie gebraucht wird. Eine, die schon leuchtet, wandert dorthin.
  lamp.position.lerp(step.set(...from).add(PLACE), k); lamp.target.position.lerp(step.set(...aim).add(PLACE), k); lamp.color.lerp(tint.set(color), k);
  const now = lamp.intensity = MathUtils.lerp(old.intensity, intensity, share);
  if (cone) Object.assign(cone, { angle: (angle ?? 40) * MathUtils.DEG2RAD, penumbra: soft ?? 0.7, distance: range ?? 0, decay: 2 });
  return () => {
    // Inzwischen neu gestellt: Der Platz der Figuren gehört schon einem anderen Raum. Das Fülllicht bekommt nur seine Stärke jedes Bild neu.
    const mine = lamp.intensity === now;
    if (cone && !mine) return;
    if (mine) lamp.intensity = old.intensity;
    lamp.position.copy(old.position); lamp.target.position.copy(old.target); lamp.color.copy(old.color);
    if (cone) Object.assign(cone, old.cone);
  };
}

/** Kurz vor dem Zeichnen, nach `duskOn`. `figures`: Lampen der Figuren, `fill`: Fülllicht des Raums. Zurück kommt, was alles wieder zurückstellt. */
export function bounceOn(camera: Eye, box: { readonly visible: boolean } | undefined, figures: readonly Light[], fill: DirectionalLight): (() => void) | undefined {
  const share = box?.visible ? closeness(camera) : 0;
  if (share <= 0) return undefined;
  const free = figures.find((l): l is SpotLight => (l as SpotLight).isSpotLight === true && !l.castShadow && l.intensity === 0);
  const back = [...(free ? [lend(free, share, HANDS)] : []), lend(fill, share, BOX)];
  return () => { for (const undo of back) undo(); };
}
