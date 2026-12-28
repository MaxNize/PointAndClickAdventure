// Dünner Schnee auf allem, was oben flach ist: Gesims, Pfeiler, Kranz, Inschrift, Lukendach und die Haube auf dem Prellstein.
import type { BufferGeometry } from "three";
import type { Kit, V3 } from "../kit/index.ts";
import { AXIS, GATE, PIER, YARD } from "../tore-huelle/plan.ts";
import { HIGH } from "../tore-luke/index.ts";
import { done } from "./drift.ts";
import { BOLLARD, clamp, ease } from "./heights.ts";

/** Polster längs einer Kante: `at(t)` ist die Mitte seiner Unterseite, `up` und `out` seine Achsen, `deep` die Tiefe, `thick` die Dicke */
type Pillow = { at(t: number): V3; up(t: number): V3; out: V3; long: number; deep: number; thick(t: number): number };
/** Vorn hängt das Polster ein wenig über. */
function pillow(kit: Kit, { at, up, out, long, deep, thick }: Pillow): BufferGeometry {
  const n = Math.max(6, Math.round(long / 0.035)), m = 8, points: V3[] = [], colors: number[] = [], index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = at(t), u = up(t), high = thick(t) * Math.sqrt(ease(0, 0.14 / long + 0.03, t) * ease(1, 0.97 - 0.14 / long, t));
    for (let k = 0; k <= m; k++) {
      // Von der hinteren Unterkante über den Rücken zur vorderen
      const a = Math.PI * (1 - k / m), lip = 0.72 + 0.62 * kit.noise(c[0] * 4.5, c[1] * 4.5, 1, 3), q = (deep / 2) * Math.cos(a) * (Math.cos(a) > 0 ? lip : 1), h = high * Math.sin(a) ** 0.62 * (0.86 + 0.28 * kit.noise(c[0] * 6 + q * 9, c[1] * 6, q * 14, 5)) - 0.004;
      points.push([c[0] + u[0] * h + out[0] * q, c[1] + u[1] * h + out[1] * q, c[2] + u[2] * h + out[2] * q]);
      colors.push(0.5 + 0.5 * Math.sin(a), 0, 0.55, 0.42 + 0.3 * Math.sin(a) ** 0.5 - 0.16 * Number(k > m - 2));
    }
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const p = i * (m + 1) + k; index.push(p, p + 1, p + m + 2, p, p + m + 2, p + m + 1); }
  return smooth(points, colors, index);
}
/** Glatte Normalen aus den Flächen ringsum */
function smooth(points: readonly V3[], colors: readonly number[], index: readonly number[]): BufferGeometry {
  const normals = points.map((): [number, number, number] => [0, 0, 0]);
  for (let i = 0; i < index.length; i += 3) {
    const ids = index.slice(i, i + 3), [a, b, c] = ids.map((j) => points[j]!) as [V3, V3, V3], p = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, q = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const, n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]] as const;
    for (const j of ids) { const v = normals[j]!; v[0] += n[0]; v[1] += n[1]; v[2] += n[2]; }
  }
  return done({ points: points.flat(), normals: normals.flatMap(([x, y, z]) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; }), colors: colors.map((v) => Math.round(255 * clamp(v))), index: [...index] });
}
const FLAT: Pick<Pillow, "up" | "out"> = { up: () => [0, 1, 0], out: [0, 0, 1] };
const shelf = (kit: Kit, x0: number, x1: number, y: number, z0: number, z1: number, high: number, seed: number): BufferGeometry => pillow(kit, { ...FLAT, long: x1 - x0, deep: z1 - z0, at: (t) => [x0 + (x1 - x0) * t, y, (z0 + z1) / 2], thick: (t) => high * (0.45 + 1.1 * kit.noise((x0 + (x1 - x0) * t) * 1.9, seed, 1, 4)) });

/** Schneehaube auf dem Prellstein, vom Wind ein wenig nach rechts geschoben */
function bonnet(kit: Kit): BufferGeometry {
  const { x, z, top } = BOLLARD, n = 40, m = 12, R = 0.172, points: V3[] = [], colors: number[] = [], index: number[] = [];
  for (let k = 0; k <= m; k++) for (let i = 0; i < n; i++) {
    const a = -(i * 2 * Math.PI) / n, t = k / m, [c, s] = [Math.cos(a), Math.sin(a)], lump = 0.9 + 0.2 * kit.noise(c * 1.6 + 5, s * 1.6, t * 2, 6), low = 0.05 + 0.035 * kit.noise(c * 2.2, s * 2.2, 9, 5);
    // Unten rollt der Rand nach innen, sonst schwebte er über der Kappe.
    const bulge = t < 0.25 ? 0.86 + 0.14 * Math.sin((t / 0.25) * (Math.PI / 2)) : Math.cos(((t - 0.25) / 0.75) * (Math.PI / 2)), r = R * bulge * lump, h = t < 0.25 ? -low + low * (t / 0.25) : 0.1 * Math.sin(((t - 0.25) / 0.75) * (Math.PI / 2)) ** 0.9;
    points.push([x + c * r + 0.022 * t, top + h * (1 + 0.12 * c * t), z + s * r]);
    colors.push(0.4 + 0.6 * ease(0, 0.35, t), 0, 0.55, 0.36 + 0.36 * ease(0, 0.4, t));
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
  const roll = kit.rng("gesims"), out: [string, BufferGeometry][] = [], long = [1.9, 2.3, 1.5, 2.2, 1.8, 2.3, 1.2];
  let x = 0.05;
  long.forEach((w, i) => { const x1 = Math.min(YARD.w - 0.02, x + w); if (x1 - x > 0.4) out.push([`sims-${i + 1}`, shelf(kit, x, x1, 6.018, -0.02, 0.165, 0.05 + 0.035 * roll(), i)]); x = x1 + 0.02 + 0.16 * roll(); });
  out.push(["haube-pfeiler", kit.merge(shelf(kit, PIER.x - 0.555, PIER.x + 0.555, 5.788, 0.1, 0.92, 0.085, 11), shelf(kit, PIER.x - 0.55, PIER.x + 0.42, 0.398, 0.46, 0.64, 0.05, 12))]);
  out.push(["haube-inschrift-links", shelf(kit, 4.97, 6.7, 5.286, 0, 0.135, 0.045, 13)], ["haube-inschrift-rechts", shelf(kit, 6.86, 9.04, 5.286, 0, 0.135, 0.05, 14)]);
  // Das Lukendach fällt nach vorn: Der Schnee liegt schräg darauf und ist unten am dicksten.
  const slope = (38 * Math.PI) / 180, luke = (from: number, to: number, high: number) => pillow(kit, { at: (t) => [from + (to - from) * t, HIGH + 0.31 - 0.17 * Math.sin(slope) + 0.018, 0.035 + 0.17 * Math.cos(slope)], up: () => [0, Math.cos(slope), Math.sin(slope)], out: [0, -Math.sin(slope), Math.cos(slope)], long: to - from, deep: 0.36, thick: (t) => high * (0.6 + 0.8 * kit.noise(t * 4, from, 2, 5)) });
  out.push(["haube-luke", kit.merge(luke(10.72, 11.3, 0.045), luke(11.33, 11.68, 0.032), shelf(kit, 10.77, 11.62, 1.1, 0.12, 0.25, 0.022, 15))]);
  out.push(["haube-prellstein", bonnet(kit)], ["kranz-links", kit.merge(...wreath(kit, 7, 13))], ["kranz-rechts", kit.merge(...wreath(kit, 1, 7))]);
  return out;
}
