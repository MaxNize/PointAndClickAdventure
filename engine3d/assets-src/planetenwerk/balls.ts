// Sechs Kugeln, jede am Metall zu erkennen: Blei gegossen und verbeult, Zinn gedreht, Eisen geschmiedet und rostig, Kupfer aus Bahnen
// gelötet mit Grünspan, Silber halb blank und halb angelaufen, in der Mitte Gold mit Strahlenkranz. Mitte im Ursprung, Pole auf der Achse.
import type { BufferGeometry, Vector3 } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { RAD, own, polar, turn } from "./parts.ts";

export type Ball = { material: MaterialName; body: BufferGeometry[]; /** Farbe des Fadens, der glimmt, wenn von diesem Metall die Rede ist */ glow?: MaterialName };
/** Kugel als Drehteil. `shape` verändert den Halbmesser je Breitengrad (−1 bis 1) */
const globe = (kit: Kit, r: number, steps: number, segments: number, shape: (h: number) => number = () => 1): BufferGeometry =>
  turn(kit, Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (i / steps) * Math.PI, q = r * shape(-Math.cos(a)); return [i === 0 || i === steps ? 0 : Math.sin(a) * q, -Math.cos(a) * q]; }), segments);
const near = (d: number, w: number): number => Math.max(0, 1 - Math.abs(d) / w);
const dent = (p: Vector3, [x, y, z]: readonly [number, number, number], size: number, deep: number): number => { const d = Math.hypot(p.x - x, p.y - y, p.z - z) / size; return d < 1 ? deep * (1 - d * d) ** 2 : d < 1.35 ? -deep * 0.3 * Math.sin(((d - 1) / 0.35) * Math.PI) : 0; };
/** Punkte auf der Kugel, gleichmäßig verstreut */
const spots = (kit: Kit, name: string, count: number, r: number) => { const random = kit.rng(name); return Array.from({ length: count }, () => { const h = random() * 2 - 1, a = random() * 360, [x, y] = polar(Math.sqrt(1 - h * h) * r, a); return { at: [x, y, h * r] as const, size: 0.25 + random() * 0.75 }; }); };
const pitted = (kit: Kit, g: BufferGeometry, list: ReturnType<typeof spots>, size: number, deep: number): BufferGeometry =>
  kit.deform(g, (p) => { const less = list.reduce((sum, s) => sum + dent(p, s.at, s.size * size, s.size * deep), 0); p.multiplyScalar(1 - less / p.length()); });

