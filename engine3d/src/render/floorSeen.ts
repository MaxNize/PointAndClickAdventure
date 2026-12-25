// Liest das Spiegelbild des Bodens (floorMirror.ts) an einem Bildpunkt: weicher mit dem Abstand des Gespiegelten, leicht verzogen
// von der Neigung der Fliesen. Alles in Blickachsen der Kamera.
import type { Node } from "three/webgpu";
import { abs, float, Fn, getViewPosition, If, int, luminance, max, min, screenUV, smoothstep, vec2, vec3, vec4 } from "three/tsl";
import { onArea } from "./floorArea.ts";
import type { FloorMirrorNode } from "./floorMirror.ts";

type F = Node<"float">;
type V2 = Node<"vec2">;
type V3 = Node<"vec3">;
type V4 = Node<"vec4">;

/** Bis hier wächst die Unschärfe mit dem Abstand, m */
const FAR = 3;
/** Unschärfe je Meter bei ganz mattem Boden, in Bildpunkten des Spiegelbilds */
const BLUR = 7;
/** So weit verzieht eine schiefe Fliese das Bild, je Meter Abstand */
const RIPPLE = 0.035;
/** Heller wird kein Punkt des Spiegelbilds, sonst stehen Glanzlichter als Krümel im Mosaik. */
const CAP = 3;
/** Senkrecht gestreckt wie auf jedem polierten Boden, waagrecht scharf */
const STRETCH = 1.8;
/** Verkleinerung, in der ein Bildpunkt rund ein Achtel des Bildes mittelt */
const SOFT = 6;
const TAPS = [[1, 0.4], [-0.4, 1], [-1, -0.4], [0.4, -1]] as const;

/** So hell darf ein schmaler Strich am bewegten Umriss bleiben. Lichtsäume an Figuren liegen darunter. */
const THIN = 0.12;
/** Halbe Breite (Bildpunkte des Spiegelbilds), bis zu der ein Strich schmal ist */
const SLIM = 2.5;

const upIn = (floor: FloorMirrorNode): V3 => floor.toWorld.transpose().mul(vec4(0, 1, 0, 0)).xyz as unknown as V3;

/** Anteil am Bild: von vorn wenig, streifend viel (Fresnel), matte Stellen kaum. `g`: Glanz */
export const floorShare = (g: F, facing: F): F => facing.oneMinus().pow(5).mul(0.96).add(0.04).mul(1.9).mul(g.mul(g)).clamp(0, 0.85) as F;

/** 1 auf dem Boden, für den das Spiegelbild gilt, sonst 0 */
export const onFloor = (floor: FloorMirrorNode, at: V3, normal: V3): F => Fn(() => {
  const place = floor.toWorld.mul(vec4(at, 1)).xyz.toVar();
  const result = smoothstep(0.05, 0.03, abs(place.y.sub(floor.height))).mul(smoothstep(0.6, 0.8, normal.dot(upIn(floor)))).mul(floor.on).toVar();
  If(result.greaterThan(0), () => { result.mulAssign(onArea(floor.shape, floor.place as unknown as V4, place.xz as unknown as V2)); });
  return result;
})() as unknown as F;

/** Stelle im Spiegelbild: Es steht seitenverkehrt, sonst deckt es sich mit dem Bild. */
export const mirroredUv = (floor: FloorMirrorNode): V2 => vec2(screenUV.x.oneMinus(), screenUV.y).add(floor.shift) as V2;

/** Mittleres Licht, das um diese Stelle im Spiegelbild steht, gelesen nur, wo `on` über 0 ist. Ungezeichnetes zählt nicht mit. */
export const floorLight = (floor: FloorMirrorNode, on: F): V3 => Fn(() => {
  const result = vec3(0).toVar();
  If(on.greaterThan(0), () => { const c = floor.picture.sample(mirroredUv(floor)).level(int(SOFT)).toVar(); result.assign(c.rgb.div(c.a.max(0.05)).min(CAP)); });
  return result;
})() as unknown as V3;

type Four = readonly [F, F, F, F];
const around = (read: (x: number, y: number) => F): Four => [read(1, 0), read(-1, 0), read(0, 1), read(0, -1)];

/** So hell darf die Mitte zwischen vier Nachbarn (rechts, links, unten, oben) sein: Schmal in einer Richtung genügt, große helle Flächen bleiben. */
export const thinLimit = ([right, left, down, up]: Four): F => max(min(max(right, left), max(down, up)), THIN) as F;

/** Farbe (mal Deckung) und Deckung des Spiegelbilds. `stirred`: 1 am bewegten Umriss, siehe `FloorMotionNode` */
export const floorSeen = (floor: FloorMirrorNode, on: F, at: V3, normal: V3, g: F, stirred: F): V4 => Fn(() => {
  const result = vec4(0).toVar();
  If(on.greaterThan(0), () => {
    // Auf der Ebene ist der gespiegelte Punkt er selbst, nur x läuft andersherum.
    const from = at.mul(vec3(-1, 1, 1)).toVar(), here = mirroredUv(floor).toVar(), up = upIn(floor).toVar();
    const reachAt = (uv: V2) => (getViewPosition(uv, floor.far.sample(uv).r, floor.lens) as unknown as V3).sub(from).length().min(FAR) as unknown as F;
    const lean = normal.sub(up.mul(normal.dot(up))).toVar();
    const uv = here.sub(lean.xy.mul(RIPPLE).mul(reachAt(here)).div(at.z.negate().max(1))).toVar() as unknown as V2;
    const reach = reachAt(uv).toVar(), level = reach.mul(g.oneMinus()).mul(BLUR).add(1).log2().clamp(0, 5).toVar();
    const step = float(2).pow(level).mul(0.75).div(vec2(floor.picture.size(int(0) as never) as never)).mul(vec2(1 / STRETCH, STRETCH)) as V2;
    const read = (p: V2) => {
      const c = floor.picture.sample(p).level(level).toVar() as V4;
      // Die Flammen liegen in einem eigenen Bild und nur, solange welche brennen.
      If(floor.glowing.greaterThan(0), () => { const fire = floor.glow.sample(p).level(level).toVar(); c.assign(vec4(c.rgb.mul(fire.a.oneMinus()).add(fire.rgb), c.a.max(fire.a))); });
      return vec4(c.rgb.mul(float(CAP).div(luminance(c.rgb).max(1e-4)).min(1)), c.a) as V4;
    };
    const sum = read(uv).toVar();
    for (const [x, y] of TAPS) sum.addAssign(read(uv.add(step.mul(vec2(x, y))) as V2) as never);
    sum.divAssign(TAPS.length + 1);
    // Ein sonniger Strich, schmaler als ein Bildpunkt, steht nur in jedem dritten Bild da. Im Stand mittelt ihn der Kantenfilter. Am bewegten
    // Umriss hat der keinen Verlauf, und der Strich blitzte auf.
    const stir = stirred.div(0.6).min(1).toVar();
    If(stir.greaterThan(0), () => {
      const aside = vec2(SLIM).mul(float(2).pow(level)).div(vec2(floor.picture.size(int(0) as never) as never));
      const limit = thinLimit(around((x, y) => luminance(read(uv.add(aside.mul(vec2(x, y))) as V2).rgb) as F));
      sum.mulAssign(limit.div(luminance(sum.rgb).max(1e-4)).min(1).pow(stir)); // als Potenz: sonst käme er am Ende auf einmal zurück
    });
    result.assign(vec4(sum.rgb, 1));
  });
  return result;
})() as unknown as V4;
