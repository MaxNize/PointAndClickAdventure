// Gestell und Glas der Sanduhr: zwei gusseiserne Platten, vier gedrechselte Säulen, Messing am Hals. Oben und unten gleich, denn man dreht sie um.
import type { BufferGeometry, Object3D } from "three";
import { cast } from "../kit/fittings.ts";
import { spindle, walnut } from "../kit/joinery.ts";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { DEEP, FLOOR, glassAt, HIGH, NECK, WALL, WIDE } from "./form.ts";

const PLATE = 0.019, FOOT = 0.007, POST = WIDE / 2 - 0.021, CORNERS: readonly V2[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const both = (kit: Kit, g: BufferGeometry): BufferGeometry[] => [g, kit.place(g, { rotate: [180, 0, 0], at: [0, HIGH, 0] })];

function caps(kit: Kit): Object3D {
  const plate = kit.place(kit.extrude(kit.rect(WIDE, WIDE, 0.024, 5), { depth: PLATE - FOOT, bevel: 0.0035, segments: 2, rim: 0 }), { rotate: [-90, 0, 0], at: [0, FOOT, 0] });
  // Der Ring fasst den Rand des Glases
  const out = glassAt(DEEP) + WALL, seat = kit.lathe([[0, PLATE - 0.002], [out + 0.014, PLATE - 0.002], [out + 0.014, PLATE + 0.006], [out + 0.007, PLATE + 0.011], [out + 0.006, FLOOR + 0.001], [out + 0.0035, FLOOR + 0.004], [out + 0.0008, FLOOR + 0.002], [out + 0.0008, FLOOR - 0.003], [0, FLOOR - 0.003]], { segments: 64, bevel: 0, crease: 38 });
  const feet = CORNERS.map(([x, z]) => kit.place(kit.lathe([[0, 0], [0.009, 0], [0.0125, 0.003], [0.0125, 0.006], [0.0105, FOOT + 0.002], [0, FOOT + 0.002]], { segments: 18, bevel: 0 }), { at: [x * POST, 0, z * POST] }));
  return kit.mesh(kit.merge(...[plate, seat, ...feet].flatMap((g) => both(kit, cast(g, { wear: 0.85, dirt: 0.3, tone: 0.2 })))), "gusseisen");
}

/** Säulen mit Bauch in der Mitte und je zwei Ringen, dazu Messinghülsen an beiden Enden */
function posts(kit: Kit): Object3D[] {
  const half: V2[] = [[0.0085, PLATE - 0.001], [0.0085, 0.034], [0.0062, 0.037], [0.0062, 0.041], [0.0094, 0.045], [0.0094, 0.05], [0.0062, 0.054], [0.0055, 0.062], [0.0072, 0.1], [0.0086, 0.142], [0.0072, 0.182], [0.0055, 0.207], [0.0062, 0.216], [0.0092, 0.221], [0.0092, 0.226], [0.0066, 0.231], [0.0066, 0.241]];
  const whole: V2[] = [[0, half[0]![1]], ...half, [0.0098, NECK - 0.004], [0.0098, NECK + 0.004], ...half.map(([r, y]): V2 => [r, HIGH - y]).reverse(), [0, HIGH - half[0]![1]]];
  const wood = CORNERS.map(([x, z], i) => walnut(kit, kit.place(spindle(kit, whole, 18), { at: [x * POST, 0, z * POST] }), 0.42, { wear: 0.4, dirt: 0.35, seed: `sanduhr-${i}` }));
  const sleeve = kit.lathe([[0, PLATE - 0.001], [0.0128, PLATE - 0.001], [0.0128, PLATE + 0.004], [0.0104, PLATE + 0.007], [0.0104, PLATE + 0.012], [0, PLATE + 0.0125]], { segments: 20, bevel: 0, crease: 38 });
  const brass = CORNERS.flatMap(([x, z]) => both(kit, kit.place(sleeve, { at: [x * POST, 0, z * POST] })));
  // Am Hals sind beide Kolben mit einem Messingring und gewachstem Garn verbunden
  const r = glassAt(0.013) + WALL, ring = kit.lathe([[r - 0.003, NECK - 0.012], [r + 0.001, NECK - 0.013], [r + 0.0025, NECK - 0.0105], [r + 0.0005, NECK - 0.0075], [r + 0.0005, NECK + 0.0075], [r + 0.0025, NECK + 0.0105], [r + 0.001, NECK + 0.013], [r - 0.003, NECK + 0.012]], { segments: 36, bevel: 0, crease: 40 });
  const yarn = Array.from({ length: 4 }, (_, i) => kit.tube(kit.circle(r + 0.0011, 26).map(([x, z]): V3 => [x, NECK - 0.0051 + i * 0.0034, z]), 0.0018, { closed: true, radial: 6 }));
  return [kit.mesh(kit.merge(...wood), "holz"), kit.mesh(kit.merge(...[...brass, ring].map((g) => kit.paintWear(kit.paint(g, { tone: 0.1, dirt: 0.3 }), { amount: 0.75, radius: 0.003, dirt: 0.4 }))), "messing"), kit.mesh(kit.paint(kit.merge(...yarn), { tone: -0.55, dirt: 0.3 }), "stoff")];
}

/** Unruhe der mundgeblasenen Wand, außen und innen gleich */
const bulge = (kit: Kit, a: number, y: number): number => 0.0011 * (kit.noise(Math.cos(a) * 1.4 + 3, y * 17, Math.sin(a) * 1.4) - 0.5) * Math.min(1, Math.abs(y - NECK) / 0.05);

function glass(kit: Kit): Object3D {
  const n = 25, line = Array.from({ length: 2 * n + 1 }, (_, i): V2 => { const t = i / n - 1, h = Math.sign(t) * Math.abs(t) ** 1.5 * (DEEP + 0.002); return [glassAt(h), NECK + h]; });
  const shell = kit.deform(kit.lathe([...line.map(([r, y]): V2 => [r + WALL, y]), ...line.map(([r, y]): V2 => [r + 0.0006, y]).reverse()], { segments: 72, bevel: 0, crease: 60 }), (p) => { const r = Math.hypot(p.x, p.z), k = 1 + Math.max(0, bulge(kit, Math.atan2(p.z, p.x), p.y)) / r; p.x *= k; p.z *= k; });
  kit.paint(shell, { dirt: 0.06 });
  // Staub an der Fassung, Fingerspuren dort, wo man die Uhr zum Umdrehen anfasst
  kit.paint(shell, { dirt: 0.45, where: ([x, y, z]) => 0.8 * Math.exp(-(DEEP - Math.abs(y - NECK)) / 0.007) + 0.35 * Math.max(0, kit.noise(x * 60, y * 60, z * 60) - 0.6) });
  shell.userData.painted = true;
  const mesh = kit.mesh(shell, "glas");
  // Beide Kolben sind ein Netz. Aus dessen Größe gelesen, verschöbe sich das Bild so weit, dass der Sand neben seinem Rand stünde.
  mesh.userData.refract = 0.002;
  return mesh;
}

/** Ein weinendes Gesicht, von Hand unten vorn ins Glas geritzt. Maße in Metern um seine Mitte. */
function face(kit: Kit): Object3D {
  const S = 0.0128, Y = FLOOR + 0.046, arc = (x: number, y: number, r: number, from: number, to: number, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180, q = r * (1 + 0.06 * (kit.noise(a * 1.3, x * 900, 4) - 0.5)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  const drop = (x: number, y: number): V2[] => [[x, y], [x - 0.0011, y - 0.0024], [x, y - 0.0037], [x + 0.0011, y - 0.0024], [x, y]];
  const lines: V2[][] = [arc(0, 0, S, 96, 462, 30), arc(-0.0046, 0.0022, 0.0024, 200, 340, 6), arc(0.0048, 0.0026, 0.0024, 200, 340, 6), arc(0.0003, -0.0088, 0.0048, 28, 152, 8), drop(-0.0052, -0.0012), drop(0.0054, -0.001), drop(0.0062, -0.0062)];
  const on = (lift: number, drop: number) => ([x, y]: V2): V3 => { const h = Y + y - drop, r = glassAt(h - NECK) + WALL, a = x / r, q = r + Math.max(0, bulge(kit, Math.PI / 2 - a, h)) + lift; return [Math.sin(a) * q, h, Math.cos(a) * q]; };
  // Helle Rille mit dunkler Unterkante: So liest man sie vor dem dunklen Glas und später vor dem hellen Sand
  const groove = (lift: number, drop: number, color: string) => kit.paintColor(kit.merge(...lines.map((l) => kit.tube(l.map(on(lift, drop)), 0.0005, { radial: 5, bend: 0 }))), color, { occlusion: 0 });
  const cut = kit.merge(groove(0.0004, 0, "#eef4fa"), groove(0.0001, 0.0008, "#3a3148"));
  cut.userData.painted = true;
  return kit.mesh(cut, "bild", { castShadow: false });
}
export const stand = (kit: Kit): Object3D[] => [caps(kit), ...posts(kit), glass(kit), face(kit)];
