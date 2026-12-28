// Globus des Professors: einmal heruntergefallen, aus großen Scherben wieder zusammengeklebt. Eine fehlt, dort sieht man das Gestell innen.
// Küsten sind nur angedeutet, keine ist wiederzuerkennen (docs/licht-professorenzimmer.md). Ursprung: Mitte der Standfläche.
import type { BufferGeometry } from "three";
import { cast } from "../kit/fittings.ts";
import { defineAsset } from "../kit/index.ts";
import { walnut } from "../kit/joinery.ts";
import { bead } from "../kit/mend.ts";
import { finish, type V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

const R = 0.205, MID: V3 = [0, 1, 0], COUNT = 21, LEAN = 21;
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (v: V3): V3 => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Zwischen a und b, Anteil t */
const lerp = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], times = (a: V3, k: number): V3 => [a[0] * k, a[1] * k, a[2] * k];
type Corner = { at: V3; of: number[] };
/** Bruchstücke einer Kugel: jede Scherbe um eine Mitte, Ecken dort, wo drei zusammenstoßen */
export function broken(random: () => number, count = COUNT): { seeds: V3[]; corners: Corner[] } {
  const seeds = Array.from({ length: count }, (_, i): V3 => { const y = 1 - (2 * (i + 0.5)) / count, a = i * 2.39996 + (random() - 0.5) * 2.6, r = Math.sqrt(1 - y * y); return unit([Math.cos(a) * r, y + (random() - 0.5) * 0.5, Math.sin(a) * r]); }), corners: Corner[] = [];
  for (let i = 0; i < count; i++) for (let j = i + 1; j < count; j++) for (let k = j + 1; k < count; k++) {
    const n = unit(cross(minus(seeds[j], seeds[i]), minus(seeds[k], seeds[i])));
    for (const s of [1, -1]) { const at: V3 = [n[0] * s, n[1] * s, n[2] * s], near = dot(at, seeds[i]); if (seeds.every((q, m) => m === i || m === j || m === k || dot(at, q) < near + 1e-9)) corners.push({ at, of: [i, j, k] }); }
  }
  return { seeds, corners };
}
/** Eine Scherbe als gewölbte Schale, `r` außen, 5 mm dick */
function shell(c: V3, ring: V3[], r: number): BufferGeometry {
  const points: number[] = [], index: number[] = [], n = 9;
  for (const [side, q] of [[1, r], [-1, r - 0.005]]) ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], start = points.length / 3, on = (u: number, v: number) => times(unit(u + v ? lerp(c, lerp(a, b, v / (u + v)), u + v) : c), q);
    const at = (row: number, col: number) => start + (row * (row + 1)) / 2 + col;
    for (let row = 0; row <= n; row++) for (let col = 0; col <= row; col++) points.push(...on((row - col) / n, col / n));
    for (let row = 0; row < n; row++) for (let col = 0; col <= row; col++) for (const t of [[at(row, col), at(row + 1, col), at(row + 1, col + 1)], ...(col < row ? [[at(row, col), at(row + 1, col + 1), at(row, col + 1)]] : [])]) index.push(...(side > 0 ? t : [t[0], t[2], t[1]]));
  });
  return finish({ points, index }, { crease: 60 });
}
/** Ecken einer Scherbe, von außen gegen den Uhrzeigersinn */
function ringOf(c: V3, all: Corner[]): V3[] {
  const u = unit(cross(Math.abs(c[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0], c)), v = cross(c, u);
  return all.map((o) => o.at).sort((a, b) => Math.atan2(dot(a, v), dot(a, u)) - Math.atan2(dot(b, v), dot(b, u)));
}
/** Wie weit Land über dem Meer steht, unter 0 ist Wasser */
const land = (kit: Kit, p: V3): number => { const [a, b, c] = unit(p); return kit.noise(a * 1.9 + 4, b * 1.9, c * 1.9 + 9) + 0.3 * kit.noise(a * 6, b * 6, c * 6 + 3) - 0.66; };
/** Trennt Land und Meer an den Dreiecken: vergilbtes Papier und stumpfes Blaugrau */
function chart(kit: Kit, g: BufferGeometry): { paper: BufferGeometry; sea: BufferGeometry } {
  const p = g.attributes.position, index = g.index!, dry: number[] = [], wet: number[] = [];
  for (let i = 0; i < index.count; i += 3) {
    const t = [0, 1, 2].map((k) => index.getX(i + k)), mid = [0, 1, 2].map((k) => t.reduce((sum, v) => sum + p.getComponent(v, k), 0) / 3) as [number, number, number];
    (land(kit, mid) > 0 ? dry : wet).push(...t);
  }
  const pick = (list: number[]) => { const part = g.clone(); part.setIndex(list); part.userData.painted = true; return part; };
  const paper = kit.paint(kit.paint(pick(dry), { tone: 0.55, dirt: 0.1 }), { tone: -0.45, where: (v) => 1 - land(kit, v) * 14 }), sea = kit.paint(pick(wet), { tone: 0.1, dirt: 0.15 });
  for (const part of [paper, sea]) kit.paint(part, { dirt: 0.5, tone: -0.4, where: ([x, y, z]) => Math.max(0, kit.noise(x * 13, y * 13, z * 13) - 0.6) * 2 });
  return { paper, sea };
}
function ball(kit: Kit) {
  const random = kit.rng("erdkugel-3"), { seeds, corners } = broken(random), facing = unit([0.42, 0.18, 0.9]);
  const gone = seeds.reduce((best, s, i) => (dot(s, facing) > dot(seeds[best], facing) ? i : best), 0);
  const shells = seeds.flatMap((c, i) => (i === gone ? [] : [shell(c, ringOf(c, corners.filter((o) => o.of.includes(i))), R + (random() - 0.5) * 0.007)]));
  const seams = corners.flatMap((a, i) => corners.slice(i + 1).flatMap((b) => {
    if (a.of.filter((k) => b.of.includes(k)).length < 2) return [];
    const line = Array.from({ length: 6 }, (_, k) => times(unit(lerp(a.at, b.at, k / 5)), R));
    return [bead(kit, line, { r: 0.0046, normal: unit(line[2]), step: 0.016, high: 0.75, low: 0.8, seed: i })];
  }));
  return { ...chart(kit, kit.merge(shells)), seams: kit.merge(seams) };
}
/** Gestell innen und Halbbogen außen, an dem die Kugel hängt */
function brass(kit: Kit): BufferGeometry[] {
  const arc = (r: number, from: number, to: number, n = 26) => Array.from({ length: n + 1 }, (_, i): V3 => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [Math.cos(a) * r, Math.sin(a) * r, 0]; });
  const knob = kit.lathe([[0, 0], [0.012, 0], [0.012, 0.01], [0.007, 0.016], [0.011, 0.024], [0, 0.032]], { segments: 12, bevel: 0 });
  return [kit.tube(arc(R + 0.02, 88, 272), 0.006, { profile: [[-0.0035, -0.011], [0.0035, -0.011], [0.0035, 0.011], [-0.0035, 0.011]], normal: [0, 0, 1] }), kit.tube([[0, -R - 0.024, 0], [0, R + 0.024, 0]], 0.0045, { radial: 8 }), kit.place(knob, { at: [0, R + 0.014, 0] })];
}
const cage = (kit: Kit): BufferGeometry[] => [0, 60, 120].map((turn) => kit.place(kit.tube(kit.circle(R - 0.03, 24).map(([x, y]): V3 => [x, y, 0]), 0.005, { radial: 6, closed: true }), { rotate: [0, turn, 0] })).concat(kit.place(kit.tube(kit.circle(R - 0.03, 24).map(([x, y]): V3 => [x, y, 0]), 0.005, { radial: 6, closed: true }), { rotate: [90, 0, 0] }));
function stand(kit: Kit): BufferGeometry[] {
  const post = kit.lathe([[0, 0.1], [0.05, 0.1], [0.056, 0.13], [0.034, 0.16], [0.026, 0.2], [0.03, 0.3], [0.042, 0.38], [0.047, 0.42], [0.03, 0.46], [0.022, 0.52], [0.024, 0.64], [0.038, 0.68], [0.038, 0.7], [0.016, 0.735], [0.014, 0.775], [0, 0.775]], { segments: 22, bevel: 0 });
  const foot = kit.extrude([[0.02, 0.1], [0.02, 0.175], [0.07, 0.15], [0.13, 0.075], [0.19, 0.042], [0.2, 0.02], [0.19, 0], [0.165, 0], [0.15, 0.022], [0.1, 0.05], [0.06, 0.1]], { depth: 0.032, bevel: 0.006, segments: 2, rim: 0 });
  return [post, ...[90, 210, 330].map((turn) => kit.place(kit.place(foot, { at: [0, 0, -0.016] }), { rotate: [0, turn, 0] }))];
}
export default defineAsset({
  id: "professor-globus",
  budget: { triangles: 35000, size: [0.47, 1.25, 0.46], tolerance: 0.08 },
  build(kit) {
    kit.ambient({ distance: 0.12, growth: 0.1, wall: false });
    const { paper, sea, seams } = ball(kit), hang = (g: BufferGeometry) => Object.assign(kit.place(g, { at: MID, rotate: [0, 0, -LEAN] }), { userData: { ...g.userData } });
    const mended = bead(kit, [[-0.02, 0.29, 0.028], [0.006, 0.31, 0.031], [0.02, 0.335, 0.032]], { r: 0.006, step: 0.012 });
    return kit.group(kit.mesh(hang(paper), "papier"), kit.mesh(hang(sea), "stein"), kit.mesh(hang(kit.paint(seams, { tone: -0.1, wear: 0.4 })), "papier"), kit.mesh(hang(cast(kit.merge(brass(kit)), { wear: 0.6, dirt: 0.35 })), "messing"), kit.mesh(hang(kit.merge(cage(kit))), "gusseisen"), kit.mesh(kit.merge(stand(kit).map((g) => walnut(kit, g, 0.15))), "holz-dunkel"), kit.mesh(mended, "papier"));
  },
});
