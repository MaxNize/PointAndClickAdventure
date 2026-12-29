// Seelenfarben der neuen Figuren. Sie sind Handlung und dürfen nicht nach dem Raum aussehen: Reginas Silber
// bleibt Silber, auch unter der Abendlampe. Dafür nimmt Leuchtendes kein Raumlicht an, und seine Farbe wird vorab gegen den
// Farbton der Bildstimmung gerechnet. Die Bildkette selbst bleibt, wie sie ist.
import { Vector3 } from "three/webgpu";
import { float, normalView, positionViewDirection, uniform, vec3 } from "three/tsl";
import type { Look } from "./recipes.ts";
import { second } from "./recipes-stoff.ts";
import type { F, V3 } from "./surface.ts";

type Rgb = readonly [number, number, number];
/** Der Teil der Bildstimmung, der färbt (render/grade.ts) */
export type Tinting = { tint: Rgb; shadows: Rgb; lights: Rgb };
/** Grau, um das die Bildstimmung Schatten und Lichter trennt, und die Helligkeit, in der Augen und Sterne liegen */
const GREY = 0.18, LEVEL = 0.6, MOST = 2.2;

/** Gegenfarbe zur Stimmung, gleich hell. Neutral ist genau 1. */
export function against({ tint, shadows, lights }: Tinting): Rgb {
  const w = LEVEL / (LEVEL + GREY), back = tint.map((t, i) => 1 / Math.max(0.05, t * (shadows[i]! * (1 - w) + lights[i]! * w))) as [number, number, number], bright = back[0] * 0.2126 + back[1] * 0.7152 + back[2] * 0.0722;
  return back.map((v) => Math.min(MOST, v / bright)) as unknown as Rgb;
}

const held = uniform(new Vector3(1, 1, 1));
/** Faktor je Farbkanal für alles, was seinen Ton behält */
export const SOUL_HOLD = held as unknown as V3;
/** Einmal je Bild mit der geltenden Stimmung */
export const holdSoul = (mood: Tinting): void => { held.value.set(...against(mood)); };

/** Leuchtendes in eigener Farbe: innen heller als am Rand, ohne Raumlicht und ohne Glanz. Bis 0,62 lässt die Farbabbildung jeden Ton stehen. `glint`: Anteil des hellen Kerns, bei 0 leuchtet es gleichmäßig matt. x der zweiten UV dämpft, etwa Stiche neben den Sternen einer Borte. */
export const soulGlow = (color: V3, glow: F, glint: F): Look => {
  const core = normalView.dot(positionViewDirection).clamp(0, 1).pow(2) as F;
  return { color: vec3(0) as V3, rough: float(1) as F, emissive: color.pow(vec3(1.35)).mul(SOUL_HOLD).mul(core.mul(0.7).mul(glint).add(0.75)).mul((second.x as F).oneMinus()).mul(glow) as V3 };
};
