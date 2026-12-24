// Geschnitztes Laub des Rahmens: laufende Akanthusranke, einzelne Blätter, Kartusche und Muschel. Jede Form liegt in XY, schaut nach
// +Z und hat keinen Rücken. Die Netzlinien folgen den Kerben, so reichen wenige Dreiecke für scharfe Schnitte.
import type { BufferGeometry } from "three";
import type { Kit } from "../kit/types.ts";
import { finish, type V3 } from "../kit/solid.ts";

const clamp = (v: number) => Math.max(0, Math.min(1, v));

/** Netz aus Reihen gleicher Länge, sichtbar von +Z, wenn die Reihen nach +X und die Punkte darin nach +Y laufen. */
function weave(rows: readonly (readonly V3[])[], crease: number): BufferGeometry {
  const n = rows[0].length, index: number[] = [];
  for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < n - 1; k++) { const a = i * n + k, b = a + n; index.push(a, b, b + 1, a, b + 1, a + 1); }
  return finish({ points: rows.flat().flat(), index }, { crease });
}

/** Kuppe auf einem Vieleck, rund schattiert: Ei oder Perle. Halbachsen entlang, quer, hoch. */
export function dome([a, b, c]: V3, around: number, ring = true): BufferGeometry {
  const rows: [number, number][] = ring ? [[1, 0], [0.74, 0.66]] : [[1, 0]], points = rows.flatMap(([r, h]) => Array.from({ length: around }, (_, i) => { const t = (i / around) * 2 * Math.PI; return [Math.cos(t) * a * r, Math.sin(t) * b * r, h * c]; })).flat(), top = rows.length * around, index: number[] = [];
  points.push(0, 0, c);
  for (let r = 0; r < rows.length; r++) for (let i = 0; i < around; i++) { const p = r * around + i, q = r * around + ((i + 1) % around); if (r === rows.length - 1) index.push(p, q, top); else index.push(p, q, q + around, p, q + around, p + around); }
  return finish({ points, index }, { crease: 100 });
}

/** Halbrunder Stab entlang einer Linie, hinten offen: Stängel, Schnecke, Zierring. */
export function vine(line: readonly V3[], radius: (t: number) => number, facets = 4): BufferGeometry {
  const n = line.length - 1, closed = Math.hypot(line[0][0] - line[n][0], line[0][1] - line[n][1]) < 1e-6;
  return weave(line.map((p, i) => {
    const a = line[i ? i - 1 : closed ? n - 1 : 0], b = line[i < n ? i + 1 : closed ? 1 : n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, [sx, sy] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l], r = radius(i / n);
    return Array.from({ length: facets + 1 }, (_, k): V3 => { const t = Math.PI * (1.12 - (1.24 * k) / facets); return [p[0] + sx * Math.cos(t) * r, p[1] + sy * Math.cos(t) * r, p[2] + Math.sin(t) * r]; });
  }), 75);
}

/** Schnecke in der Fläche: `turns` Umdrehungen von Radius `r0` nach `r1`, ab Winkel `start` (Grad). `rise` hebt die Mitte an. */
export function volute([cx, cy, cz]: V3, r0: number, r1: number, start: number, turns: number, rise: number, n = 13): V3[] {
  return Array.from({ length: n + 1 }, (_, i): V3 => { const t = i / n, a = (start * Math.PI) / 180 + turns * 2 * Math.PI * t, r = r0 + (r1 - r0) * t ** 0.85; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r, cz + rise * t]; });
}

export type Leaf = { length: number; width: number; /** Lappen je Seite */ lobes: number; /** seitlicher Bogen am Ende, in Metern */ bend: number; /** wie weit sich die Spitze nach vorn rollt */ tip: number; thick: number; /** weniger Spalten für Kleines */ small?: boolean };
/**
 * Akanthusblatt vom Ursprung entlang +X. Die Lappen liegen wie Schuppen übereinander: Jeder steigt aus einer tiefen Kerbe an und bricht
 * an der nächsten ab. Die Kerben laufen schräg nach vorn, genau so liegen die Reihen des Netzes.
 */
export function acanthus({ length: l, width: w, lobes, bend, tip, thick, small = false }: Leaf): BufferGeometry {
  const across = small ? [-1, -0.45, 0, 0.45, 1] : [-1, -0.72, -0.3, 0, 0.3, 0.72, 1], sweep = 1.15 / lobes, row = [[0, 0.6, 0], [0.42, 1, 0.8], [0.8, 0.94, 1]] as const, rows: V3[][] = [];
  const wide = (t: number) => w * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * t) ** 0.85) ** 0.75;
  for (let i = 0; i <= lobes; i++) for (const [at, reach, up] of i < lobes ? row : row.slice(0, 1)) rows.push(across.map((u): V3 => {
    const k = Math.abs(u), t = Math.min(1, (i + at) / lobes * (1 - sweep * 0.55) + sweep * k ** 1.25), slope = Math.atan2(2 * bend * t, l), out = Math.sign(u) * k * wide(t) * (1 + (reach - 1) * k), rib = k < 0.01 ? 1 : 0.74 + 0.3 * Math.sin(Math.PI * k ** 0.8);
    const z = thick * (0.55 + 0.45 * Math.sin(Math.PI * (0.15 + 0.75 * t))) * (k > 0.99 ? 0.22 : rib) + thick * 0.42 * up * (k < 0.01 ? 0.15 : k > 0.99 ? 0.75 : 1);
    return [l * t - Math.sin(slope) * out, bend * t * t + Math.cos(slope) * out, z + tip * clamp((t - 0.68) / 0.32) ** 2 * (1 - 0.35 * k)];
  }));
  return weave(rows, 52);
}

