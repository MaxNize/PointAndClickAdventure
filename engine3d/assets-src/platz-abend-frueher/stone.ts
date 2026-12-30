// Der Stein aus Kapitel 1, aus der Ferne: dieselben Bruchflächen, dieselben Risse, nur gröbere Maschen. Beides hängt am Würfel `incendium-nah`
// von `platz-stein`, deshalb kommt er in derselben Reihenfolge von dort. Neu ist der Umriss, in Kapitel 1 sieht man ihn nie.
import { BufferAttribute, BufferGeometry } from "three";
import { createKit } from "../kit/index.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { smooth, STONE } from "../platz-huelle/plan.ts";
import { cracks, CUT, profile, type Spot } from "../platz-stein/cracks.ts";
import { contour, type Dot } from "../platz-stein/cut.ts";
import { along, cells, type Flake, overlay, refine } from "../platz-stein/facets.ts";
import { skyOver } from "../platz-stein/light.ts";
import { molten, wall } from "../platz-stein/skin.ts";
import { bend } from "../platz-stein/stone.ts";
import { EDGE, onStage } from "./plan.ts";
import { painted, type Place, rock } from "./skin.ts";

const AREA = [-58, -9, 58, 62] as const, DEEPEST = 7;
const held = (v: number) => (v < 0 ? DEEPEST * (Math.exp(v / DEEPEST) - 1) : v);

/** Form wie in `platz-stein/stone.ts`, ohne die kleinsten Splitter */
export function formOf() {
  const { kit } = createKit("platz-stein"), roll = kit.rng("incendium-nah"), { lines, near } = cracks(kit, roll), [hx, hy, hz] = STONE.half, [, cy, cz] = STONE.at, e = 0.05;
  const big = cells(roll, AREA, 8, 0.74, 5, along(0.05, [0.9, -0.44], 0.35)), small = cells(roll, AREA, 2.7, 0.4, 1.1, along(0.09, [0.95, 0.3], 0.4));
  const round = (x: number, y: number) => cz + hz * Math.sqrt(Math.max(0.0004, 1 - (x / hx) ** 2 - ((y - cy) / hy) ** 2)), height = (x: number, y: number) => round(x, y) + held(big.at(x, y)) + small.at(x, y);
  const normal = (x: number, y: number, one: Flake, two: Flake): V3 => {
    const [ax, ay] = one.slope(x, y), [bx, by] = two.slope(x, y), nx = (round(x - e, y) - round(x + e, y)) / (2 * e) - ax * 0.8 - bx, ny = (round(x, y - e) - round(x, y + e)) / (2 * e) - ay * 0.8 - by, l = Math.hypot(nx, ny, 1);
    return [nx / l, ny / l, 1 / l];
  };
  return { kit, lines, near, big, small, height, normal };
}
/** Wie weit eine Stelle am Umriss liegt: 0 in der Mitte, 1 am Rand. Buchten und Schultern in zwei Größen. */
export function edgeAt(kit: Kit, x: number, y: number): number {
  const [hx, hy] = EDGE.half, up = y - EDGE.mid, a = Math.atan2(up, x), rough = 0.1 * (kit.noise(2.2 * Math.cos(a), 2.2 * Math.sin(a), 61) - 0.5) + 0.05 * (kit.noise(8 * Math.cos(a), 8 * Math.sin(a), 67) - 0.5);
  return Math.hypot(x / hx, up / hy) + rough;
}

/** Sammelt Ecken und Dreiecke, `done` stellt sie auf die Bühne */
class Net {
  readonly at: number[] = []; readonly out: number[] = []; readonly color: number[] = []; readonly index: number[] = [];
  put(p: V3, n: V3, color: readonly number[]): number { this.at.push(...onStage(p)); this.out.push(...n); this.color.push(...color); return this.at.length / 3 - 1; }
  done(): BufferGeometry {
    const g = new BufferGeometry(), many = this.at.length / 3;
    g.setAttribute("position", new BufferAttribute(Float32Array.from(this.at), 3)); g.setAttribute("normal", new BufferAttribute(Float32Array.from(this.out), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(many * 2), 2)); g.setAttribute("color", new BufferAttribute(Uint8Array.from(this.color), 4, true));
    g.setIndex(this.index); g.userData.painted = true;
    return g;
  }
}
const middle = (c: readonly Dot[]): Dot => [c.reduce((s, p) => s + p[0], 0) / c.length, c.reduce((s, p) => s + p[1], 0) / c.length];
/** Schmale Risse sind hier nur wenige Bildpunkte breit: Sie glühen über die ganze Breite, sonst blieben davon Punkte. */
const glowing = ({ n, w }: Spot): number => n * (0.55 + 0.45 * smooth(0.25, 0.6, w));
/** Darunter verdeckt ihn die Erde, darüber endet das Bild. */
const LOW = -5, TOP = 51;
/** Maschenweite (m): Ein Meter Stein ist hier rund 14 Bildpunkte breit. An schmalen Rissen fein, abseits davon wächst sie stetig,
 * sonst zerfällt das Netz in endlos dünne Dreiecke. */
const meshAt = ({ mesh, d }: Spot): number => Math.max(0.48, 4 * mesh) + 0.6 * Math.max(0, d - 1.5);

