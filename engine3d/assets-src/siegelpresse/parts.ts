// Kleinteile, die an der Presse mehrfach vorkommen.
import type { BufferGeometry, Group, Object3D } from "three";
import { finish } from "../kit/solid.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";

const RAD = Math.PI / 180;

/** Drehpunkt, dessen lokale Z-Achse nicht nach vorn zeigt. `rotate` in Grad wie bei `place`. */
export function axle(kit: Kit, name: string, at: V3, rotate: V3, ...children: Object3D[]): Group {
  const g = kit.pivot(name, at, ...children);
  g.rotation.set(rotate[0] * RAD, rotate[1] * RAD, rotate[2] * RAD);
  return g;
}

/**
 * Guss: blank nur auf der Rundung der Kanten, nie über die Fläche verlaufend. Spart die Randstreifen der Formen und
 * hält auch nach `csg`. Kanten sind die Stellen, deren Normale zwischen zwei Hauptrichtungen liegt, bei Drehkörpern
 * zwischen Mantel und Stirn (`axis`). `rubbed` malt zusätzliche Griff- und Laufstellen.
 */
export function cast(kit: Kit, g: BufferGeometry, { wear = 0.8, tone = 0, axis, rubbed }: { wear?: number; tone?: number; axis?: 0 | 1 | 2; rubbed?: (p: V3, n: V3) => number } = {}): BufferGeometry {
  const edge = (n: V3) => (axis === undefined ? Math.max(...n.map(Math.abs)) < 0.93 : Math.abs(n[axis]) > 0.3 && Math.abs(n[axis]) < 0.93);
  if (tone) kit.paint(g, { tone });
  if (wear) kit.paint(g, { wear, where: ([x, y, z], n) => (edge(n) ? 0.35 + kit.noise(x * 9, y * 9, z * 9, 3) : 0) });
  if (rubbed) kit.paint(g, { wear: 0.9, where: rubbed });
  g.userData.painted = true;
  return g;
}

/** Drehkörper um Z, Profil [Radius, z]. Fasen im Profil bleiben eigene Flächen, damit `cast` sie findet. */
export const turned = (kit: Kit, profile: V2[], segments = 28, bevel = 0) => kit.place(kit.lathe(profile, { segments, bevel, bevelSegments: 2, crease: 32 }), { rotate: [90, 0, 0] });
/** Drehkörper um X, Profil [Radius, x]. */
export const across = (kit: Kit, profile: V2[], segments = 28, bevel = 0) => kit.place(kit.lathe(profile, { segments, bevel, bevelSegments: 2, crease: 32 }), { rotate: [0, 0, -90] });

/** Sechskantmuttern mit Gewindeende, sparsam. `up` zeigt vom Bauteil weg. */
export function nuts(kit: Kit, at: readonly V3[], r: number, up: V3, stud = r * 0.5): BufferGeometry {
  const nut = kit.place(kit.extrude(kit.circle(r, 6), { depth: r * 0.95, bevel: r * 0.12, segments: 1, rim: 0 }), { at: [0, -r * 0.1, 0], rotate: [-90, 0, 0] });
  const end = kit.lathe([[0, r * 0.6], [r * 0.52, r * 0.6], [r * 0.52, r * 0.85 + stud * 0.8], [r * 0.4, r * 0.85 + stud], [0, r * 0.85 + stud]], { segments: 6, bevel: 0 });
  return kit.merge(at.map((p, i) => kit.place(kit.place(kit.merge(nut.clone(), end.clone()), { rotate: [0, i * 47, 0] }), { at: p, up })));
}

/** Schmiernippel: Sechskant, Hals, Kugelkopf. */
export function nipples(kit: Kit, at: readonly (readonly [V3, V3])[], r = 0.009): BufferGeometry {
  const one = kit.lathe([[0, -0.002], [r, -0.002], [r, r * 0.9], [r * 0.48, r * 1.1], [r * 0.46, r * 1.5], [r * 0.72, r * 2], [0, r * 2.6]], { segments: 6, bevel: 0 });
  return kit.merge(at.map(([p, up]) => kit.place(one, { at: p, up })));
}

/** Ölnase: läuft von `from` nach unten, dünn, mit Tropfen am Ende. Liegt auf einer senkrechten Fläche mit Blick nach +Z. */
export function drip(kit: Kit, [x, y, z]: V3, length: number, width = 0.007): BufferGeometry {
  const at = (t: number, sway: number): V3 => [x + sway * width, y - length * t, z];
  return kit.tube([at(0, 0), at(0.35, 0.35), at(0.7, 0.1), at(0.88, 0.15), at(1, 0.15)], 0, { profile: kit.circle(1, 6).map(([u, v]): V2 => [u * width * 0.5, v * width * 0.28]), normal: [0, 0, 1], taper: (t) => (t < 0.6 ? 1 - t * 0.7 : t < 0.95 ? 0.6 + (t - 0.6) * 2.6 : 0.8) });
}

/** Ecken eines fünfzackigen Sterns, Spitze oben. */
export const starOutline = (r: number, waist = 0.42): V2[] => Array.from({ length: 10 }, (_, i): V2 => { const a = (90 + i * 36) * RAD, q = i % 2 ? r * waist : r; return [Math.cos(a) * q, Math.sin(a) * q]; });

/** Facettierter Stern: Grate laufen zur Mitte. Geschlossen, liegt auf z = 0, Fuß `sink` tief. Auch als Schneidkörper. */
export function facetStar(r: number, height: number, sink = 0.003, rise = 0.0015): BufferGeometry {
  const rim = starOutline(r), n = rim.length, points = [...rim.flatMap(([x, y]) => [x, y, -sink]), ...rim.flatMap(([x, y]) => [x, y, rise]), 0, 0, -sink, 0, 0, height], index: number[] = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; index.push(i, j, n + j, i, n + j, n + i, 2 * n, j, i, 2 * n + 1, n + i, n + j); }
  return finish({ points, index }, { crease: 5 });
}

/** Ring aus Bögen wie am Rand des Siegels. */
export function scallops(r: number, count: number, bulge: number, per = 4): V2[] {
  return Array.from({ length: count * per }, (_, i): V2 => { const a = (i / (count * per)) * 2 * Math.PI, q = r + bulge * Math.abs(Math.sin((a * count) / 2)); return [Math.cos(a) * q, Math.sin(a) * q]; });
}
