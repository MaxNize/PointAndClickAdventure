// Fasst Teile einer importierten Figur zu einem Netz zusammen. Punkte, Normalen, UV und Gewichte gehen unverändert hinein.
import { BufferAttribute, BufferGeometry, Color } from "three";
import type { MaterialName } from "../../../src/materials/names.ts";
import type { Kept } from "./occlusion.ts";

/** Kanten blank: `messing` liest in COLOR_0 Verdeckung, Abnutzung, Schmutz, Tönung wie überall im Spiel. Ein wenig blank trifft den Goldton der Quelle. */
const BRASS_WEAR = 90;

/** Farbe eines Punkts in COLOR_0: RGB sichtbare Farbe in sRGB, A die Verdeckung. Nur `messing` trägt dort die vier Kanäle des Kits. */
function paintOf(material: MaterialName, c: Color, open: number): number[] {
  if (material === "messing") return [Math.round(open * 255), BRASS_WEAR, 0, 128];
  c.convertLinearToSRGB();
  return [c.r, c.g, c.b, open].map((x) => Math.round(Math.min(1, x) * 255));
}

/** `index` zählt in `keep`. `shade`: Verdeckung je behaltenem Punkt (occlusion.ts). */
export function assemble<S extends Kept & { index: Uint32Array }>({ material }: { material: MaterialName }, slims: readonly S[], shade: (s: S) => Float32Array): BufferGeometry {
  const count = slims.reduce((s, x) => s + x.keep.length, 0), g = new BufferGeometry(), c = new Color();
  const position = new Float32Array(count * 3), normal = new Float32Array(count * 3), uv = new Float32Array(count * 2), color = new Uint8Array(count * 4), joint = new Uint16Array(count * 4), weight = new Float32Array(count * 4), index: number[] = [];
  let base = 0;
  for (const s of slims) {
    const { part, keep } = s, open = shade(s);
    keep.forEach((v, k) => {
      const i = base + k;
      position.set(part.position.subarray(v * 3, v * 3 + 3), i * 3); normal.set(part.normal.subarray(v * 3, v * 3 + 3), i * 3); uv.set(part.uv.subarray(v * 2, v * 2 + 2), i * 2);
      joint.set(part.joint.subarray(v * 4, v * 4 + 4), i * 4); weight.set(part.weight.subarray(v * 4, v * 4 + 4), i * 4);
      color.set(paintOf(material, c.setRGB(part.color[v * 3], part.color[v * 3 + 1], part.color[v * 3 + 2]), open[k]), i * 4);
    });
    for (const i of s.index) index.push(base + i);
    base += keep.length;
  }
  g.setAttribute("position", new BufferAttribute(position, 3)); g.setAttribute("normal", new BufferAttribute(normal, 3)); g.setAttribute("uv", new BufferAttribute(uv, 2));
  g.setAttribute("color", new BufferAttribute(color, 4, true)); g.setAttribute("skinIndex", new BufferAttribute(joint, 4)); g.setAttribute("skinWeight", new BufferAttribute(weight, 4));
  g.setIndex(new BufferAttribute(count > 65535 ? Uint32Array.from(index) : Uint16Array.from(index), 1));
  return g;
}
