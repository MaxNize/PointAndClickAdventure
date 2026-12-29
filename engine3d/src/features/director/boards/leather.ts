// Leder als Unterlage eines Bretts (FA-E-62): dunkel, matt, fein genarbt, mit geprägtem Rand, blanker Kante und ein paar alten Kratzern.
// Eine Narbe ist rund 2,5 mm groß, das sind in der Spielvorgabe gut fünf gerechnete Bildpunkte: fein, aber ohne Flimmern.
import { Color, type Node, type NodeMaterial } from "three/webgpu";
import { abs, color, float, length, max, min, mix, positionGeometry, smoothstep, vec2, vec3 } from "three/tsl";
import { detail, place, relief, skew, tilt, unskew, type F, type V3 } from "../../../materials/surface.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";

const GRAIN = 28, DEEP = 0.2;
const tone = (hex: string) => color(new Color(hex)) as unknown as V3;

/** Setzt Farbe, Rauheit und Narbung. `light`: was davon Schatten und Plätze übrig lassen. */
export function tan(m: NodeMaterial, { size: [wide, deep], round }: BoardLook["mat"], light: Node<"float">) {
  const grain = relief(skew(place.mul(GRAIN) as V3)), patch = detail(place.mul(1.6) as V3), old = detail(vec3(place.x.add(place.z.mul(0.6)).mul(0.9), 0.37, place.z.sub(place.x.mul(0.6)).mul(7)) as unknown as V3);
  // Abstand zur Kante, innen negativ
  const q = abs(positionGeometry.xz).sub(vec2(wide / 2 - round, deep / 2 - round)), edge = length(max(q, 0)).add(min(max(q.x, q.y), 0)).sub(round) as unknown as F;
  const line = (at: number, thick: number) => smoothstep(thick, thick * 0.35, abs(edge.sub(at)));
  // Kratzer: Höhenlinien eines trägen Musters, nur hier und da
  const scratch = smoothstep(0.014, 0.004, abs(old.y.sub(0.5))).mul(smoothstep(0.6, 0.72, patch.x)), worn = smoothstep(0.25, 0.85, patch.y), rim = smoothstep(-0.007, -0.001, edge);
  const base = mix(tone("#24160f"), tone("#332015"), worn).mul(grain.w.sub(0.5).mul(0.55).add(1));
  const face = mix(mix(base, tone("#6d4a30"), max(scratch.mul(0.4), rim.mul(0.55))), tone("#0d0806"), line(-0.0115, 0.0014).mul(0.8));
  const lit = mix(face, tone("#5a3b28"), line(-0.0135, 0.0009).mul(0.35));
  (m as unknown as { colorNode: unknown }).colorNode = lit.mul(light);
  (m as unknown as { roughnessNode: unknown }).roughnessNode = float(0.86).sub(worn.mul(0.12)).sub(rim.mul(0.12));
  m.normalNode = tilt(unskew(grain.xyz as V3).mul(DEEP) as V3) as unknown as NodeMaterial["normalNode"];
  m.needsUpdate = true;
}
