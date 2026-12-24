// Spiegelung aus dem Bild (SSR): Boden, Öl und Metall zeigen, was über ihnen im Bild steht, vor allem Figuren. Wo der Strahl
// etwas findet, ersetzt es anteilig, was schon da ist, denn das enthält die ruhende Aufnahme des Raums (capture.ts). Wo er
// nichts findet, bleibt sie stehen. Welche Fläche wie stark spiegelt, steht in A der Normale: materials/mirror.ts schreibt
// es mit `mirrorCode`, ein eigenes Ziel braucht es nicht.
import type { Camera, Node, TextureNode } from "three/webgpu";
import { float, luminance, max, min, mix, sample, screenUV, select, smoothstep, uniform, unpackRGBToNormal, vec3, vec4, getViewPosition } from "three/tsl";
import { ssr } from "three/addons/tsl/display/SSRNode.js";

type F = Node<"float">;
type V3 = Node<"vec3">;

/** Darunter lohnt kein Strahl: Die Spiegelung wäre so breit, dass die ruhende Aufnahme genügt. */
const LEAST = 0.2;
/** Glanz (1 = Spiegel) in einem Kanal mit 8 Bit: 0 spiegelt nicht, bis 0,49 Glasur und Öl, ab 0,5 Metall */
export const mirrorCode = (gloss: F, metal: F): F => {
  const g = gloss.clamp(0, 1).toVar();
  return select(g.lessThan(LEAST), float(0), select(metal.greaterThan(0.5), g.mul(0.5).add(0.5), g.mul(0.49))) as F;
};
const glossOf = (code: F): F => select(code.greaterThan(0.495), code.sub(0.5).mul(2), code.div(0.49)).clamp(0, 1) as F;

/** Messing, Gold und Kupfer färben, was sie spiegeln. */
const TINT = vec3(1, 0.78, 0.5);
/** Am Bildrand läuft die Spiegelung auf dieser Breite aus, sonst reißt sie dort ab. */
const EDGE = 0.08;

export function createMirror({ color, depth, packed, camera }: { color: TextureNode; depth: TextureNode; packed: TextureNode; camera: Camera }) {
  // Der Weichzeichner und das Ersetzen lesen A als „so viel gefunden“. Ausblenden am Rand heißt also: weniger gefunden.
  const seen = sample((at) => { const rim = min(min(at.x, at.x.oneMinus()), min(at.y, at.y.oneMinus())); return vec4(color.sample(at).rgb, smoothstep(0, EDGE, rim)); });
  const gloss = glossOf(packed.a as unknown as F);
  const node = ssr(seen as unknown as TextureNode, depth, sample((at) => unpackRGBToNormal(packed.sample(at).rgb)), { metalnessNode: packed.a, roughnessNode: gloss.oneMinus(), camera, binaryRefine: true });
  node.maxDistance.value = 2.6;
  node.thickness.value = 0.12;
  node.quality.value = 0.3;
  node.maxLuminance.value = 3;
  const strength = uniform(1);
  return {
    node, strength,
    over(below: V3): V3 {
      const code = packed.a.toVar() as unknown as F, g = glossOf(code).toVar(), metal = code.greaterThan(0.495);
      const eye = (getViewPosition(screenUV, depth.sample(screenUV).r, uniform(camera.projectionMatrixInverse)) as unknown as V3).normalize().negate();
      const facing = (unpackRGBToNormal(packed.rgb) as unknown as V3).dot(eye).clamp(0, 1) as F, graze = facing.oneMinus().pow(5) as F;
      // Glasur und Öl spiegeln von vorn kaum und streifend stark, Metall immer. Rauheit nimmt beiden etwas.
      const share = select(metal, g.mul(0.6), graze.mul(g).mul(0.96).add(0.05).mul(g).mul(5)).mul(strength).clamp(0, 0.6).mul(select(code.greaterThan(0), float(1), float(0))).toVar() as F;
      const found = node.getTextureNode().toVar() as unknown as Node<"vec4">, tint = select(metal, TINT, vec3(1)) as unknown as V3;
      // Glanzlichter der Lampen liegen obenauf, die nimmt keine Spiegelung weg.
      const keep = smoothstep(0.5, 1.2, max(luminance(below), 0)) as unknown as F;
      return mix(below.mul(found.a.mul(share).oneMinus()), below, keep).add(found.rgb.mul(share).mul(tint)) as unknown as V3;
    },
  };
}
