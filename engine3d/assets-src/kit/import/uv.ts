// UV in Metern für importierte Figuren, deren Quelle keine hat. Stoff und Leder bekommen je Dreieck die Ebene, die am besten
// passt, Haar läuft mit U entlang der Strähne. An den Grenzen dieser Flächen entstehen Punkte doppelt, Form und Normalen bleiben.
import { hairCharts } from "./hairUv.ts";
import type { SourcePart } from "./read.ts";
import { cross, dot, minus, pointAt, unit, type V3 } from "./vector.ts";

export type Triangle = readonly [V3, V3, V3];
/** UV der drei Ecken, U und V hintereinander. */
export type Chart = (corners: Triangle, normal: V3) => number[];

/** Drei Ebenen quer zu den Achsen `a`, `b`, `c`. Quer zu `b` und `c` läuft U entlang `a`. */
function planes(a: V3, b: V3, c: V3): Chart {
  return (corners, n) => {
    const [na, nb, nc] = [a, b, c].map((axis) => Math.abs(dot(n, axis)));
    const [u, v] = na > nb && na > nc ? [b, c] : nb > nc ? [a, c] : [a, b];
    return corners.flatMap((p) => [dot(p, u), dot(p, v)]);
  };
}
const X: V3 = [1, 0, 0], Y: V3 = [0, 1, 0], Z: V3 = [0, 0, 1], CLOTH = planes(Y, X, Z);

/** Teil mit neuer UV. Dreiecke bleiben in ihrer Reihenfolge. */
export function withUv(part: SourcePart, kind: "cloth" | "hair"): SourcePart {
  const chartOf = kind === "hair" ? hairCharts(part) : () => CLOTH, known = new Map<string, number>(), from: number[] = [], uv: number[] = [], index = new Uint32Array(part.index.length);
  for (let t = 0; t < part.index.length / 3; t++) {
    const ids = [...part.index.subarray(t * 3, t * 3 + 3)], corners = ids.map((v) => pointAt(part.position, v)) as unknown as Triangle;
    const at = chartOf(t)(corners, unit(cross(minus(corners[1], corners[0]), minus(corners[2], corners[0]))));
    ids.forEach((v, k) => {
      const key = `${v},${Math.round(at[k * 2] * 1e5)},${Math.round(at[k * 2 + 1] * 1e5)}`;
      if (!known.has(key)) { known.set(key, from.length); from.push(v); uv.push(at[k * 2], at[k * 2 + 1]); }
      index[t * 3 + k] = known.get(key)!;
    });
  }
  const pick = <T extends Float32Array | Uint16Array>(data: T, size: number): T => {
    const out = new (data.constructor as new (n: number) => T)(from.length * size);
    from.forEach((v, i) => out.set(data.subarray(v * size, v * size + size), i * size));
    return out;
  };
  return { name: part.name, position: pick(part.position, 3), normal: pick(part.normal, 3), uv: Float32Array.from(uv), color: pick(part.color, 3), joint: pick(part.joint, 4), weight: pick(part.weight, 4), index };
}
