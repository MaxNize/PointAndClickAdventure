// Tiefen, die nicht die der gezeichneten Fläche sind: Oberfläche eines Tranks (liquid.ts) und Wand eines Glases (glass.ts).
import { WebGLCoordinateSystem, type NodeBuilder } from "three/webgpu";
import { cameraProjectionMatrix, Fn, vec4 } from "three/tsl";
import { HOLLOW } from "./bend.ts";
import type { F, V3 } from "./surface.ts";

/** Tiefe eines Orts in Blickachsen, wie die Grafikkarte sie rechnet: über die ganze Projektion, denn im Spiegelbild des Bodens liegt
 * die Nahebene schräg (src/render/floorEye.ts). WebGL2 zählt dabei von −1 bis 1, WebGPU schon von 0 bis 1. */
export const depthAt = Fn(([at]: [V3], { renderer }: NodeBuilder) => {
  const clip = cameraProjectionMatrix.mul(vec4(at, 1)).toVar(), z = clip.z.div(clip.w) as F;
  return renderer.coordinateSystem === WebGLCoordinateSystem ? z.mul(0.5).add(0.5) : z;
});

/** Um so viele Meter liegt die Wand eines runden Glases dort näher, wohin die Brechung den Blick verschiebt. `edge`: wie streifend der
 * Blick trifft, 0 in der Mitte und 1 am Umriss (Sinus im Quadrat), `bend`: Verschiebung am Umriss in Metern (bend.ts). */
export const bulge = (edge: F, bend: F): F => {
  const inner = edge.mul(edge.mul(HOLLOW).oneMinus().pow(2)) as F;
  return bend.div(HOLLOW).mul(inner.oneMinus().sqrt().sub(edge.oneMinus().sqrt())) as F;
};
