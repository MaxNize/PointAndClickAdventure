// Die Pilgerstadt: Reihen von Häusern am Hang, dazwischen Gassen und der Pilgerweg, darüber die Bauten, an denen man sich zurechtfindet.
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { ground, floorAt, fogAt, lanterns, wayAt } from "./ground.ts";
import { house } from "./houses.ts";
import { rgb, scaleAt } from "./painting.ts";
import { lamp, lit, onGround, type Place, type Scenery, type Tint, turned } from "./scenery.ts";

/** Hier stehen große Bauten, da ist kein Platz für Häuser, zuletzt das freie Feld vor dem Ring um das Incendium: Lage in der Öffnung, Tiefe, halbe Breite und halbe Tiefe in Metern */
const PLOTS: readonly (readonly [x: number, depth: number, w: number, d: number])[] = [[0.4, 27, 0.75, 1.1], [-0.17, 27.4, 0.6, 0.6], [0.66, 32.4, 0.3, 0.4], [-0.36, 24.4, 0.3, 0.4], [0.78, 34.6, 0.4, 0.5], [0.05, 35.9, 2.15, 1.6], [-0.24, 20.6, 0.62, 0.35], [0.7, 24.2, 1.5, 0.3], ...[[-1.75, 31, 0.3, 0.4], [-2.3, 26.5, 0.5, 0.5], [-3.1, 32.5, 0.3, 0.4], [1.7, 29.5, 0.5, 0.5], [2.35, 33, 0.3, 0.4], [3.05, 27, 0.3, 0.4]] as const];
const free = (x: number, d: number, w: number): boolean => Math.abs(x - wayAt(d)) * scaleAt(-d) > w / 2 + 0.15 && PLOTS.every(([px, pd, pw, deep]) => Math.abs(x - px) * scaleAt(-d) > pw + w / 2 || Math.abs(d - pd) > deep + 0.15);
const SHAFT = rgb(0x6a3a38), HELM = rgb(0x3a2430), COPPER = rgb(0x4a4238);
type Site = { s: Scenery; kit: Kit; at: Place; fog: number };
const site = (s: Scenery, kit: Kit, x: number, depth: number, turn = 0): Site => ({ s, kit, at: onGround(x, floorAt(x, depth), depth, turn), fog: fogAt(depth) });
const skin = (own: readonly [number, number, number], fog: number) => (n: V3, p: V3): Tint => lit(own, n, Math.max(0.03, fog + 0.12 - p[1] * 0.14));
const round = ({ s, kit, at, fog }: Site, line: readonly (readonly [number, number])[], x: number, z: number, own = SHAFT, segments = 16): void => s.solid(at, turned(kit, line, segments, x, z), skin(own, fog));

