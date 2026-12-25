// Spiegelung aus dem Bild (SSR): Boden, Öl und Metall zeigen, was über ihnen im Bild steht, vor allem Figuren. Wo der Strahl
// etwas findet, ersetzt es anteilig, was schon da ist, denn das enthält die ruhende Aufnahme des Raums (capture.ts). Wo er
// nichts findet, bleibt sie stehen. Welche Fläche wie stark spiegelt, steht in A der Normale: materials/mirror.ts schreibt
// es mit `mirrorCode`, ein eigenes Ziel braucht es nicht.
import type { Camera, Node, TextureNode } from "three/webgpu";
import { float, Fn, luminance, max, min, mix, sample, screenUV, select, smoothstep, uniform, unpackRGBToNormal, vec2, vec3, vec4, getViewPosition } from "three/tsl";
import { ssr } from "three/addons/tsl/display/SSRNode.js";
import type { FloorMirrorNode } from "./floorMirror.ts";
import { dryGloss, dryTile, floorFilm, printHaze } from "./floorMap.ts";
import { floorLight, floorSeen, floorShare, onFloor } from "./floorSeen.ts";

type F = Node<"float">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;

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

type Parts = { color: TextureNode; depth: TextureNode; packed: TextureNode; camera: Camera };

function createRays({ color, depth, packed, camera }: Parts) {
  // Der Weichzeichner und das Ersetzen lesen A als „so viel gefunden“. Ausblenden am Rand heißt also: weniger gefunden.
  const seen = sample((at) => { const rim = min(min(at.x, at.x.oneMinus()), min(at.y, at.y.oneMinus())); return vec4(color.sample(at).rgb, smoothstep(0, EDGE, rim)); });
  const gloss = glossOf(packed.a as unknown as F);
  const node = ssr(seen as unknown as TextureNode, depth, sample((at) => unpackRGBToNormal(packed.sample(at).rgb)), { metalnessNode: packed.a, roughnessNode: gloss.oneMinus(), camera, binaryRefine: true });
  node.maxDistance.value = 2.6;
  node.thickness.value = 0.12;
  node.quality.value = 0.3;
  node.maxLuminance.value = 3;
  return node;
}

/** `rays`: Strahlen durch das Bild (SSR). `floor`: Spiegelbild des Raums im Boden, dort braucht es keine Strahlen. `stirred`: wo sich darin eben ein Umriss bewegt hat */
export function createMirror({ rays, floor, stirred, ...parts }: Parts & { rays: boolean; floor?: FloorMirrorNode | undefined; stirred?: () => F }) {
  const { depth, packed, camera } = parts, node = rays ? createRays(parts) : undefined, strength = uniform(1);
  /** Was ein Bildpunkt über seine Fläche weiß */
  const surface = () => {
    const code = packed.a.toVar() as unknown as F, metal = code.greaterThan(0.495);
    const at = (getViewPosition(screenUV, depth.sample(screenUV).r, uniform(camera.projectionMatrixInverse)) as unknown as V3).toVar(), normal = (unpackRGBToNormal(packed.rgb) as unknown as V3).toVar();
    const facing = normal.dot(at.normalize().negate()).clamp(0, 1).toVar() as F, any = select(code.greaterThan(0), float(1), float(0)) as F;
    const ground = (floor ? onFloor(floor, at, normal).mul(any).mul(select(metal, float(0), float(1))).toVar() : float(0)) as F;
    const film = floor ? floorFilm(ground, floor.toWorld.mul(vec4(at, 1)).xz as unknown as Node<"vec2">).toVar() : vec2(0), dryness = film.x as unknown as F, g = dryGloss(glossOf(code), dryness).toVar();
    return { g, metal, at, normal, facing, any, ground, dryness, trace: film.y as unknown as F, floorPart: floorShare(g, facing) };
  };
  return {
    node, strength,
    /** Anteil des Spiegelbilds im Boden am Bildpunkt */
    floorShare: (): F => Fn(() => { const { ground, floorPart } = surface(); return floorPart.mul(ground); })() as unknown as F,
    over(image: V3): V3 {
      const { g, metal, at, normal, facing, any, ground, dryness, trace, floorPart } = surface(), below = floor ? dryTile(image, dryness).add(printHaze(floorLight(floor, trace), trace, facing)).toVar() as V3 : image, graze = facing.oneMinus().pow(5) as F;
      // Glasur und Öl spiegeln von vorn kaum und streifend stark, Metall immer. Rauheit nimmt beiden etwas.
      const usual = select(metal, g.mul(0.6), graze.mul(g).mul(0.96).add(0.05).mul(g).mul(5)).clamp(0, 0.6) as F;
      const share = mix(usual, floorPart, ground).mul(strength).mul(any).toVar() as F, tint = select(metal, TINT, vec3(1)) as unknown as V3;
      const near = node ? node.getTextureNode().toVar() as unknown as V4 : vec4(0);
      const found = (floor ? mix(near, floorSeen(floor, ground, at, normal, g, stirred?.() ?? (float(0) as F)), ground) : near).toVar() as V4;
      // Glanzlichter der Lampen liegen obenauf, die nimmt keine Spiegelung weg.
      const keep = smoothstep(0.5, 1.2, max(luminance(below), 0)) as unknown as F;
      return mix(below.mul(found.a.mul(share).oneMinus()), below, keep).add(found.rgb.mul(share).mul(tint)) as unknown as V3;
    },
  };
}
