// Oberfläche der neuen dunklen Figur: Grundton, Glanz und feine Struktur je Stofffamilie. Die Struktur ist
// dieselbe wie bei der farbigen Figur (recipes-figur.ts), sie kommt aus der UV in Metern und verschwindet mit der Entfernung.
import { attribute, float, Fn, hash, luminance, mix, select, smoothstep, sRGBTransferEOTF, uv, varying, vec2, vec3, vec4 } from "three/tsl";
import type { Look } from "./recipes.ts";
import { FABRIC, LIGHT, WEARS } from "./fabrics.ts";
import { blend, featureSize, place, relief, sharp, tilt, tiltUv, type F, type Surface, type V2, type V3, type V4 } from "./surface.ts";
import type { FigureColorName } from "./names.ts";

/** Der neue Stoff für Netze mit Stofffamilie, sonst das bisherige Aussehen. `select` wird zum Zweig im Shader, gerechnet wird nur einer. */
export const worn = <T extends F | V3>(fresh: T, old: T): T => select(WEARS, fresh as V3, old as V3) as unknown as T;
export const either = (fresh: Look, old: Look): Look => ({
  ...old, color: worn(fresh.color, old.color), rough: worn(fresh.rough, old.rough), ...(fresh.weave ? { weave: fresh.weave } : {}),
  ...(fresh.metal && old.metal ? { metal: worn(fresh.metal, old.metal) } : {}), ...(fresh.normal && old.normal ? { normal: worn(fresh.normal, old.normal) } : {}),
  ...(fresh.emissive && old.emissive ? { emissive: worn(fresh.emissive, old.emissive) } : {}),
});

export type Woven = { /** Tönung um 1 */ shade: V3; slope?: V2 | undefined; grain: V4 };

/** Zweite UV: x Abrieb an der Kante (Haar: 0 Wurzel, 1 Spitze), y Kennzahl der Strähne oder des Stücks, 0 bis 1 */
export const second = varying((Fn((builder) => ((builder as unknown as { hasGeometryAttribute(name: string): boolean }).hasGeometryAttribute("uv1") ? attribute<"vec2">("uv1", "vec2") : vec2(0, 0.5))) as unknown as () => V2)()) as V2;

const vertexColor = attribute<"vec4">("color", "vec4");
/** Farbe der farbigen Fassung (linear) und gemalte Verdeckung. Zusammen in einem Wert: WebGPU lässt höchstens 16 vom Netz zum Bildpunkt, `figur-haar` lag mit getrennten bei 17. */
export const coat = varying(vec4(sRGBTransferEOTF(vertexColor.rgb) as V3, vertexColor.a)) as V4;
/** Farbton des Modells ohne seine Helligkeit */
const hueOf = (paint: V3): V3 => paint.div(luminance(paint).max(0.004)) as V3;
/** Grundton der Familie mit einem Hauch dieses Farbtons, gleich dunkel */
const toned = (hue: V3): V3 => mix(FABRIC.color, hue.mul(luminance(FABRIC.color)), LIGHT.hue) as V3;

const hair = ({ shade, grain }: Woven, ao: F): Look => {
  const near = sharp(featureSize(19)), id = second.y as F, tone = mix(0.86, 1.14, hash(id.mul(97).floor())) as F;
  const strand = grain.w.sub(0.5).mul(0.9).mul(near).add(id.sub(0.5).mul(0.7)).clamp(-1, 1) as F;
  // Der Grundton bleibt so dunkel wie Tuch, Glanzband und Gegenlicht nehmen die Haarfarbe an
  const hue = hueOf(coat.rgb as V3).toVar() as unknown as V3, tint = mix(vec3(1), hue, 0.36).mul(FABRIC.sheen) as V3, color = toned(hue).mul(shade).mul(tone).mul(smoothstep(-0.1, 0.55, second.x).mul(0.45).add(0.65)).toVar() as unknown as V3;
  // `wear` ist im Haar der Anteil heller Strähnen: Jede sechste fängt mehr Licht, die Bahnen darunter bleiben dunkel
  const streak = smoothstep(0.8, 0.94, hash(id.mul(53).add(7).floor())).mul(FABRIC.wear) as F;
  return {
    color: color.mul(streak.mul(1.6).add(1)) as V3, rough: FABRIC.rough, metal: float(0) as F,
    normal: tiltUv(vec2(0, grain.y.mul(0.55).mul(near).mul(FABRIC.relief)) as V2, uv() as V2), weave: { ao, color, tint, strand, open: smoothstep(0, 0.35, second.x) as F, stray: hash(id.mul(131).floor()).pow(2.2).mul(0.95).add(0.05) as F, streak: streak.mul(1.8).add(1) as F },
  };
};

/** Leder, Tuch, Haut: Abrieb macht Kanten heller und glatter, Vertiefungen des Musters stumpf. */
const surface = (name: FigureColorName, { shade, slope, grain }: Woven, ao: F): Look => {
  const leather = name === "figur-leder", worn = smoothstep(0.25, 0.85, (second.x as F).add(grain.w.sub(0.5).mul(0.9))).mul(FABRIC.wear) as F, uneven = grain.w.sub(0.5) as F;
  const paint = coat.rgb.toVar() as unknown as V3, light = mix(0.8, 1.25, smoothstep(0.03, 0.5, luminance(paint))) as F, base = toned(hueOf(paint)).toVar() as unknown as V3;
  const color = blend(base.mul(shade).mul(light) as V3, base.mul(3.2) as V3, worn.mul(0.8) as F).toVar() as unknown as V3;
  return {
    color, metal: FABRIC.metal,
    rough: FABRIC.rough.sub(worn.mul(0.14)).add(leather ? uneven.mul(-0.2) : uneven.mul(0.12)).clamp(0.12, 1) as F,
    normal: slope ? tiltUv(slope.mul(FABRIC.relief) as V2, uv() as V2) : tilt(grain.xyz.mul(0.05).mul(FABRIC.relief) as V3), weave: { ao, color },
  };
};
export const darkFabric = (name: FigureColorName, woven: Woven, ao: F): Look => (name === "figur-haar" ? hair(woven, ao) : surface(name, woven, ao));

/** `figur` und `figur-hell`: ohne UV, Struktur aus der Lage auf dem Körper. Vertexfarbe wie überall: Verdeckung, Abrieb, Schmutz, Tönung. */
export const plainFabric = ({ ao, wear, tone }: Surface): Look => {
  const grain = relief(place.mul(22) as V3), near = sharp(featureSize(22)), worn = smoothstep(0.2, 0.7, wear.add(grain.w.sub(0.5).mul(0.7))).mul(FABRIC.wear) as F;
  const color = blend(FABRIC.color, FABRIC.color.mul(FABRIC.metal.mul(0.6).add(1.6)) as V3, worn).mul(grain.w.sub(0.5).mul(near).mul(0.4).add(1)).mul(tone).toVar() as unknown as V3;
  return {
    color, metal: FABRIC.metal,
    rough: FABRIC.rough.sub(worn.mul(0.12)).add(grain.w.sub(0.5).mul(0.24)).clamp(0.1, 1) as F, normal: tilt(grain.xyz.mul(0.1).mul(near).mul(FABRIC.relief) as V3), weave: { ao, color },
  };
};