/** Rundturm mit Kranz und geschwungenem Helm */
function spire(o: Site, x: number, z: number, r: number, h: number, roof: number, own = HELM): void {
  round(o, [[r, 0], [r * 0.92, h], [r * 1.18, h + 0.02], [r * 1.18, h + 0.06], [r * 0.9, h + 0.07]], x, z);
  round(o, [[r * 1.3, h + 0.05], [r * 0.95, h + roof * 0.12], [r * 0.5, h + roof * 0.42], [r * 0.2, h + roof * 0.75], [0.008, h + roof], [0.006, h + roof * 1.18], [0, h + roof * 1.2]], x, z, own);
  for (const [a, y] of [[-0.25, 0.8], [0.3, 0.55]] as const) o.s.arch(o.at, x + a * r, h * y, z + r * 1.01, 0.045, 0.1, lamp(a < 0 ? 1 : 4, 0.9, o.fog));
}
/** Pilgerhalle: Langhaus mit Strebepfeilern, zwei Türme, dazwischen der Dachreiter */
function hall(s: Scenery, kit: Kit): void {
  const o = site(s, kit, 0.4, 27, -0.25), { at, fog } = o, wall = skin(SHAFT, fog), roof = skin(HELM, fog);
  s.box(at, [0, 0, -0.1], [0.62, 0.5, 1.5], wall);
  s.face(at, [[-0.31, 0.5, 0.65], [0.31, 0.5, 0.65], [0, 0.95, 0.65]], wall);
  s.face(at, [[0, 0.96, 0.67], [0.35, 0.47, 0.67], [0.35, 0.47, -0.85], [0, 0.96, -0.85]], roof);
  s.face(at, [[-0.35, 0.47, 0.67], [0, 0.96, 0.67], [0, 0.96, -0.85], [-0.35, 0.47, -0.85]], roof);
  s.pane(at, 0, 0.955, 0.6, 0.02, 0.012, lit(rgb(0xffc890), [0.4, 0.4, -0.8], fog));
  for (const x of [-0.42, 0.42]) { spire(o, x, 0.56, 0.13, x < 0 ? 0.98 : 0.86, x < 0 ? 0.72 : 0.6); }
  spire(o, 0, -0.3, 0.055, 1.02, 0.55);
  for (const x of [-0.15, 0, 0.15]) s.arch(at, x, 0.16, 0.656, 0.07, 0.22, lamp(1, 0.9, fog));
  s.solid(at, kit.place(kit.lathe([[0, 0], [0.085, 0], [0, 0.012]], { segments: 14, bevel: 0 }), { at: [0, 0.6, 0.66], rotate: [90, 0, 0] }), lamp(1, 1, fog));
  s.arch(at, 0, 0, 0.66, 0.1, 0.14, lamp(0, 0.7, fog));
}
/** Badehaus der Pilger mit flacher Kuppel und Laterne */
function baths(s: Scenery, kit: Kit, x = -0.17, depth = 27.4): void {
  const o = site(s, kit, x, depth), r = 0.42;
  round(o, [[r, 0], [r, 0.34], [r * 1.08, 0.36], [r * 1.08, 0.4], [r * 0.95, 0.41]], 0, 0, SHAFT, 26);
  round(o, [[r, 0.4], [r * 0.94, 0.56], [r * 0.74, 0.72], [r * 0.42, 0.83], [0.09, 0.87], [0.08, 0.99], [0.11, 1], [0.05, 1.1], [0.008, 1.2], [0.006, 1.32], [0, 1.33]], 0, 0, COPPER, 26);
  for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) s.arch(o.at, Math.sin(a) * r, 0.1, Math.cos(a) * r + 0.01, 0.06 * Math.cos(a), 0.18, lamp(a === 0 ? 0 : 2, 0.8, o.fog));
  s.pane(o.at, 0, 0.9, 0.09, 0.05, 0.07, lamp(1, 1, o.fog));
}
/** Stadttor am Pilgerweg, schräg von oben gesehen */
function gate(s: Scenery, kit: Kit): void {
  const o = site(s, kit, wayAt(20.6), 20.6, 0.12), { at, fog } = o, wall = skin(SHAFT, fog);
  for (const x of [-0.27, 0.27]) spire(o, x, 0, 0.12, 0.52, 0.34);
  s.box(at, [-0.12, 0, 0], [0.1, 0.34, 0.16], wall); s.box(at, [0.12, 0, 0], [0.1, 0.34, 0.16], wall); s.box(at, [0, 0.26, 0], [0.34, 0.16, 0.16], wall);
  for (let i = 0; i < 5; i++) s.box(at, [-0.14 + i * 0.07, 0.42, 0.05], [0.036, 0.035, 0.04], wall);
  s.pane(at, 0, 0.3, 0.085, 0.035, 0.06, lamp(0, 1, fog)); s.pane(at, 0, 0.02, -0.02, 0.14, 0.2, lamp(1, 0.35, fog));
  // Stadtmauer nach beiden Seiten
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) { const x = side * (0.52 + i * 0.3); s.box(at, [x, -0.04 * i, 0], [0.31, 0.24, 0.08], wall); for (const k of [-0.1, 0, 0.1]) s.box(at, [x + k, 0.24 - 0.04 * i, 0], [0.05, 0.035, 0.08], wall); }
}
/** Alte Wasserleitung auf Bögen. Durch sie hindurch sieht man die Stadt. */
function aqueduct(s: Scenery, kit: Kit): void {
  const o = site(s, kit, 0.7, 24.2, 0.1), bays = 7, bay = 0.46, r = 0.18, h = 0.95, wall = skin(SHAFT, o.fog - 0.05), long = bays * bay;
  const holes = Array.from({ length: bays }, (_, i) => { const m = (i + 0.5) * bay, arc = Array.from({ length: 9 }, (_, k): [number, number] => [m + Math.cos((Math.PI * k) / 8) * r, 0.62 + Math.sin((Math.PI * k) / 8) * r]); return [[m - r, -0.45], [m + r, -0.45], ...arc].reverse() as [number, number][]; });
  s.solid(o.at, kit.place(kit.extrude({ outline: [[0, -0.5], [long, -0.5], [long, h], [0, h]], holes }, { depth: 0.12, bevel: 0, rim: 0 }), { at: [-long / 2, 0, 0] }), wall);
  s.box(o.at, [0, h, 0.06], [long, 0.035, 0.17], wall);
  s.pane(o.at, 0, h + 0.034, 0.06, long, 0.014, lit(rgb(0xffc890), [0.4, 0.4, -0.8], o.fog));
}
/** Windmühle am rechten Rand, neben dem Ring vor dem Himmel */
function mill(s: Scenery, kit: Kit): void {
  const o = site(s, kit, 0.78, 34.6), { at, fog } = o, dark = lit(HELM, [0, 0, 1], fog * 0.75);
  round(o, [[0.17, 0], [0.11, 0.52], [0.14, 0.53], [0.13, 0.58], [0.08, 0.68], [0, 0.72]], 0, 0);
  for (const a of [0.35, 1.92, 3.49, 5.06]) { const [c, n] = [Math.cos(a), Math.sin(a)], q = (l: number, w: number): V3 => [c * l - n * w, 0.56 + n * l + c * w, 0.17]; s.face(at, [q(0.02, -0.008), q(0.44, -0.008), q(0.44, 0.008), q(0.02, 0.008)], dark); s.face(at, [q(0.12, 0.008), q(0.44, 0.008), q(0.44, 0.075), q(0.12, 0.075)], dark); }
  s.pane(at, 0, 0.2, 0.16, 0.04, 0.06, lamp(2, 0.9, fog));
}