/** Halbe Welle der Ranke, `RANKE` lang: Stängel im Bogen, darunter die Schnecke mit Blüte, Blätter füllen die Zwickel. Jede zweite steht gespiegelt. */
export const RANKE = 0.28;
export function scroll(kit: Kit): BufferGeometry {
  const h = RANKE / 2, A = 0.049, stem = (u: number): V3 => [u, A * Math.cos((Math.PI * u) / RANKE), 0.002], us = Array.from({ length: 13 }, (_, i) => -h - 0.002 + ((RANKE + 0.004) * i) / 12);
  const curl = volute([0.014, -0.016, 0.004], 0.054, 0.014, 152, -1.12, 0.012, 24), leaf = (at: V3, turn: number, length: number, width: number, bend: number, lobes = 3) => kit.place(acanthus({ length, width, lobes, bend, tip: 0.012, thick: 0.014, small: true }), { at, rotate: [0, 0, turn] });
  const bud = kit.place(dome([0.0195, 0.0195, 0.021], 12), { at: [0.014, -0.016, 0.006] });
  return kit.merge(vine(us.map(stem), (t) => 0.0125 - 0.003 * Math.abs(t - 0.5) * 2, 6), vine([stem(-0.1), ...curl.slice(2)], (t) => 0.0135 - 0.003 * t, 6), bud,
    leaf([-0.085, 0.024, -0.002], 98, 0.062, 0.022, -0.03, 2), leaf([0.03, 0.046, 0], 6, 0.098, 0.022, 0.026), leaf([0.052, -0.036, -0.003], -28, 0.088, 0.024, 0.02));
}

/** Kartusche: polierter ovaler Buckel im Ring, oben und unten je zwei C-Schnecken. Lange Achse entlang Y, Halbachsen `a`, `b`. */
export function cartouche(kit: Kit, a: number, b: number, detail = 1): BufferGeometry {
  const profile = [[1.24, 0], [1.2, 0.22], [1.0, 0.3], [0.92, 0.27], [0.86, 0.6], [0.5, 1.0], [0.02, 1.12]], around = Math.round(18 * detail);
  const boss = weave(Array.from({ length: around + 1 }, (_, i) => { const t = ((i % around) / around) * 2 * Math.PI; return profile.map(([r, z]): V3 => [Math.cos(t) * a * r, Math.sin(t) * b * r, z * a * 0.66]); }), 45);
  const parts = [boss], n = Math.round(12 * detail);
  for (const s of [-1, 1]) {
    const side = Array.from({ length: 7 }, (_, i): V3 => { const t = ((s > 0 ? -50 + i * 16.7 : 230 - i * 16.7) * Math.PI) / 180; return [Math.cos(t) * a * 1.42, Math.sin(t) * b * 1.4, 0.018]; });
    const up = volute([s * a * 0.5, b * 1.3, 0.022], a * 0.5, a * 0.15, s > 0 ? 12 : 168, s * 1.2, a * 0.22, n), low = volute([s * a * 0.62, -b * 1.22, 0.02], a * 0.42, a * 0.13, s > 0 ? -12 : 192, -s * 1.15, a * 0.2, n);
    parts.push(vine([...low.reverse(), ...side, ...up], (t) => a * (0.1 + 0.1 * Math.sin(Math.PI * t))));
  }
  return kit.merge(...parts);
}

/** Muschel der Krone, `height` hoch ab dem Fuß: hohle Riefen, scharfe Grate, gewellter Rand, der nach vorn kommt. Am Fuß Buckel und Schnecken. */
export function shell(kit: Kit, height: number): BufferGeometry {
  const flutes = 11, per = 4, n = flutes * per, reach = 1.5, rs = [0.12, 0.24, 0.4, 0.56, 0.72, 0.86, 0.96, 1], rows = Array.from({ length: n + 1 }, (_, i) => {
    const u = (2 * i) / n - 1, a = Math.PI / 2 - u * reach, ridge = Math.abs(Math.cos((Math.PI * i) / per)), r0 = height * (1 - 0.3 * Math.abs(u) ** 1.8) * (1.0 - 0.075 * ridge ** 3);
    return rs.map((r, k): V3 => [Math.cos(a) * 1.12 * r0 * r, Math.sin(a) * r0 * r, 0.03 + 0.062 * r ** 2.4 - 0.014 * Math.sin(Math.PI * r) + 0.052 * r * ridge ** 1.3 * (k === rs.length - 1 ? 0.6 : 1)]);
  });
  // Rand: eine schmale Kante nach hinten, sonst sähe man von der Seite ein Blatt Papier
  const lip = rows.map((row) => { const [x, y, z] = row[row.length - 1]; return [...row, [x * 1.004, y * 1.004, z - 0.03] as V3]; });
  const curls = [-1, 1].map((s) => vine([...Array.from({ length: 5 }, (_, i): V3 => [s * (0.3 - i * 0.03), 0.058 - 0.03 * Math.sin((i / 4) * 2.6), 0.045]), ...volute([s * 0.105, -0.002, 0.05], 0.074, 0.018, s > 0 ? 40 : 140, s * 1.3, 0.024, 14)], (t) => 0.011 + 0.012 * Math.sin(Math.PI * Math.min(1, t * 1.3)) ** 0.8));
  return kit.merge(weave(lip, 40), ...curls, kit.place(cartouche(kit, 0.038, 0.05, 0.6), { at: [0, 0.006, 0.05] }));
}
