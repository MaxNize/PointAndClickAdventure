// Ein Stück des großen Steins aus der Nähe, geschnitten und bemalt wie `platz-stein`, nur feiner. Bruchflächen, Risse und Farben kommen von dort.
// Alles ist fertig gemalt: Der Schein der Risse steht in den Farben, keine Lampe des Raums ändert ihn.
import { BufferAttribute, BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { clamp, smooth } from "../platz-huelle/plan.ts";
import { cracks, CUT, profile, type Spot } from "../platz-stein/cracks.ts";
import { contour, type Dot } from "../platz-stein/cut.ts";
import { along, cells, type Cells, type Flake, overlay, pieces, refine } from "../platz-stein/facets.ts";
import { bytes, chip, molten, type Place, rock, type Slope, type Tint, wall } from "../platz-stein/skin.ts";
import { bend } from "../platz-stein/stone.ts";
import type { Cut } from "./plan.ts";

const LEVELS = [CUT.chip, CUT.rim, CUT.foot, CUT.core];
/** Höhe, ab der `platz-stein` nachts seine volle Dunkelheit hat und noch keinen Dunst: Hier gilt sie überall. */
const NIGHT = 9;
const GLOW: Tint = [1, 0.27, 0.035], LEAST = 0.18;

class Net {
  readonly at: number[] = []; readonly normal: number[] = []; readonly color: number[] = []; readonly index: number[] = [];
  put(p: readonly number[], n: Slope, color: readonly number[]): number { this.at.push(...p); this.normal.push(...n); this.color.push(...color); return this.at.length / 3 - 1; }
  done(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(Float32Array.from(this.at), 3));
    g.setAttribute("normal", new BufferAttribute(Float32Array.from(this.normal), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array((this.at.length / 3) * 2), 2));
    g.setAttribute("color", new BufferAttribute(Uint8Array.from(this.color), 4, true));
    g.setIndex(this.index);
    g.userData.painted = true;
    return g;
  }
}
/** Form ohne Risse, in Einheiten: gewölbte Vorderseite aus großen und kleinen Abschlägen, stellenweise ausgebrochen */
function shape(kit: Kit, cut: Cut, big: Cells, small: Cells, tiny: Cells) {
  const k = cut.scale, e = 0.05, face = (x: number, y: number) => cut.z * k - cut.round * k * (x / (cut.half * k)) ** 2 - cut.lean * Math.max(0, y);
  const broken = (x: number, y: number) => Math.max(smooth(0.9, 0.15, big.gap(x, y)) * smooth(0.42, 0.56, kit.noise(x * 0.5, y * 0.5, 33)), smooth(0.6, 0.7, kit.noise(x * 0.28, y * 0.28, 21)));
  const height = (x: number, y: number) => { const b = broken(x, y); return face(x, y) + big.at(x, y) + small.at(x, y) + (b ? b * tiny.at(x, y) : 0); };
  const normal = (x: number, y: number, parts: readonly Flake[], b: number): Slope => {
    let nx = (face(x - e, y) - face(x + e, y)) / (2 * e), ny = (face(x, y - e) - face(x, y + e)) / (2 * e);
    parts.forEach((p, i) => { const [sx, sy] = p.slope(x, y), t = i === 2 ? b : 1; nx -= sx * t; ny -= sy * t; });
    const l = Math.hypot(nx, ny, 1);
    return [nx / l, ny / l, 1 / l];
  };
  return { broken, height, normal };
}
/** Der Schein reicht vom Riss weit über den Fels und trifft, was sich ihm zuneigt. Sonst stünde die Glut in einem schwarzen Loch. */
const lit = (c: Tint, { normal, spot: { d, w, dx, dy }, own }: Place): Tint => {
  const power = clamp((normal[0] * dx + normal[1] * dy) * 1.5 + 0.34) * (0.35 + 0.65 * Math.min(1, w * 1.6)) * (0.13 * Math.exp(-Math.max(0, d) / 1.1) + 0.028 * Math.exp(-Math.max(0, d) / 3.6)) * (0.7 + 0.6 * own);
  return [0, 1, 2].map((i) => c[i as 0] + GLOW[i as 0] * power) as unknown as Tint;
};
const mean = (corners: readonly Dot[], axis: 0 | 1) => corners.reduce((s, p) => s + p[axis], 0) / corners.length;
const zoneOf = (n: number) => LEVELS.filter((level) => n < level).length;
function shade(p: Place, zone: number, crust: number): number[] {
  if (zone === 2) return bytes(wall(p), 0.9);
  if (zone > 2) return bytes(molten(p, crust * smooth(0.3, 0.5, p.spot.w)), 0.35 * clamp(p.spot.n * 2));
  return bytes(lit(zone ? chip(p, true) : rock(p, true), p), zone ? 0.6 : 0.12 + 0.6 * p.broken);
}
/** Maschenweite: am Riss fein, abseits der Bögen grob */
const mesher = (cut: Cut, near: (x: number, y: number) => Spot) => (x: number, y: number) => Math.max(LEAST, near(x, y).mesh * 2.2) + 0.6 * Math.max(0, Math.abs(x) - cut.seen[0] * cut.scale, y - cut.seen[1] * cut.scale);

