// Schaft eines alten Hohlschlüssels in Stücken und der Leim an seinen Brüchen, für das einzelne Stück und den geklebten Schlüssel.
// Der Schaft läuft entlang Y. Jeder Bruch ist eine Linie rund um den Schaft, an ihr enden Metall und Leim gemeinsam.
import type { BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

/** Höhe der Bruchkante über ihrer Mitte je Winkel, in Metern */
export type Edge = (angle: number) => number;
/** Zackiger Bruch: ein schräger Riss mit Stufen. `seed` macht jeden anders, `deep` ist die halbe Höhe. */
export const crack = (seed: number, deep: number): Edge => (a) => {
  const saw = (x: number) => 2 * Math.abs(x - Math.floor(x) - 0.5) - 0.5;
  return deep * (0.75 * Math.sin(a + seed * 2.1) + 0.7 * saw((a * 3) / (2 * Math.PI) + seed * 0.37) + 0.45 * saw((a * 7) / (2 * Math.PI) + seed * 0.71));
};
export const EVEN: Edge = () => 0;

export type Piece = { from: number; to: number; /** Radius außen und innen */ radius: number; bore: number; low?: Edge; high?: Edge; /** Wulst um den Schaft: Mitte und Radius */ rings?: readonly V2[] };

/** Profil des Mantels von unten nach oben, mit gedrehten Wülsten */
function mantle({ from, to, radius, rings = [] }: Piece): V2[] {
  const bead = ([y, r]: V2): V2[] => { const wide = (r - radius) * 0.62; return [-1.7, -1.25, -1, -0.62, -0.25, 0.25, 0.62, 1, 1.25, 1.7].map((t): V2 => [Math.abs(t) > 1.5 ? radius : Math.abs(t) >= 1 ? radius + (r - radius) * 0.16 : radius + (r - radius) * (0.25 + 0.75 * Math.sqrt(1 - (t * 0.96) ** 2)), y + t * wide]); };
  const beads = rings.flatMap(bead), plain = Array.from({ length: 9 }, (_, i): V2 => [radius, from + ((to - from) * i) / 8]);
  return [...plain.filter(([, y]) => !rings.some(([at, r]) => Math.abs(y - at) < (r - radius) * 1.15)), ...beads].sort((a, b) => a[1] - b[1]);
}

/** Ein Stück Rohr zwischen zwei Brüchen */
export function shaft(kit: Kit, piece: Piece): BufferGeometry {
  const { from, to, bore, low = EVEN, high = EVEN } = piece, wall = mantle(piece);
  const inner = [0.97, 0.75, 0.5, 0.25, 0.03].map((t): V2 => [bore, from + (to - from) * t]);
  const tube = kit.lathe([[bore, from], ...wall, [bore, to], ...inner, [bore, from]], { segments: 72, bevel: 0 });
  // Der Bruch verschiebt die Enden, zur Mitte hin klingt er aus und lässt die Wülste rund
  const reach = (to - from) * 0.3, near = (distance: number) => Math.max(0, 1 - distance / reach) ** 2;
  return kit.deform(tube, (p) => { const a = Math.atan2(p.z, p.x); p.y += low(a) * near(p.y - from) + high(a) * near(to - p.y); });
}

const around = (angle: number, radius: number, y: number): V3 => [Math.cos(angle) * radius, y, Math.sin(angle) * radius];

/** Leimwulst auf einem Bruch bei `y`, mal dick, mal dünn, damit das Metall stellenweise frei bleibt */
export function bead(kit: Kit, y: number, radius: number, edge: Edge, thick: number, seed: number): BufferGeometry {
  const swell = (t: number) => 0.72 + 0.42 * Math.sin(t * 4 * Math.PI + seed) + 0.24 * Math.sin(t * 10 * Math.PI + seed * 2.3);
  return kit.tube(Array.from({ length: 72 }, (_, i) => { const a = (i / 72) * 2 * Math.PI; return around(a, radius, y + edge(a)); }), thick, { closed: true, radial: 10, bend: 0, taper: swell });
}

export type Run = { angle: number; /** Länge der Nase, negativ läuft sie nach oben */ long: number; thick: number };
/** Nasen: Leim lief am Schaft entlang und wurde hart, am Ende sitzt ein Tropfen */
export const runs = (kit: Kit, y: number, radius: number, edge: Edge, list: readonly Run[]): BufferGeometry[] => list.map(({ angle, long, thick }, k) => {
  const path = Array.from({ length: 12 }, (_, i) => { const t = i / 11, a = angle + 0.16 * Math.sin(t * 4 + k); return around(a, radius + thick * 0.15, y + edge(angle) - long * t); });
  return kit.tube(path, thick, { radial: 10, taper: (t) => 0.55 + 0.6 * Math.exp(-((t / 0.16) ** 2)) + 0.75 * Math.exp(-(((t - 0.88) / 0.1) ** 2)) - 0.55 * Math.max(0, (t - 0.93) / 0.07) });
});

/** Altes Messing: an den Wülsten blank gegriffen, in den Kehlen angelaufen */
export const oldBrass = (kit: Kit, g: BufferGeometry): BufferGeometry => {
  const worn = kit.paintWear(kit.paint(g, { dirt: 0.4, tone: 0.05 }), { amount: 0.95, dirt: 0.65, radius: 0.0035 });
  // Griffstellen: außen an den Rundungen blank
  kit.paint(worn, { wear: 0.75, dirt: 0.1, where: ([x, y, z]) => 1.6 * kit.noise(x * 130, y * 130, z * 130, 3) - 0.62 });
  worn.userData.painted = true;
  return worn;
};

/** Legt den stehenden Schlüssel schräg: So füllt er sein Fach, ob man ihn von vorn oder von hinten sieht. */
export const slanted = (kit: Kit, g: BufferGeometry, degrees: number, at: V3): BufferGeometry => {
  const moved = kit.place(g, { rotate: [0, 0, degrees], at });
  moved.userData.painted = true;
  return moved;
};
