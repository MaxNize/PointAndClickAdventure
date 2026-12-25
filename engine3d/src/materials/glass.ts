// Glas und Wasser, die das Bild dahinter brechen (docs/licht-und-bild.md). Alle zusammen lesen eine Kopie des Hauptpasses
// (behind.ts), die vor dem ersten Glas entsteht: Glas hinter Glas sieht sich nicht.
// Gemischt wird vormultipliziert: Wo sich nichts verschiebt (ebene Scheiben), bleibt das Bild dahinter stehen, samt dem Glanz
// der Gläser weiter hinten. Wo es sich verschiebt, ersetzt das gebrochene Bild es.
import { CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Vector2, Vector3, type Object3D } from "three/webgpu";
import { cameraProjectionMatrix, depth, faceDirection, Fn, If, luminance, mix, modelViewMatrix, mrt, normalGeometry, normalView, normalViewGeometry, output, positionGeometry, positionView, positionViewDirection, screenSize, screenUV, smoothstep, step, uniform, vec3, vec4, velocity } from "three/tsl";
import { behind, depthBehind, read } from "./behind.ts";
import { bendOf, middleOf } from "./bend.ts";
import { bulge, depthAt } from "./depthAt.ts";
import type { RoomMaterial } from "./roomMaterial.ts";
import type { F, V2, V3, V4 } from "./surface.ts";
import { refraction } from "./switches.ts";

/** `clear`: was das Glas durchlässt, je Farbe. `film`: Anteil, den Schmutz, Schaum oder Rauch verdeckt. */
export type GlassLook = { clear: V3; film: F; /** Eigenfarbe des Films */ dust: V3 };

/** Was am streifend gesehenen Rand noch durchkommt: Dort ist der Weg durch das Glas am längsten. */
const RIM = vec3(0.42, 0.56, 0.52);

const bend = uniform(new Vector2()).onObjectUpdate(({ object }: { object: Object3D | null }, self: { value: Vector2 }) => { bendOf(object, self.value); }) as unknown as V2;
const middle = uniform(new Vector3()).onObjectUpdate(({ object }: { object: Object3D | null }, self: { value: Vector3 }) => { middleOf(object, self.value); }) as unknown as V3;
/** 1 auf der Außenwand, die zum Betrachter zeigt. Nur sie bricht, sonst überschriebe die Rückwand eines hohlen Glases die vordere. */
const outside = step(0, normalGeometry.dot(positionGeometry.sub(middle))).mul(step(0, faceDirection)) as F;

/** Wie weit die Brechung den Blick verschiebt, in Metern quer zum Blick. */
function aside(): V2 {
  const side = normalView.xy as V2, edge = side.dot(side) as F;
  // Linse: vom Abstand zur Mitte, nicht von der Normalen, sonst verschöbe schon schräges Halten das ganze Bild
  return side.mul(edge).mul(bend.x).add(positionView.sub(modelViewMatrix.mul(vec4(middle, 1)).xyz).xy.mul(bend.y)) as V2;
}
/** Dasselbe auf dem Schirm, 0 bis 1 über das Bild. Zur Mitte des Glases hin, wie bei jeder nach außen gewölbten Fläche. */
function shift(metres: V2): V2 {
  // Größe eines Meters auf dem Schirm, aus der Projektion. Auf dem Schirm zeigt y nach unten.
  const size = cameraProjectionMatrix.mul(vec4(1, -1, 0, 0)) as V4;
  return metres.mul(size.xy).mul(0.5).div(positionView.z.negate().max(0.05)).negate() as V2;
}

/** Tiefe der Glaswand dort, wohin der Blick verschoben wird. Ein rundes Glas wölbt sich zur Mitte hin dem Betrachter entgegen: Mit der Tiefe
 * am Rand verglichen, läge schon der Inhalt „vor dem Glas“. Dann brach der Rand den Trank nicht, und seine Oberfläche hatte dort eine Stufe. */
const wallDepth = (metres: V2): F => depthAt(positionView.add(vec3(metres.negate(), bulge(normalView.xy.dot(normalView.xy).min(1) as F, bend.x as F))) as V3) as unknown as F;