function lead(kit: Kit, r: number): Ball {
  const seam = (p: Vector3) => near(p.y, 0.006) * 0.0035;
  const body = kit.deform(pitted(kit, globe(kit, r, 30, 56), spots(kit, "blei", 26, r), 0.07, 0.0075), (p) => { p.multiplyScalar(1 + seam(p) / r + (kit.noise(p.x * 14, p.y * 14, p.z * 14) - 0.5) * 0.03); });
  return { material: "eisen-matt", glow: "leuchten-mond", body: [own(kit.paint(kit.paint(body, { tone: -1, wear: 0 }), { dirt: 0.85, where: ([x, y, z]) => kit.noise(x * 11, y * 11, z * 11) }))] };
}
function tin(kit: Kit, r: number): Ball {
  const bands = [-0.72, -0.5, -0.3, 0.3, 0.46, 0.7], shape = (h: number) => 1 - bands.reduce((sum, b, i) => sum + (Math.abs(h - b) < (i % 2 ? 0.035 : 0.06) ? 0.022 : 0), 0);
  const body = globe(kit, r, 46, 44, shape);
  return { material: "eisen-matt", glow: "leuchten-mond", body: [own(kit.paint(kit.paint(body, { tone: 0.75, wear: 0.95 }), { dirt: 0.7, where: ([, , z]) => (bands.some((b, i) => Math.abs(z / r - b) < (i % 2 ? 0.04 : 0.065)) ? 1 : 0) }))] };
}
function iron(kit: Kit, r: number): Ball {
  const body = pitted(kit, globe(kit, r, 28, 48), spots(kit, "eisen", 46, r), 0.04, 0.0035), strap = turn(kit, [[r - 0.004, -0.017], [r + 0.0045, -0.017], [r + 0.006, -0.012], [r + 0.006, 0.012], [r + 0.0045, 0.017], [r - 0.004, 0.017]], 48);
  const heads = Array.from({ length: 14 }, (_, i) => { const deg = (i / 14) * 360; return kit.place(kit.lathe([[0, 0], [0.0062, 0], [0.005, 0.0035], [0, 0.005]], { segments: 8, bevel: 0 }), { at: polar(r + 0.0055, deg, i % 2 ? 0.0085 : -0.0085), rotate: [0, 0, deg - 90] }); });
  return { material: "nietenstahl", body: [...[body, strap].map((g) => own(kit.paint(kit.paint(g, { tone: -0.35, wear: 0.3 }), { dirt: 1, wear: 0, where: ([x, y, z]) => Math.max(0, kit.noise(x * 13, y * 13, z * 13 + 8) - 0.3) * 2.6 }))), ...heads.map((g) => own(kit.paint(g, { wear: 0.7 })))] };
}
function copper(kit: Kit, r: number): Ball {
  const gores = 8, seam = (x: number, y: number) => { const a = (Math.atan2(y, x) / RAD + 360) % (360 / gores); return near(Math.min(a, 360 / gores - a), 4); };
  const body = kit.deform(globe(kit, r, 28, 64), (p) => { p.multiplyScalar(1 + (0.012 * seam(p.x, p.y) + 0.012 * Math.abs(p.z / r) ** 24)); });
  return { material: "kupfer", body: [own(kit.paint(kit.paint(body, { tone: 0.7, wear: 0.75 }), { dirt: 1, wear: 0, where: ([x, y, z]) => 0.75 * seam(x, y) + 2.2 * Math.max(0, kit.noise(x * 9 + 4, y * 9, z * 9) - 0.46) + near(z / r - 1, 0.6) * 0.8 }))] };
}
function silver(kit: Kit, r: number): Ball {
  const body = pitted(kit, globe(kit, r, 34, 56), spots(kit, "silber", 24, r), 0.05, 0.0062);
  // Der Mond im Metall: eine Hälfte poliert, die andere schwarz angelaufen, der Rand läuft weich über die Krater
  const dark = (x: number, y: number, z: number) => Math.min(1, Math.max(0, ((x * 0.35 - y * 0.8 - z * 0.15) / r - 0.12 + (kit.noise(x * 16, y * 16, z * 16) - 0.5) * 0.5) * 4));
  return { material: "stahl-blank", body: [own(kit.paint(kit.paint(body, { tone: 0.7, wear: 1 }), { dirt: 1, wear: 0, tone: -1, where: ([x, y, z]) => dark(x, y, z) }))] };
}
/** Strahlenkranz: gerade und geflammte Strahlen im Wechsel */
function rays(kit: Kit, r: number): BufferGeometry[] {
  return Array.from({ length: 24 }, (_, i) => {
    const wavy = i % 2 === 1, long = wavy ? 0.15 : 0.19, wide = wavy ? 0.023 : 0.028, n = wavy ? 9 : 1;
    const edge = (side: number): V2[] => Array.from({ length: n + 1 }, (_, k): V2 => { const s = k / n; return [r - 0.014 + (long + 0.014) * s, side * wide * (1 - s * 0.94) + (wavy ? 0.013 * Math.sin(s * 6.6) * Math.min(1, s * 3) : 0)]; });
    return own(kit.paint(kit.place(kit.extrude([...edge(-1), ...edge(1).reverse()], { depth: 0.014, bevel: 0.004, segments: 1, rim: 0, center: true }), { rotate: [0, 0, i * 15] }), { wear: 0.1, tone: wavy ? -0.1 : 0.2 }));
  });
}
export function sun(kit: Kit, r: number): BufferGeometry[] {
  const collar = turn(kit, [[r - 0.006, -0.014], [r + 0.007, -0.011], [r + 0.011, 0], [r + 0.007, 0.011], [r - 0.006, 0.014]], 72);
  return [own(kit.paint(kit.paint(globe(kit, r, 32, 64), { tone: -0.25, wear: 0.05 }), { dirt: 0.5, where: ([x, y, z]) => 0.8 * near(z, 0.05) + 0.5 * Math.max(0, kit.noise(x * 6, y * 6, z * 6) - 0.5) })), own(kit.paint(collar, { tone: 0.4 })), ...rays(kit, r)];
}
export const BALLS: Record<string, (kit: Kit, r: number) => Ball> = { blei: lead, zinn: tin, eisen: iron, kupfer: copper, silber: silver };
/** Eingelegter Faden rund um die Kugel, er kann glimmen */
export const thread = (kit: Kit, r: number, z: number): BufferGeometry => { const q = Math.sqrt(r * r - z * z); return turn(kit, [[q - 0.003, z - 0.0035], [q + 0.0035, z - 0.003], [q + 0.0035, z + 0.003], [q - 0.003, z + 0.0035]], 48); };
