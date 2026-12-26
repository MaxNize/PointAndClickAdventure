// Wirft Dreiecke weg, die keine Kamera sieht: Rückseiten an der Wand, Unterseiten, was in einer Flüssigkeit oder Glut steckt.
// Punkte und Normalen der übrigen bleiben, die Rundung läuft also weiter, als wäre nichts gewesen.
// Einbinden: import { visible } from "../kit/hidden.ts" (kein Teil von `kit`, wie stores.ts).
import type { BufferGeometry } from "three";
import { pick, type V3 } from "./solid.ts";

/** `keep` bekommt Mitte und Normale jedes Dreiecks. Vor `kit.deform` aufrufen, wenn sich die Seiten danach nicht mehr trennen lassen. */
export function visible(g: BufferGeometry, keep: (mid: V3, normal: V3) => boolean): BufferGeometry {
  const at = g.attributes.position!, index = g.index!.array, slot = new Map<number, number>(), out: number[] = [];
  const point = (k: number): V3 => [at.getX(k), at.getY(k), at.getZ(k)];
  for (let i = 0; i < index.length; i += 3) {
    const own = [index[i]!, index[i + 1]!, index[i + 2]!], [a, b, c] = own.map(point) as [V3, V3, V3], u = b.map((v, k) => v - a[k]!), v = c.map((w, k) => w - a[k]!);
    const n: V3 = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!], long = Math.hypot(...n) || 1;
    if (!keep([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3], [n[0] / long, n[1] / long, n[2] / long])) continue;
    for (const k of own) { if (!slot.has(k)) slot.set(k, slot.size); out.push(slot.get(k)!); }
  }
  return pick(g, [...slot.keys()], out);
}
