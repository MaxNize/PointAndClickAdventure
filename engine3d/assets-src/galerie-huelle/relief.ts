// Flächen und Leisten des Saals. Alles wird in XY gebaut, sichtbar von +Z, und dann an die Wand gestellt.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V2, type V3 } from "../kit/solid.ts";

/** Ebene Fläche aus Rasterlinien, `open` lässt Felder frei (Tür, Gemälde, Oberlicht). Keine offenen Stöße. */
export function sheet(xs: readonly number[], ys: readonly number[], open: (x: number, y: number) => boolean = () => false): BufferGeometry {
  const points = ys.flatMap((y) => xs.flatMap((x): V3 => [x, y, 0])), index: number[] = [], n = xs.length;
  for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n - 1; i++) {
    if (open((xs[i] + xs[i + 1]) / 2, (ys[j] + ys[j + 1]) / 2)) continue;
    const k = j * n + i;
    index.push(k, k + 1, k + n + 1, k, k + n + 1, k + n);
  }
  return finish({ points, index });
}

/** Rasterlinien durch alle Pflichtstellen, dazwischen höchstens `step` auseinander. */
export function lines(stops: readonly number[], step = 0.35): number[] {
  return stops.flatMap((a, i) => { const b = stops[i + 1]; if (b === undefined) return [a]; const n = Math.max(1, Math.ceil((b - a) / step)); return Array.from({ length: n }, (_, k) => a + ((b - a) * k) / n); });
}

/** Feld aus ineinander liegenden Rechtecken: [Abstand vom Rand, Tiefe]. Eine durchgehende Fläche, deshalb ohne Schattenflecken. */
export function field(w: number, h: number, rings: readonly V2[], hollow = false): BufferGeometry {
  const points = rings.flatMap(([d, z]) => { const [a, b] = [w / 2 - d, h / 2 - d]; return [-a, -b, z, a, -b, z, a, b, z, -a, b, z]; }), index: number[] = [];
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < 4; i++) { const [a, b] = [r * 4 + i, r * 4 + ((i + 1) % 4)]; index.push(a, b, b + 4, a, b + 4, a + 4); }
  const last = (rings.length - 1) * 4;
  if (!hollow) index.push(last, last + 1, last + 2, last, last + 2, last + 3);
  return finish({ points, index }, { crease: 38 });
}

/** Leiste entlang X, mittig, Profil als [Höhe, Vorstand]. Mit geschlossenen Enden, hinten offen. */
export function moulding(length: number, profile: readonly V2[], step = 0.7): BufferGeometry {
  const xs = lines([-length / 2, length / 2], step), n = profile.length, points = xs.flatMap((x) => profile.flatMap(([y, z]): V3 => [x, y, z])), index: number[] = [];
  for (let i = 0; i < xs.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k; index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
  for (const [side, flip] of [[0, true], [xs.length - 1, false]] as const) {
    const base = points.length / 3, x = xs[side], low = Math.min(...profile.map((p) => p[0])), high = Math.max(...profile.map((p) => p[0]));
    points.push(x, (low + high) / 2, 0);
    for (const [y, z] of profile) points.push(x, y, z);
    for (let k = 0; k < n - 1; k++) index.push(base, ...(flip ? [base + 2 + k, base + 1 + k] : [base + 1 + k, base + 2 + k]));
  }
  return finish({ points, index }, { crease: 38, along: "x" });
}

export type Side = "hinten" | "links" | "rechts" | "vorn";
/** Stellt ein Stück an eine Wand: `at` läuft bei „hinten“ und „vorn“ entlang x, sonst entlang z. */
export function against(kit: Kit, side: Side, g: BufferGeometry, at: number, y = 0, out = 0): BufferGeometry {
  const spot = { hinten: [[at, y, out], 0], vorn: [[at, y, 15 - out], 180], links: [[1.2 + out, y, at], 90], rechts: [[8.4 - out, y, at], -90] }[side] as [V3, number];
  return kit.place(g, { at: spot[0], rotate: [0, spot[1], 0] });
}
