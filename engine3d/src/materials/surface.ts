// Bausteine für die Rezepte in library.ts: Vertexfarbe, Rauschen, Relief, Masken für blanke Kanten und Schmutz.
import type { Node } from "three/webgpu";
import { uniform, Fn, attribute, color, dFdx, dFdy, dot, faceDirection, float, hash, instanceIndex, max, mix, modelViewMatrix, normalView, normalWorld, positionGeometry, positionView, positionViewDirection, smoothstep, vec2, vec3, vec4, varying } from "three/tsl";
import { Color } from "three/webgpu";
import { footprint, lookup, lookupWhere, perAxis, sharpFootprint } from "./filter.ts";
import { NOISE_SIZE, noiseTextures } from "./noise.ts";

export type F = Node<"float">; export type V2 = Node<"vec2">; export type V3 = Node<"vec3">; export type V4 = Node<"vec4">;

/** Regler je Material. Alle ändern sich ohne neues Programm. */
export type Params = { tint: { value: Color }; roughness: { value: number }; wear: { value: number }; dirt: { value: number }; edgeLight: { value: number }; /** Helligkeit unbeleuchteter Materialien (`bild`, `himmel`). */ brightness: { value: number }; /** Farbige Figur: 0 farbig, 1 dunkel wie `figur`. */ dark: { value: number } };
export const createParams = (edgeLight: number) => ({ tint: uniform(new Color(1, 1, 1)), roughness: uniform(1), wear: uniform(1), dirt: uniform(1), edgeLight: uniform(edgeLight), brightness: uniform(1), dark: uniform(0) });
export type ParamNodes = ReturnType<typeof createParams>;

/** Vertexfarbe des Vertrags. Fehlt sie (fremde Geometrie), gilt: frei, neu, sauber, neutral. */
const paintAttribute = Fn((builder) => ((builder as unknown as { hasGeometryAttribute(name: string): boolean }).hasGeometryAttribute("color") ? attribute<"vec4">("color", "vec4") : vec4(1, 0, 0, 0.5))) as unknown as () => V4;

/** Ort auf dem Objekt in Metern. Klebt an bewegten Teilen. Jede Instanz bekommt einen eigenen Ausschnitt. */
export const place: V3 = positionGeometry.add(varying(vec3(hash(instanceIndex), hash(instanceIndex.add(71)), hash(instanceIndex.add(173)))).mul(7)) as V3;

const fade = (pixel: F, size: number): F => smoothstep(0.9, 0.35, pixel.div(size)) as F;
/** 1 nah, 0 wenn Merkmale dieser Größe (m) unter zwei Bildpunkte fallen. Für gerechnete Muster (Sinus, Raster). */
export const visible = (size: number): F => fade(footprint, size);
/** Dasselbe für alles aus `detail` und `relief`. Bei flachem Blick zählt die kurze Seite des Bildpunkts, siehe filter.ts. */
export const sharp = (size: number): F => fade(sharpFootprint, size);
/** Für Korn, das als Farbe oder Neigung geradlinig wirkt: Die Verkleinerungsstufen mitteln es von selbst weg, hier endet nur der Rest unter einem Bildpunkt. */
export const grainy = (size: number): F => smoothstep(1.7, 0.8, sharpFootprint.div(size)) as F;
/** Dasselbe je Achse eines Rasters in Metern, für Fugen. */
export const visibleAlong = (grid: V2, size: number): V2 => { const pixel = perAxis(grid); return smoothstep(0.9, 0.35, pixel.div(max(pixel.x, pixel.y)).mul(footprint).div(size)) as V2; };

const SKEW = vec3(0.31, 0.17, 0.23);
/** Schert den Ort. Eine achsparallele Wand schneidet so immer andere Stellen der Kachel, das Muster wiederholt sich nicht. */
export const skew = (p: V3): V3 => p.add(dot(p, SKEW)) as V3;
/** Rechnet eine Steigung aus einem gescherten Muster zurück auf das Objekt. */
export const unskew = (slope: V3): V3 => slope.add(SKEW.mul(slope.x.add(slope.y).add(slope.z))) as V3;
/** Vier Muster, `scale` = Kacheln je Meter, geschert. */
export const detail = (p: V3): V4 => lookup(noiseTextures().detail, skew(p));
/** xyz Steigung (−1 bis 1), w Höhe. */
export const relief = (p: V3): V4 => { const t = lookup(noiseTextures().relief, p); return vec4(t.xyz.sub(0.5).mul(2), t.w) as V4; };
/** Korn mit `scale` Kacheln je Meter auf großen Flächen. Der Griff kostet nur, wo `weight` über 0 liegt, sonst eben und Höhe 0,5. */
export const grainWhere = (scale: number, weight: F): V4 => { const t = lookupWhere(noiseTextures().relief, skew(place.mul(scale) as V3), scale, weight); return vec4(unskew(t.xyz.sub(0.5).mul(2) as V3), t.w) as V4; };
/** Faser entlang der ersten Achse, `across` Kacheln je Meter quer dazu. Die Stufe zählt quer, dort ist das Muster am feinsten. */
export const fiberWhere = (p: V3, across: number, weight: F): V4 => { const t = lookupWhere(noiseTextures().relief, p, across, weight); return vec4(t.xyz.sub(0.5).mul(2), t.w) as V4; };
export const featureSize = (scale: number): number => 5 / (NOISE_SIZE * scale);