export function stone(): { rock: BufferGeometry; glow: BufferGeometry } {
  const { kit, lines, near, big, small, height, normal } = formOf(), sky = skyOver(height, AREA), place = bend(kit, near), net = new Net(), crusts = cells(kit.rng("kruste"), AREA, 0.8, 0.3, 0.3, along(1, [1, 0], 1));
  const mesh = (x: number, y: number) => meshAt(near(x, y));
  const colorOf = (p: Place, x: number, y: number, zone: number): V3 => {
    const old = { ...p, broken: 0, above: 9 };
    if (zone === 0) return rock(p);
    return [...(zone === 1 ? wall(old) : molten(old, 0.8 * Math.min(1, crusts.gap(x, y) * 8) * Math.min(1, p.spot.w)))] as unknown as V3;
  };
  /** Abgeriebene Grate wie in Kapitel 1: schmale helle Streifen am Rand einer Bruchfläche, mal da, mal nicht. Kanten entlang der Achsen sind nur Nähte. */
  const ridges = (corners: readonly Dot[], one: Flake, two: Flake) => corners.forEach((a, i) => {
    const b = corners[(i + 1) % corners.length]!, long = Math.hypot(b[0] - a[0], b[1] - a[1]), [nx, ny] = [-(b[1] - a[1]) / long, (b[0] - a[0]) / long], m: Dot = [(a[0] + b[0]) / 2 + nx * 0.17, (a[1] + b[1]) / 2 + ny * 0.17];
    if (long < 1 || m[1] < 7 || Math.min(Math.abs(nx), Math.abs(ny)) < 1e-6 || kit.noise(m[0] * 0.5, m[1] * 0.5, 51) < 0.47 || near(...m).n < CUT.chip + 0.6) return;
    const n = normal(...m, one, two), color = painted(rock({ y: m[1], normal: n, spot: near(...m), own: 0.65, sky: Math.min(0.9, sky.at(...m, n) * 1.12 + 0.05), edge: edgeAt(kit, ...m) }), 0.4);
    const [p, q, r] = [a, b, m].map(([x, y]) => { const [u, v] = place(x, y); return net.put([u, v, height(x, y) + 0.1], n, color); });
    net.index.push(p!, q!, r!);
  });
  for (const { corners, one, two } of overlay(big, small)) {
    const [mx, my] = middle(corners);
    // Schollen, die weit über den Rand ragten, sähen dort aus wie Dornen.
    if (edgeAt(kit, mx, my) > 1 || my < LOW || my > TOP || corners.some(([x, y]) => edgeAt(kit, x, y) > 1.025)) continue;
    const { points, triangles } = refine(corners, mesh), spots = points.map(([x, y]) => glowing(near(x, y))), cut = contour(points, spots, triangles, [CUT.rim, CUT.foot]), known = new Map<string, number>(), own = 0.68 * one.own + 0.32 * two.own;
    const corner = (i: number, zone: number): number => {
      const key = `${i} ${zone}`, old = known.get(key);
      if (old !== undefined) return old;
      const [x, y] = points[i]!, spot = { ...near(x, y), n: spots[i]! }, n = normal(x, y, one, two), p: Place = { y, normal: n, spot, own, sky: zone < 1 ? sky.at(x, y, n) : 0, edge: edgeAt(kit, x, y) }, [u, v] = place(x, y);
      const at = net.put([u, v, height(x, y) - profile(spot.n, spot.w)], n, painted(colorOf(p, x, y, zone), zone ? 0.7 : 0.2 + 0.6 * Math.abs(own - 0.5)));
      known.set(key, at);
      return at;
    };
    ridges(corners, one, two);
    for (let i = 0; i < cut.length; i += 3) {
      const t = [cut[i]!, cut[i + 1]!, cut[i + 2]!], n = (spots[t[0]!]! + spots[t[1]!]! + spots[t[2]!]!) / 3, zone = [CUT.rim, CUT.foot].filter((level) => n < level).length;
      net.index.push(...t.map((k) => corner(k, zone)));
    }
  }
  back(net);
  return { rock: net.done(), glow: hot(lines, height) };
}
/** Heißer Kern in der Mitte der drei großen Risse, ein schmales Band aus eigenem Licht. Alles übrige Glühen ist gemalt. */
function hot(lines: ReturnType<typeof formOf>["lines"], height: (x: number, y: number) => number): BufferGeometry {
  const net = new Net(), color = painted([1, 0.5, 0.09], 0);
  for (const line of lines.slice(0, 3)) line.forEach(({ x, y, w }, i) => {
    const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, l = Math.hypot(b.x - a.x, b.y - a.y) || 1, z = height(x, y) - profile(0, w) + 0.25, half = 0.11 * w;
    const at = [1, -1].map((s) => net.put([x - (s * half * (b.y - a.y)) / l, y + (s * half * (b.x - a.x)) / l, z], [0, 0, 1], color))[0]!;
    if (i && y < TOP) net.index.push(at - 2, at - 1, at + 1, at - 2, at + 1, at);
  });
  return net.done();
}
/** Dunkler Grund hinter dem Netz: Durch Nähte schmaler als ein Bildpunkt blitzte sonst der helle Himmel. */
function back(net: Net): void {
  const [hx, hy] = EDGE.half, many = 28, z = STONE.at[2] - 6, put = (x: number, y: number) => net.put([x, y, z], [0, 0, 1], painted([0.006, 0.003, 0.002], 0)), mid = put(0, EDGE.mid);
  for (let i = 0; i <= many; i++) { const a = (i / many) * 2 * Math.PI, at = put(Math.cos(a) * hx * 0.84, EDGE.mid + Math.sin(a) * hy * 0.84); if (i) net.index.push(mid, at - 1, at); }
}
