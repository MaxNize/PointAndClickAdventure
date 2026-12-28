// Schnee auf allem, was oben flach ist: dick auf der Mauerkrone, dünner auf Pfeiler, Kranz, Inschrift, Lukendach und die Haube auf dem Prellstein.
import type { BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { AXIS, CROWN, GATE, PIER, YARD } from "../tore-huelle/plan.ts";
import { smooth } from "./drift.ts";
import { BOLLARD, ease } from "./heights.ts";
import { roofCap } from "./roof.ts";

/** Polster längs einer Kante: `at(t)` ist die Mitte seiner Unterseite, `up` und `out` seine Achsen, `deep` die Tiefe, `thick` die Dicke */
type Pillow = { at(t: number): V3; up(t: number): V3; out: V3; long: number; deep: number; thick(t: number): number; /** heller als sonst, 0 bis 1 */ glow?: number };
/** Vorn hängt das Polster ein wenig über. */
function pillow(kit: Kit, { at, up, out, long, deep, thick, glow = 0 }: Pillow): BufferGeometry {
  const n = Math.max(6, Math.round(long / 0.035)), m = 8, points: V3[] = [], colors: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = at(t), u = up(t), high = thick(t) * Math.sqrt(ease(0, 0.14 / long + 0.03, t) * ease(1, 0.97 - 0.14 / long, t));
    for (let k = 0; k <= m; k++) {
      // Von der hinteren Unterkante über den Rücken zur vorderen
      const a = Math.PI * (1 - k / m), lip = 0.72 + 0.62 * kit.noise(c[0] * 4.5, c[1] * 4.5, 1, 3), q = (deep / 2) * Math.cos(a) * (Math.cos(a) > 0 ? lip : 1), h = high * Math.sin(a) ** 0.62 * (0.86 + 0.28 * kit.noise(c[0] * 6 + q * 9, c[1] * 6, q * 14, 5)) - 0.004;
      points.push([c[0] + u[0] * h + out[0] * q, c[1] + u[1] * h + out[1] * q, c[2] + u[2] * h + out[2] * q]);
      colors.push(0.5 + 0.5 * Math.sin(a), 0, 0.64, 0.46 + 0.4 * glow + 0.3 * Math.sin(a) ** 0.5 - 0.16 * Number(k > m - 2));
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const p = i * (m + 1) + k; index.push(p, p + 1, p + m + 2, p, p + m + 2, p + m + 1); }
  return smooth(points, colors, index);
}
const FLAT: Pick<Pillow, "up" | "out"> = { up: () => [0, 1, 0], out: [0, 0, 1] };
const shelf = (kit: Kit, x0: number, x1: number, y: number, z0: number, z1: number, high: number, seed: number, glow = 0): BufferGeometry => pillow(kit, { ...FLAT, glow, long: x1 - x0, deep: z1 - z0, at: (t) => [x0 + (x1 - x0) * t, y, (z0 + z1) / 2], thick: (t) => high * (0.45 + 0.35 * glow + (1.1 - 0.7 * glow) * kit.noise((x0 + (x1 - x0) * t) * 1.9, seed, 1, 4)) });

/** Schneehaube auf dem Prellstein, vom Wind ein wenig nach rechts geschoben */
function bonnet(kit: Kit): BufferGeometry {
  const { x, z, top } = BOLLARD, n = 40, m = 12, R = 0.172, points: V3[] = [], colors: number[] = [], index: number[] = [];
  for (let k = 0; k <= m; k++) for (let i = 0; i < n; i++) {
    const a = -(i * 2 * Math.PI) / n, t = k / m, [c, s] = [Math.cos(a), Math.sin(a)], lump = 0.9 + 0.2 * kit.noise(c * 1.6 + 5, s * 1.6, t * 2, 6), low = 0.05 + 0.035 * kit.noise(c * 2.2, s * 2.2, 9, 5);
    // Unten rollt der Rand nach innen, sonst schwebte er über der Kappe.
    const bulge = t < 0.25 ? 0.86 + 0.14 * Math.sin((t / 0.25) * (Math.PI / 2)) : Math.cos(((t - 0.25) / 0.75) * (Math.PI / 2)), r = R * bulge * lump, h = t < 0.25 ? -low + low * (t / 0.25) : 0.1 * Math.sin(((t - 0.25) / 0.75) * (Math.PI / 2)) ** 0.9;
    points.push([x + c * r + 0.022 * t, top + h * (1 + 0.12 * c * t), z + s * r]);
    colors.push(0.4 + 0.6 * ease(0, 0.35, t), 0, 0.64, 0.4 + 0.36 * ease(0, 0.4, t));
  }
  for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, p = k * n; index.push(p + i, p + j, p + n + j); if (k < m - 1) index.push(p + i, p + n + j, p + n + i); }
  return smooth(points, colors, index);
}