export function town(kit: Kit, s: Scenery): void {
  const random = kit.rng("pilgerstadt-saal");
  ground(kit, s, lanterns(kit));
  hall(s, kit); baths(s, kit); gate(s, kit); aqueduct(s, kit); mill(s, kit);
  spire(site(s, kit, 0.66, 32.4), 0, 0, 0.13, 1, 0.8, COPPER);
  spire(site(s, kit, -0.36, 24.4), 0, 0, 0.12, 0.85, 0.55);
  // Seitlich, nur aus gedrehter Kamera zu sehen
  baths(s, kit, -2.3, 26.5); baths(s, kit, 1.7, 29.5);
  for (const [x, depth, h, roof, own] of [[-1.75, 31, 0.95, 0.75, HELM], [-3.1, 32.5, 1.1, 0.6, COPPER], [2.35, 33, 1.15, 0.8, HELM], [3.05, 27, 0.8, 0.6, COPPER]] as const) spire(site(s, kit, x, depth), 0, 0, 0.13, h, roof, own);
  for (let row = 0, depth = 17.6; depth < 36.8; row++, depth += row % 3 === 0 ? 0.95 : 0.62) for (let x = -5; x < 5;) {
    const plain = Math.abs(x) > 3.7, k = scaleAt(-depth), w = plain ? 0.3 + random() * 0.25 : 0.19 + random() * 0.17, gap = random() < 0.16 ? 0.16 : 0.02, at = x + w / 2 / k, d = depth + (random() - 0.5) * 0.25;
    x += (w + gap) / k;
    if (!free(at, d, w)) continue;
    house(s, onGround(at, floorAt(at, d) - 0.04, d, (random() - 0.5) * 0.7), { w, h: 0.17 + random() ** 2 * 0.24, d: 0.24 + random() * 0.16, rise: 0.1 + random() * 0.12, fog: fogAt(d), random, plain });
  }
}
