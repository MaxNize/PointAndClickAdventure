// Gebrochener Stein: ein Körper aus zufälligen Bruchebenen, jede Kante schmal abgeschlagen. Jede Ecke gibt es je angrenzender
// Fläche einmal, etwas zu deren Mitte gerückt. Dazwischen liegt die Fase, auf ihr läuft die Normale von Fläche zu Fläche.
import { BufferAttribute, BufferGeometry } from "three/webgpu";
import type { V3 } from "./plan.ts";

type Plane = readonly [x: number, y: number, z: number, far: number];
type Corner = { at: V3; /** Ebenen, die sich hier treffen */ of: readonly [number, number, number] };

const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const cross = (a: readonly number[], b: readonly number[]): V3 => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];

/** Bruchebenen rundum, gleichmäßig verteilt und dann verrutscht. So bleibt der Körper geschlossen und keine Seite gleicht der anderen. */
function planes(sides: number, roll: () => number): Plane[] {
  const spin = roll() * 6.28;
  return Array.from({ length: sides }, (_, i) => {
    const up = 1 - (2 * (i + 0.5)) / sides, turn = spin + i * 2.4, flat = Math.sqrt(1 - up * up), n = [flat * Math.cos(turn), up, flat * Math.sin(turn)].map((v) => v + 0.5 * (roll() - 0.5)), long = Math.hypot(...n);
    return [n[0]! / long, n[1]! / long, n[2]! / long, 0.74 + 0.24 * roll()];
  });
}
/** Ecken des Körpers: Schnitt je dreier Ebenen, den keine vierte abschneidet */
function corners(all: readonly Plane[]): Corner[] {
  const out: Corner[] = [];
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) for (let k = j + 1; k < all.length; k++) {
    const [a, b, c] = [all[i]!, all[j]!, all[k]!], ab = cross(a, b), volume = dot(ab, c);
    if (Math.abs(volume) < 1e-3) continue;
    const bc = cross(b, c), ca = cross(c, a), at = [0, 1, 2].map((d) => (bc[d]! * a[3] + ca[d]! * b[3] + ab[d]! * c[3]) / volume) as unknown as V3;
    if (all.every((p) => dot(p, at) < p[3] + 1e-6)) out.push({ at, of: [i, j, k] });
  }
  return out;
}

/** Stein mit Halbmesser rund 1 um den Ursprung, mit Normalen, nicht verschweißt. `chip`: Breite der abgeschlagenen Kanten */
export function boulder(sides: number, chip: number, roll: () => number): BufferGeometry {
  // Selten treffen sich drei Ebenen weit draußen: Statt einer Spitze gibt es dann einen neuen Wurf.
  let all = planes(sides, roll), ends = corners(all);
  while (ends.some((e) => Math.hypot(...e.at) > 1.45)) { all = planes(sides, roll); ends = corners(all); }
  const points: number[] = [], normals: number[] = [], rims = all.map((_, f) => ends.filter((e) => e.of.includes(f)));
  const middles = rims.map((rim) => [0, 1, 2].map((d) => rim.reduce((sum, e) => sum + e.at[d]!, 0) / Math.max(1, rim.length)));
  type Point = { p: V3; n: Plane };
  const inset = (e: Corner, f: number): Point => { const m = middles[f]!, way = m.map((v, d) => v - e.at[d]!), long = Math.hypot(...way), k = Math.min(0.4, chip / Math.max(long, 1e-6)); return { p: e.at.map((v, d) => v + way[d]! * k) as unknown as V3, n: all[f]! }; };
  // Der Ursprung liegt im Inneren: Das Dreieck zeigt nach außen, wenn seine Fläche von ihm weg blickt.
  const add = (a: Point, b: Point, c: Point) => {
    const face = cross(b.p.map((v, d) => v - a.p[d]!), c.p.map((v, d) => v - a.p[d]!)), turned = dot(face, a.n) + dot(face, b.n) + dot(face, c.n) < 0;
    for (const { p, n } of turned ? [a, c, b] : [a, b, c]) { points.push(...p); normals.push(n[0], n[1], n[2]); }
  };
  rims.forEach((rim, f) => {
    if (rim.length < 3) return;
    const n = all[f]!, m = middles[f]!, u = rim[0]!.at.map((v, d) => v - m[d]!), v = cross(n, u), angle = (e: Corner) => { const way = e.at.map((x, d) => x - m[d]!); return Math.atan2(dot(way, v), dot(way, u)); };
    const round = [...rim].sort((a, b) => angle(a) - angle(b)).map((e) => inset(e, f));
    for (let i = 1; i < round.length - 1; i++) add(round[0]!, round[i]!, round[i + 1]!);
  });
  ends.forEach((e, i) => {
    add(inset(e, e.of[0]), inset(e, e.of[1]), inset(e, e.of[2]));
    for (const other of ends.slice(i + 1)) {
      const [f, g, more] = e.of.filter((x) => other.of.includes(x));
      if (f === undefined || g === undefined || more !== undefined) continue;
      add(inset(e, f), inset(other, f), inset(other, g)); add(inset(e, f), inset(other, g), inset(e, g));
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(points), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(normals), 3));
  return g;
}