/** Schneereste auf den Keilsteinen des Tors: oben auf jedem Stein, zur Seite hin dünner */
function wreath(kit: Kit, from: number, to: number): BufferGeometry[] {
  const roll = kit.rng(`kranz-${from}`);
  return Array.from({ length: to - from }, (_, k) => from + k).flatMap((i) => {
    const a0 = ((i + 0.06) * 2 * Math.PI) / 28, a1 = ((i + 0.94) * 2 * Math.PI) / 28, r = i % 2 ? 2.7 : 2.6, steep = Math.sin((a0 + a1) / 2), at = (t: number): V3 => { const a = a1 + (a0 - a1) * t; return [AXIS + r * Math.cos(a), GATE.y + r * Math.sin(a), -0.005]; };
    if (steep < 0.55 || roll() < 0.14) return [];
    return [pillow(kit, { at, out: [0, 0, 1], up: () => [0, 1, 0], long: r * (a1 - a0), deep: 0.115 + 0.018 * Number(i % 2 === 0), thick: () => (0.02 + 0.035 * roll()) * ease(0.5, 0.95, steep) + 0.006 })];
  });
}

/** Hauben, je Gruppe ein Netz: Name und Körper */
export function caps(kit: Kit): [string, BufferGeometry][] {
  const roll = kit.rng("krone-schnee"), out: [string, BufferGeometry][] = [], { low, high, from, to, cap } = CROWN;
  // Auf der Krone liegt er dick und wellig, hinten breiter, als man sieht: Von unten zählt nur sein Rand vor dem Himmel.
  for (const [a, b, y] of [[0, from - 0.03, low], [from - 0.08, to + 0.08, high], [to + 0.03, PIER.x - PIER.w / 2, low], [PIER.x + PIER.w / 2, YARD.w, low]] as const) {
    const n = Math.ceil((b - a) / 2.45);
    for (let i = 0; i < n; i++) out.push([`krone-${out.length + 1}`, shelf(kit, a + ((b - a) * i) / n + 0.01, a + ((b - a) * (i + 1)) / n - 0.01, y + cap - 0.012, -0.62, 0.13, 0.2 + 0.03 * roll(), out.length, 1)]);
  }
  for (const [side, x] of [["links", -0.44], ["rechts", YARD.w + 0.44]] as const) out.push([`krone-${side}`, shelf(kit, x - 0.5, x + 0.5, low + cap - 0.012, 0.15, 2.5, 0.2, 21, 1)]);
  out.push(["haube-pfeiler", kit.merge(shelf(kit, PIER.x - 0.555, PIER.x + 0.555, 5.786, -0.02, 0.92, 0.17, 11, 1), shelf(kit, PIER.x - 0.55, PIER.x + 0.42, 0.398, 0.46, 0.64, 0.05, 12))]);
  out.push(["haube-inschrift-links", shelf(kit, 4.97, 6.7, 5.286, 0, 0.135, 0.045, 13)], ["haube-inschrift-rechts", shelf(kit, 6.86, 9.04, 5.286, 0, 0.135, 0.05, 14)]);
  out.push(["haube-luke", kit.merge(roofCap(kit), shelf(kit, 10.77, 11.62, 1.1, 0.12, 0.25, 0.022, 15))]);
  out.push(["haube-prellstein", bonnet(kit)], ["kranz-links", kit.merge(...wreath(kit, 7, 13))], ["kranz-rechts", kit.merge(...wreath(kit, 1, 7))]);
  return out;
}
