// Glas und Wasser, die das Bild dahinter brechen (docs/licht-und-bild.md). Alle zusammen lesen eine Kopie des Hauptpasses
// (behind.ts), die vor dem ersten Glas entsteht: Glas hinter Glas sieht sich nicht.
// Gemischt wird vormultipliziert: Wo sich nichts verschiebt (ebene Scheiben), bleibt das Bild dahinter stehen, samt dem Glanz
// der Gläser weiter hinten. Wo es sich verschiebt, ersetzt das gebrochene Bild es.
import { CustomBlending, OneFactor, OneMinusSrcAlphaFactor, Vector2, Vector3, type NodeMaterial, type Object3D } from "three/webgpu";
import { cameraProjectionMatrix, depth, faceDirection, Fn, If, luminance, mix, modelViewMatrix, mrt, normalGeometry, normalView, output, positionGeometry, positionView, positionViewDirection, screenSize, screenUV, smoothstep, step, uniform, vec3, vec4, velocity } from "three/tsl";
import { behind, depthBehind, read } from "./behind.ts";
import { bendOf, middleOf } from "./bend.ts";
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

/** Verschiebung auf dem Schirm, 0 bis 1 über das Bild. Zur Mitte des Glases hin, wie bei jeder nach außen gewölbten Fläche. */
function shift(): V2 {
  const side = normalView.xy as V2, edge = side.dot(side) as F;
  // Linse: vom Abstand zur Mitte, nicht von der Normalen, sonst verschöbe schon schräges Halten das ganze Bild
  const metres = side.mul(edge).mul(bend.x).add(positionView.sub(modelViewMatrix.mul(vec4(middle, 1)).xyz).xy.mul(bend.y)) as V2;
  // Größe eines Meters auf dem Schirm, aus der Projektion. Auf dem Schirm zeigt y nach unten.
  const size = cameraProjectionMatrix.mul(vec4(1, -1, 0, 0)) as V4;
  return metres.mul(size.xy).mul(0.5).div(positionView.z.negate().max(0.05)).negate() as V2;
}

/** Macht aus dem durchsichtigen Material (Farbe, Deckkraft wie bisher) eines, das bricht, solange `refraction` 1 ist. */
export function refract(m: NodeMaterial, { clear, film, dust }: GlassLook): void {
  m.colorNode = mix(m.colorNode as V3, dust.mul(film), refraction);
  m.blending = CustomBlending;
  m.blendSrc = OneFactor; m.blendDst = OneMinusSrcAlphaFactor; m.blendSrcAlpha = OneFactor; m.blendDstAlpha = OneMinusSrcAlphaFactor;
  const result = Fn(() => {
    const out = vec4(output.rgb.mul(output.a), output.a).toVar();
    If(refraction.greaterThan(0), () => {
      const by = shift().toVar(), pixels = by.mul(screenSize).length().toVar(), at = screenUV.add(by).clamp(0.001, 0.999).toVar() as unknown as V2;
      // Was dort vor dem Glas steht (Figur, Hand), gehört nicht hinein. Ein Bildpunkt weiter wird mitgeprüft, sonst färbt sein Rand ab.
      const next = by.div(pixels.max(1e-3)).mul(1.5) as unknown as V2, nearest = read(depthBehind, at).r.min(read(depthBehind, at.add(next) as V2).r);
      const share = smoothstep(0.75, 2, pixels).mul(step(depth as unknown as F, nearest)).mul(outside).toVar();
      // Am Rand sieht man durch mehr Glas und spiegelt mehr
      const graze = normalView.dot(positionViewDirection).clamp(0, 1).oneMinus().pow(4) as F, through = clear.mul(mix(vec3(1), clear.mul(RIM), graze)).mul(film.oneMinus()).toVar() as unknown as V3;
      const bent = read(behind, at).rgb.mul(through) as V3, veil = luminance(through).oneMinus() as F;
      out.assign(vec4(output.rgb.add(bent.mul(share)), mix(veil, 1, share)));
    });
    return out;
  });
  m.outputNode = result();
  // Normale: die der Fläche dahinter bleibt stehen, denn die Tiefe dort ist auch die ihre. Bewegung: vom Glas nur, wo es das Bild ersetzt.
  const own = mix(1, output.a, refraction) as F;
  m.mrtNode = mrt({ normal: vec4(0), velocity: vec4(velocity.mul(own), 0, own) });
}