// Feine Ränder ferner Gläser. Das Licht aus dem Fenster steht hinter ihnen und trifft nur den äußersten Rand, aus der Standardansicht
// ein Fünftel eines Bildpunkts. Ob ein Bildpunkt ihn trifft, war Zufall: Der Rand war gestrichelt und gleißte. Hier bleibt er mindestens
// gut einen Bildpunkt breit und wird dafür schwächer, wie Linien und Funken in shard.ts und captureGlow.ts.
/** Halbmesser eines üblichen Gefäßes in Metern, Breite des Rands und Streuung in Bildpunkten, größte Helligkeit bei `coarse` 1. */
const ROUND = 0.04, BAND = 0.5, SPREAD = 0.5, LIMIT = 0.4;
/** Ein Bildpunkt im Verhältnis zum Halbmesser, null auf ebenen Scheiben. Aus dem Abstand, nicht aus Ableitungen: Die springen am Umriss von Dreieck zu Dreieck. */
const coarse = positionView.z.negate().mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.abs().mul(screenSize.y)).div(ROUND).mul(step(1e-5, bend.x.add(bend.y))) as F;
/** Der Blickwinkel im Quadrat wächst vom Umriss nach innen gleichmäßig, das macht ihn zum Maß für den Abstand. */
const band = coarse.mul(2 * BAND).clamp(1e-5, 0.6) as F, inward = (n: V3): F => n.dot(positionViewDirection).max(0).pow(2) as F;
/** Im ganzen Band zeigt die Normale so weit weg wie am Umriss selbst. */
const steadyNormal = (): V3 => {
  const eye = positionViewDirection, side = normalView.sub(eye.mul(normalView.dot(eye))) as V3, toward = inward(normalView as V3).sub(band).div(band.oneMinus()).clamp(0, 1) as F;
  return side.div(side.length().max(1e-4)).mul(toward.oneMinus().sqrt()).add(eye.mul(toward.sqrt())) as V3;
};
/** Rauheit samt dem, was sich innerhalb eines Bildpunkts krümmt. */
const steadyRough = (rough: F): F => {
  const turn = coarse.div(normalView.dot(positionViewDirection).max(coarse.mul(2).sqrt()).max(1e-3)) as F;
  return rough.max(0.045).pow(4).add(turn.mul(SPREAD).pow(2)).pow(0.25).min(1) as F;
};
/** Hellste Stelle des Rands: am Umriss am hellsten, nach innen läuft er aus. So bleibt es eine feine Linie. */
const brightest = (): F => mix(0.12, 1, inward(normalViewGeometry as V3).div(band).oneMinus().clamp(0, 1).pow(2)).mul(LIMIT) as F;
/** Für hohle Gläser jeder Größe. Ebene Scheiben ändern sich nicht. Gibt zurück, was das Glas selbst an Licht zeigt. */
function steadyRim(m: RoomMaterial): V3 {
  m.normalNode = steadyNormal(); m.ownRough = steadyRough(m.roughnessNode as F);
  return output.rgb.div(luminance(output.rgb).mul(coarse).div(brightest()).add(1)) as V3;
}

/** Macht aus dem durchsichtigen Material (Farbe, Deckkraft wie bisher) eines, das bricht, solange `refraction` 1 ist. */
export function refract(m: RoomMaterial, { clear, film, dust }: GlassLook, /** Glas, nicht Wasser */ rim: boolean): void {
  m.colorNode = mix(m.colorNode as V3, dust.mul(film), refraction);
  m.blending = CustomBlending;
  m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; m.blendSrcAlpha = OneFactor; m.blendDstAlpha = OneMinusSrcAlphaFactor;
  const shown = rim ? steadyRim(m) : output.rgb as V3;
  const result = Fn(() => {
    const lit = shown.toVar() as unknown as V3, out = vec4(lit.mul(output.a), output.a).toVar();
    If(refraction.greaterThan(0), () => {
      const metres = aside().toVar() as unknown as V2, by = shift(metres).toVar(), pixels = by.mul(screenSize).length().toVar(), at = screenUV.add(by).clamp(0.001, 0.999).toVar() as unknown as V2;
      // Was dort vor dem Glas steht (Figur, Hand), gehört nicht hinein. Ein Bildpunkt weiter wird mitgeprüft, sonst färbt sein Rand ab.
      const next = by.div(pixels.max(1e-3)).mul(1.5) as unknown as V2, nearest = read(depthBehind, at).r.min(read(depthBehind, at.add(next) as V2).r);
      const wall = rim ? wallDepth(metres) : depth as unknown as F, share = smoothstep(0.75, 2, pixels).mul(step(wall, nearest)).mul(outside).toVar();
      // Am Rand sieht man durch mehr Glas und spiegelt mehr
      const graze = normalView.dot(positionViewDirection).clamp(0, 1).oneMinus().pow(4) as F, through = clear.mul(mix(vec3(1), clear.mul(RIM), graze)).mul(film.oneMinus()).toVar() as unknown as V3;
      const bent = read(behind, at).rgb.mul(through) as V3, veil = luminance(through).oneMinus() as F;
      out.assign(vec4(lit.add(bent.mul(share)), mix(veil, 1, share)));
    });
    return out;
  });
  m.outputNode = result();
  // Normale: die der Fläche dahinter bleibt stehen, denn die Tiefe dort ist auch die ihre. Bewegung: vom Glas nur, wo es das Bild ersetzt.
  const own = mix(1, output.a, refraction) as F;
  m.mrtNode = mrt({ normal: vec4(0), velocity: vec4(velocity.mul(own), 0, own) });
}