/** Kippt die Normale gegen eine Steigung im Objektraum. */
export const tilt = (slope: V3): V3 => normalView.sub(modelViewMatrix.mul(vec4(slope, 0)).xyz).normalize() as V3;
/** Kippt die Normale gegen eine Steigung in UV-Richtung (Holz, Ziegel), nach Mikkelsen über Bildschirmableitungen. */
export const tiltUv = Fn(([slope, uv]: [V2, V2]) => {
  const sx = dFdx(positionView), sy = dFdy(positionView), r1 = sy.cross(normalView), r2 = normalView.cross(sx), det = sx.dot(r1).mul(faceDirection);
  const grad = det.sign().mul(r1.mul(slope.dot(dFdx(uv))).add(r2.mul(slope.dot(dFdy(uv)))));
  return det.abs().mul(normalView).sub(grad).normalize();
}) as unknown as (slope: V2, uv: V2) => V3;
/** Kippt die Normale nach einer Höhe in Metern, über Bildschirmableitungen wie `tiltUv`. Für Grate und Stufen, deren Steigung kein Muster liefert. */
export const tiltHeight = Fn(([height]: [F]) => {
  const sx = dFdx(positionView), sy = dFdy(positionView), r1 = sy.cross(normalView), r2 = normalView.cross(sx), det = sx.dot(r1).mul(faceDirection);
  return det.abs().mul(normalView).sub(det.sign().mul(r1.mul(dFdx(height)).add(r2.mul(dFdy(height))))).normalize();
}) as unknown as (height: F) => V3;

export type Surface = {
  ao: F; /** Tönung aus A, um 1. */ tone: F; /** Roh aus der Vertexfarbe mal Regler. */ wear: F; dirt: F;
  /** Blanke Stellen, 0 bis 1, mit Ausbrüchen aus dem Muster. */ bare(spots: F): F;
  /** Belag in Vertiefungen und Schmutz, 0 bis 1. */ grime(spots: F): F;
};

export function readSurface(params: ParamNodes): Surface {
  const v = varying(paintAttribute()), ao = v.x as F, wear = v.y.mul(params.wear) as F, dirt = v.z.mul(params.dirt) as F;
  return {
    ao, wear, dirt, tone: v.w.sub(0.502).mul(0.9).add(1) as F,
    bare: (spots) => smoothstep(0.3, 0.62, wear.mul(spots.mul(1.5).add(0.3))) as F,
    grime: (spots) => smoothstep(0.12, 0.8, dirt.add(ao.oneMinus().mul(0.65)).add(spots.sub(0.5).mul(0.5))) as F,
  };
}

/** Vorgabe nach Artstyle, gilt ohne `kante` in der Farbwelt */
export const EDGE = 0xd98a62;
/** Farbe der Lichtkante, eine für alle Materialien. Ein Wechsel braucht kein neues Programm. Gesetzt wird sie nur über `setEdgeColor`. */
export const edgeColor = uniform(new Color(EDGE));
/** Stellt die Lichtkante um: Farbe mal Stärke je Kanal, linear. Ohne Angabe zurück auf die Vorgabe. */
export function setEdgeColor(rgb?: readonly [number, number, number]): void { if (rgb) edgeColor.value.setRGB(...rgb); else edgeColor.value.set(EDGE); }

/** Lichtkante: Saum an Oberseiten, nur dort, wo die Fläche wegkippt. Die Farbe kommt aus der Farbwelt (`kante`). */
export function edgeGlow(params: ParamNodes, ao: F): V3 {
  const rim = float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1)).pow(4);
  return edgeColor.mul(rim).mul(normalWorld.y.mul(0.5).add(0.5)).mul(ao).mul(params.edgeLight) as V3;
}

/** Sichtbare Dunkelheit in Kehlen auch unter direktem Licht. `aoNode` wirkt nur auf das Umgebungslicht. */
export const cavity = (ao: F, depth = 0.5): F => mix(1 - depth, 1, ao) as F;
export const hex = (value: number): V3 => color(value) as unknown as V3;
export const blend = (a: V3, b: V3, t: F | number): V3 => mix(a, b, t) as V3;
export { vec2 };
