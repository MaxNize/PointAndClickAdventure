// Bauteile für die Einbauten im Kellerflügel: Balken zwischen zwei Punkten, Bretter, Schmutz am Fuß. Nass sind nur Kanten, denn im dunklen
// Raum liest man nichts als Umriss und Glanz. Alle Orte raumlokal in Metern wie in `kellerfluegel-huelle/measures.ts`.
import { type BufferGeometry, Matrix4, Vector3 } from "three";
import { film } from "../kellerraum-becken/block.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export type Random = () => number;
const clamp = (v: number): number => Math.max(0, Math.min(1, v));
/** Fasen blank und nass, unterbrochen. `g` liegt noch gerade: Auf einer Fase zeigt die Normale in keine Achse. */
export function edged(kit: Kit, g: BufferGeometry, tone: number, wear = 0.9): BufferGeometry {
  kit.paint(g, { tone, wear: 0.06 });
  kit.paint(g, { wear, where: ([x, y, z], n) => (Math.max(Math.abs(n[0]), Math.abs(n[1]), Math.abs(n[2])) < 0.93 ? 0.35 + 0.65 * kit.noise(x * 8, y * 8, z * 8) : 0) });
  g.userData.painted = true;
  return g;
}
/** Unten zieht die Nässe hoch, dort ist jedes Holz dunkel. Erst am fertigen Platz aufrufen. */
export function soaked(kit: Kit, g: BufferGeometry, high = 0.22): BufferGeometry {
  const kept = g.userData, out = kit.paint(g, { tone: -0.9, dirt: 0.5, where: ([x, y, z]) => clamp(1.2 - y / (high * (0.6 + kit.noise(x * 5, 2, z * 5)))) * 0.9 });
  Object.assign(out.userData, kept);
  return out;
}
export type Beam = { w: number; t: number; tone?: number; bevel?: number };
/** Balken von `a` nach `b`. `w` liegt in der Ebene mit z, `t` quer dazu. */
export function beam(kit: Kit, a: V3, b: V3, { w, t, tone = 0, bevel = 0.007 }: Beam, random: Random): BufferGeometry {
  const from = new Vector3(...a), to = new Vector3(...b), y = to.clone().sub(from), long = y.length();
  y.normalize();
  const side = Math.abs(y.z) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 0, 1), x = side.addScaledVector(y, -side.dot(y)).normalize(), z = new Vector3().crossVectors(x, y);
  const g = edged(kit, kit.uv(kit.bevelBox(w, long, t, { bevel, segments: 1, rim: 0 }), "grain", { along: "y", offset: [random() * 7, random() * 7] }), tone + (random() - 0.5) * 0.3), kept = g.userData;
  g.applyMatrix4(new Matrix4().makeBasis(x, y, z).setPosition(from.add(to).multiplyScalar(0.5)));
  g.userData = kept;
  return soaked(kit, g);
}
/** Dunkler Rand am Fuß: Der Einbau ist nicht gebacken und hätte sonst keinen Schatten. Umriss aus Ellipsen [x, z, rx, rz]. */
export function grime(kit: Kit, spots: readonly (readonly [x: number, z: number, rx: number, rz: number])[], [x0, x1]: V2, seed: number): BufferGeometry {
  const inside = (x: number, z: number) => Math.max(...spots.map(([a, b, rx, rz]) => 1 - Math.hypot((x - a) / rx, (z - b) / rz))) + (kit.noise(x * 9 + seed, 0, z * 9) - 0.5) * 0.35;
  const g = film([x0, x1], [1.9, 3.45], 0.065, () => 0, (x, z) => 0.005 * Math.min(1, inside(x, z) * 5));
  kit.paint(g, { tone: -1, wear: 0 });
  g.userData.painted = true;
  return g;
}
/** Scherbe oder Putzbrocken: unregelmäßiges Vieleck, flach, Mitte im Ursprung */
export function shard(kit: Kit, r: number, thick: number, random: Random): BufferGeometry {
  const n = 5 + Math.floor(random() * 3), outline = Array.from({ length: n }, (_, i): V2 => { const a = ((i + random() * 0.5) / n) * 2 * Math.PI, q = r * (0.65 + random() * 0.45); return [Math.cos(a) * q, Math.sin(a) * q]; });
  return kit.place(kit.extrude(outline, { depth: thick, bevel: Math.min(0.004, thick * 0.3), segments: 1, rim: 0 }), { rotate: [90, 0, 0] });
}