export type Made = { stone: BufferGeometry; glow: BufferGeometry; /** Vorderkante am Fuß, z für jedes x im Raum (m) */ front(x: number): number };
export function rockOf(kit: Kit, cut: Cut): Made {
  const k = cut.scale, box = [-cut.half * k, cut.low * k, cut.half * k, cut.high * k] as const, roll = kit.rng("fels-nah"), { near } = cracks(kit, roll, cut.courses);
  const big = cells(roll, box, 5.4, 0.7, 3, along(0.07, [0.9, -0.44], 0.35)), small = cells(roll, box, 2.1, 0.42, 0.8, along(0.12, [0.95, 0.3], 0.4)), tiny = cells(kit.rng("splitter"), box, 0.7, 0.6, 0.26, along(0.42, [0.93, -0.36], 0.5)), crusts = cells(kit.rng("kruste"), box, 0.42, 0.3, 0.3, along(1, [1, 0], 1));
  const form = shape(kit, cut, big, small, tiny), move = bend(kit, near), size = mesher(cut, near), stone = new Net(), glow = new Net();
  const surface = (corners: readonly Dot[], parts: readonly Flake[]) => {
    const { points, triangles } = refine(corners, size), spots = points.map(([x, y]) => near(x, y).n), cutUp = contour(points, spots, triangles, LEVELS), known = new Map<string, number>(), own = parts.reduce((s, p, i) => s + p.own * (parts.length === 3 ? [0.35, 0.3, 0.35][i]! : [0.68, 0.32][i]!), 0);
    const corner = (i: number, zone: number): number => {
      const key = `${i} ${zone}`, old = known.get(key);
      if (old !== undefined) return old;
      const [x, y] = points[i]!, spot = { ...near(x, y), n: spots[i]! }, broken = form.broken(x, y), normal = form.normal(x, y, parts, broken), [u, v] = move(x, y), sky = clamp(0.32 + 0.28 * normal[1] - 0.2 * normal[0]);
      const at = (zone === 4 ? glow : stone).put([cut.x + u / k, v / k, (form.height(x, y) - profile(spot.n, spot.w)) / k], normal, shade({ y: NIGHT, normal, spot, own, broken, above: 99, sky }, zone, smooth(0.05, 0.13, crusts.gap(x, y))));
      known.set(key, at);
      return at;
    };
    for (let i = 0; i < cutUp.length; i += 3) { const t = cutUp.slice(i, i + 3), zone = zoneOf((spots[t[0]!]! + spots[t[1]!]! + spots[t[2]!]!) / 3); (zone === 4 ? glow : stone).index.push(...t.map((j) => corner(j, zone))); }
  };
  const inside = ([x, y]: Dot) => Math.abs(x) <= box[2] && y >= box[1] && y <= box[3], fine = ([x, y]: Dot) => Math.abs(x) < cut.seen[0] * k && y < cut.seen[1] * k;
  for (const { corners, one, two } of overlay(big, small)) {
    if (!inside([mean(corners, 0), mean(corners, 1)])) continue;
    if (corners.every(fine) && corners.some(([x, y]) => form.broken(x, y) > 0.05)) for (const p of pieces(corners, tiny)) surface(p.corners, [one, two, p.flake]); else surface(corners, [one, two]);
  }
  const front = (x: number) => { const u = clamp((x - cut.x) * k, box[0], box[2]); return Math.max(...[0, 0.6, 1.2].map((up) => form.height(u, (cut.low + 0.4 + up) * k))) / k; };
  return { stone: stone.done(), glow: glow.done(), front };
}
