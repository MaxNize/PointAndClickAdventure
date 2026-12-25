// Gemalte Farbe eines Teils: Pupille, Rand der Iris, Lippen und Schatten am Ärmel stehen nur in den Punktfarben. Beim Kürzen zählt sie
// deshalb wie die Form, und danach wird gemessen, ob noch jede Farbe da steht, wo sie in der Vorlage stand.
import { Triangle, Vector3 } from "three";
import type { SourcePart } from "../import/read.ts";

type Painted = Pick<SourcePart, "position" | "color" | "index">;
/** Ab diesem Unterschied sieht man eine andere Farbe, auf der Skala von 0 bis 1 */
const SEEN = 0.1;
/** Erst ab diesem Unterschied gilt ein Teil als bemalt. Darunter liegt nur das Rauschen der Lieferung. */
const PLAIN = 0.02;
const eye = (v: number): number => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055);

/** Farbe je Punkt, wie das Auge sie abstuft (sRGB). Ohne Wert, wenn das Teil nur eine Farbe hat */
export function tintOf({ color }: Pick<SourcePart, "color">): Float32Array | undefined {
  const tint = color.map(eye), low = [1, 1, 1], high = [0, 0, 0];
  tint.forEach((v, i) => { low[i % 3] = Math.min(low[i % 3]!, v); high[i % 3] = Math.max(high[i % 3]!, v); });
  return high.some((v, k) => v - low[k]! > PLAIN) ? tint : undefined;
}

/** Fläche, die zu jedem Punkt gehört */
function areas({ position, index }: Painted): Float64Array {
  const out = new Float64Array(position.length / 3), a = new Vector3(), b = new Vector3(), c = new Vector3();
  for (let t = 0; t < index.length; t += 3) {
    a.fromArray(position, index[t]! * 3); b.fromArray(position, index[t + 1]! * 3).sub(a); c.fromArray(position, index[t + 2]! * 3).sub(a);
    const third = b.cross(c).length() / 6;
    for (let k = 0; k < 3; k++) out[index[t + k]!]! += third;
  }
  return out;
}

/** So viele Punkte je Teil werden geprüft, gleichmäßig verteilt. Eine Iris hat rund 1.100. */
const PROBES = 2500, /** So weit in Metern darf eine Farbgrenze wandern: Darunter sieht man es auch ganz nah nicht */ DRIFT = 0.0002;
/**
 * Anteil der Fläche, 0 bis 1, auf dem nach dem Kürzen eine falsche Farbe steht. Gefragt wird an den Punkten, die weggefallen sind.
 * Eine Pupille, die zum Stern ausfranst, kommt auf 0,1, eine runde bleibt unter 0,005.
 */
export function strayed(part: Painted, index: Uint32Array): number {
  const tint = tintOf(part);
  if (!tint) return 0;
  const { position } = part, area = areas(part), kept = new Set(index), every = Math.ceil(area.length / PROBES), p = new Vector3(), near = new Vector3(), share = new Vector3();
  const faces = Array.from({ length: index.length / 3 }, (_, t) => ({ at: [...index.subarray(t * 3, t * 3 + 3)] as [number, number, number], flat: new Triangle(...([0, 1, 2].map((k) => new Vector3().fromArray(position, index[t * 3 + k]! * 3)) as [Vector3, Vector3, Vector3])) }));
  let all = 0, wrong = 0;
  for (let i = 0; i < area.length; i += every) {
    all += area[i]!;
    if (kept.has(i) || !area[i]) continue;
    p.fromArray(position, i * 3);
    const found = faces.map(({ flat }) => flat.closestPointToPoint(p, near).distanceTo(p)), reach = Math.min(...found) + DRIFT;
    const right = found.some((d, t) => {
      if (d > reach) return false;
      const { at, flat } = faces[t]!, inside = flat.getBarycoord(flat.closestPointToPoint(p, near), share);
      return inside !== null && [0, 1, 2].every((k) => Math.abs(at.reduce((sum, v, n) => sum + tint[v * 3 + k]! * share.getComponent(n), 0) - tint[i * 3 + k]!) <= SEEN);
    });
    if (!right) wrong += area[i]!;
  }
  return all ? wrong / all : 0;
}
