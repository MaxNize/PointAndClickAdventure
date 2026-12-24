// Lichtantwort der farbigen Figur (nur Vita). Grund- und Fülllicht der Figuren sind für fast schwarze Körper gemacht: kräftig
// violett, damit sich deren Umriss abhebt. Auf heller Haut und weißer Bluse würde daraus eine violette oder graue Figur.
// Deshalb antwortet sie ruhiger darauf. Am Licht des Raums ändert sich nichts, und dunkel gilt es unverändert.
import { Vector3 } from "three/webgpu";
import { luminance, mix, normalView, uniform, vec3 } from "three/tsl";
import { RoomMaterial } from "./roomMaterial.ts";
import type { F, V3 } from "./surface.ts";

/** Wie weit das zerstreute Licht zu warmem Weiß gleicher Helligkeit wird. 0: Farbe des Raums, 1: nur dessen Helligkeit. */
export const FIGURE_CALM = uniform(0.95);
/** Dasselbe für die Lampen, schwächer: Der Lichtsaum behält seinen Ton, aber oranges Haar bleibt unter violettem Fülllicht orange. */
export const FIGURE_LAMP_CALM = uniform(0.8);
/** So hell wird eine Lampe höchstens. Die Säume der dunklen Figuren brauchen starke Lampen, eine weiße Bluse würde darunter leuchten. */
export const FIGURE_LAMP_MAX = uniform(1.6);
/** Verstärkung des zerstreuten Lichts. Die Farben kommen sonst nicht so hell an, wie sie gemalt sind. */
export const FIGURE_GAIN = uniform(1.3);
/** Bestrahlungsstärke, unter die es nie fällt. Hält Gesicht und Kleid in einem dunklen Raum lesbar, wie der Lichtsaum die anderen. */
export const FIGURE_FILL = uniform(0.34);
/** Warmes Weiß mit Helligkeit 1. So warm, wie die Wände das Licht zurückwerfen, neutrales Weiß sähe zwischen ihnen grau aus. */
export const FIGURE_WARM = uniform(new Vector3(1.5, 0.89, 0.57));
/** Das Mindestlicht kommt von links oben vor der Figur, so behält sie auch dort Form. Richtung im Blickraum. */
const FROM = vec3(-0.36, 0.56, 0.75).normalize();

export class FigureMaterial extends RoomMaterial {
  static override get type() { return "FigureMaterial"; }
  /** 0 farbig, 1 dunkel: Dunkel gilt das Licht unverändert, wie für Lio, Kolben und Hubert. */
  darkNode: F | null = null;

  override answer = (irradiance: V3): V3 => {
    const warm = FIGURE_WARM as unknown as V3, calm = mix(irradiance, warm.mul(luminance(irradiance)), FIGURE_CALM).mul(FIGURE_GAIN) as V3, facing = normalView.dot(FROM).mul(0.5).add(0.5) as F;
    const least = warm.mul(FIGURE_FILL).mul(facing.mul(facing).mul(0.8).add(0.3)) as V3, lit = calm.mul(calm).add(least.mul(least)).sqrt() as V3;
    return this.darkNode ? (mix(lit, irradiance, this.darkNode) as V3) : lit;
  };

  override lampAnswer = (color: V3): V3 => {
    const strength = luminance(color).toVar() as unknown as F, white = (FIGURE_WARM as unknown as V3).mul(strength) as V3, dark = this.darkNode;
    // Eine satt violette Lampe hat wenig Helligkeit und viel Blau, schon ein Rest davon färbte alles. Kein Kanal steigt deshalb weit über das warme Weiß.
    const calm = mix(color, white, FIGURE_LAMP_CALM).min(white.mul(1.4)).div(strength.div(FIGURE_LAMP_MAX).add(1)) as V3;
    return dark ? (mix(calm, color, dark) as V3) : calm;
  };
}
