// Quader und Trümmer für die Dinge am Abendplatz: dieselben Körper wie an Brüstung und Mulde des alten Platzes (platz-mulde/body.ts), hier aber
// rundum mit allen Flächen. Bögen, gekippte Blöcke und Stufen sieht man auch von unten.
import { type Matrix4, Vector3 } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import { Body, type Heap, type Skin } from "../platz-mulde/body.ts";
import { refine } from "../platz-stein/facets.ts";

const EDGES: readonly V3[] = [[0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0]];
const reach = (way: V3, half: V3) => (Math.abs(way[0]) * half[0] + Math.abs(way[1]) * half[1] + Math.abs(way[2]) * half[2]) / Math.hypot(...way);

/** Behauener Block: alle Kanten gebrochen, `chips` Ecken abgeplatzt, höchstens um `deep` Meter */
export function hewn(roll: () => number, half: V3, chips = 3, deep = 0.05): Body {
  let out = Body.box(...half);
  for (const way of EDGES) out = out.cut(way, reach(way, half) - 0.011 * (0.5 + roll()));
  for (let i = 0; i < chips; i++) { const way: V3 = [roll() < 0.5 ? -1 : 1, roll() < 0.35 ? -0.8 : 0.9, (roll() - 0.4) * 2.2]; out = out.cut(way, reach(way, half) - deep * (0.25 + 0.75 * roll())); }
  return out;
}
/** Bruchstein ohne gerade Seiten */
export const rubble = (roll: () => number, size: number): { body: Body; half: V3 } => { const half: V3 = [size * (0.7 + 0.5 * roll()), size * (0.4 + 0.3 * roll()), size * (0.6 + 0.4 * roll())]; return { body: Body.box(...half).chipped(roll, half, 8, 0.42), half }; };

/** Setzt einen Körper mit allen Flächen ab. `step`: längste Kante im Netz, `skin` darf von der Stelle abhängen */
export function lay(heap: Heap, body: Body, where: Matrix4, skin: (p: V3, n: V3) => Skin, step = 0.3): void {
  const v = new Vector3(), n = new Vector3(), side = new Vector3(), up = new Vector3(), a = new Vector3(), b = new Vector3();
  for (const face of body.faces) {
    const f = face.map((p) => v.set(...p).applyMatrix4(where).clone()), o = f[0]!;
    n.set(0, 0, 0);
    for (let i = 1; i < f.length - 1; i++) n.add(a.subVectors(f[i]!, o).cross(b.subVectors(f[i + 1]!, o)));
    if (n.lengthSq() < 1e-14) continue;
    n.normalize();
    side.crossVectors(n, Math.abs(n.y) > 0.9 ? v.set(1, 0, 0) : v.set(0, 1, 0)).normalize(); up.crossVectors(n, side);
    const flat = f.map((p): V2 => [a.subVectors(p, o).dot(side), a.dot(up)]), { points, triangles } = refine(flat, () => step), normal: V3 = [n.x, n.y, n.z];
    const ids = points.map(([s, t]) => { const p: V3 = [o.x + side.x * s + up.x * t, o.y + side.y * s + up.y * t, o.z + side.z * s + up.z * t]; return heap.corner(p, normal, skin(p, normal)); });
    for (let i = 0; i < triangles.length; i += 3) heap.triangle(ids[triangles[i]!]!, ids[triangles[i + 1]!]!, ids[triangles[i + 2]!]!);
  }
}
/** Grundton des Steins am Abendplatz: schiefergrau, unten staubig, Kanten nur eine Spur heller. Die Farbe bringt allein das Licht. */
export const slate = (roll: () => number, low = 0): ((p: V3, n: V3) => Skin) => { const tone = -1 + 0.24 * roll(), dirt = 0.12 + 0.2 * roll(); return (p) => ({ tone, dirt: Math.min(1, dirt + 0.45 * Math.max(0, 1 - (p[1] - low) / 0.22)) }); };
