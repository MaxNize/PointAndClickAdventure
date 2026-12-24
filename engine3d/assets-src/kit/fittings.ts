// Maschinenteile, die an Kessel, Dampfmaschine und Leitungen mehrfach vorkommen: Guss mit blanken Kanten, Drehteile um Z
// und X, Muttern, Rohrflansche, Öler. Fertige Geometrien für `kit.mesh`, nichts davon braucht einen eigenen Knoten.
// Einbinden: import { cast, flange } from "../kit/fittings.ts" (kein Teil von `kit`, damit index.ts frei bleibt).
import type { BufferGeometry, Group, Object3D } from "three";
import { lathe } from "./geom.ts";
import { ring } from "./hardware.ts";
import type { Kit } from "./index.ts";
import { noise, paint } from "./paint.ts";
import { merge, place, type V2, type V3 } from "./solid.ts";

const RAD = Math.PI / 180;

/** Drehpunkt mit eigener Ruhelage. `rotate` in Grad wie bei `place`. */
export function axle(kit: Kit, name: string, at: V3, rotate: V3, ...children: Object3D[]): Group {
  const g = kit.pivot(name, at, ...children);
  g.rotation.set(rotate[0] * RAD, rotate[1] * RAD, rotate[2] * RAD);
  return g;
}

export type CastOptions = {
  /** Wie blank die Kanten sind, 0 bis 1. */
  wear?: number;
  tone?: number;
  dirt?: number;
  /** Achse eines Drehkörpers: Kanten liegen dann zwischen Mantel und Stirn. */
  axis?: 0 | 1 | 2;
  /** Zusätzliche Griff- und Laufstellen. */
  rubbed?: (p: V3, n: V3) => number;
};

/**
 * Guss: blank nur auf der Rundung der Kanten, nie über die Fläche verlaufend. Erkennt Kanten an der schrägen Normale,
 * hält deshalb auch nach `csg` und spart die Randstreifen der Formen (`rim: 0`).
 */
export function cast(g: BufferGeometry, { wear = 0.8, tone, dirt, axis, rubbed }: CastOptions = {}): BufferGeometry {
  const edge = (n: V3) => (axis === undefined ? Math.max(...n.map(Math.abs)) < 0.93 : Math.abs(n[axis]) > 0.3 && Math.abs(n[axis]) < 0.93);
  paint(g, { tone, dirt });
  if (wear) paint(g, { wear, where: ([x, y, z], n) => (edge(n) ? 0.35 + noise(x * 9, y * 9, z * 9, 3) : 0) });
  if (rubbed) paint(g, { wear: 0.9, where: rubbed });
  g.userData.painted = true;
  return g;
}

/** Lässt die Flächen weg, die nach innen zur Achse durch `z` (parallel zu Y) zeigen: Rückseiten von Blechen und Bändern, die niemand sieht. */
export function outside(g: BufferGeometry, z = 0): BufferGeometry {
  const p = g.attributes.position, n = g.attributes.normal, index = g.index!.array, keep: number[] = [];
  for (let i = 0; i < index.length; i += 3) {
    const inward = [0, 1, 2].every((k) => { const v = index[i + k], x = p.getX(v), dz = p.getZ(v) - z; return n.getX(v) * x + n.getZ(v) * dz < -0.7 * Math.hypot(x, dz); });
    if (!inward) keep.push(index[i], index[i + 1], index[i + 2]);
  }
  g.setIndex(keep);
  return g;
}

type Turned = { segments?: number; bevel?: number };
const spun = (profile: readonly V2[], rotate: V3, { segments = 28, bevel = 0 }: Turned) => place(lathe(profile, { segments, bevel, bevelSegments: 1, crease: 32 }), { rotate });
/** Drehkörper um Z, Profil [Radius, z]. */
export const turned = (profile: readonly V2[], options: Turned = {}): BufferGeometry => spun(profile, [90, 0, 0], options);
/** Drehkörper um X, Profil [Radius, x]. */
export const across = (profile: readonly V2[], options: Turned = {}): BufferGeometry => spun(profile, [0, 0, -90], options);

/** Sechskantmuttern mit Gewindeende, 54 Dreiecke je Stück. `up` zeigt vom Bauteil weg. */
export function nuts(at: readonly V3[], r: number, up: V3, stud = r * 0.5): BufferGeometry {
  const one = lathe([[0, -r * 0.1], [r, -r * 0.1], [r, r * 0.72], [r * 0.84, r * 0.88], [r * 0.52, r * 0.88], [r * 0.5, r * 0.88 + stud], [0, r * 0.88 + stud]], { segments: 6, bevel: 0, crease: 20 });
  return merge(at.map((p, i) => place(place(one, { rotate: [0, i * 47, 0] }), { at: p, up })));
}

/** Nietköpfe für viele Plätze, 28 Dreiecke je Stück statt 80 bei `kit.rivets`. Rund durch die Normalen. */
export function studs(at: readonly (readonly [V3, V3])[], r: number): BufferGeometry {
  const one = lathe([[0, -r * 0.2], [r, -r * 0.2], [r * 0.74, r * 0.46], [0, r * 0.66]], { segments: 7, bevel: 0, crease: 85 });
  return merge(at.map(([p, up]) => place(one, { at: p, up })));
}

/** Rohrflansch: zwei Scheiben mit Dichtung, um Y, Mitte der Fuge bei y = 0. `r` = Rohrradius. */
export function flange(r: number, { bolts = 6, half = 2 as 1 | 2, thick = r * 0.22, wide = r * 1.75, segments = 24 } = {}): { rings: BufferGeometry; bolts: BufferGeometry } {
  const disc = (y0: number, y1: number, neck: number): V2[] => {
    const c = thick * 0.16, rim: V2[] = [[wide - c, y0], [wide, y0 + c], [wide, y1 - c], [wide - c, y1]];
    return neck > 0 ? [[0, y0], ...rim, [r * 1.22, y1], [r * 1.02, y1 + thick * 1.6], [0, y1 + thick * 1.6]] : [[0, y0 - thick * 1.6], [r * 1.02, y0 - thick * 1.6], [r * 1.22, y0], ...rim, [0, y1]];
  };
  const gap = thick * 0.14, upper = lathe(disc(gap, gap + thick, 1), { segments, bevel: 0 }), lower = lathe(disc(-gap - thick, -gap, -1), { segments, bevel: 0 });
  const at = ring((r * 1.12 + wide) / 2, bolts, { axis: "y", start: 180 / bolts }), nut = Math.min(thick * 0.75, (wide - r) * 0.26);
  const up = at.map(([x, , z]): V3 => [x, gap + thick, z]), down = at.map(([x, , z]): V3 => [x, -gap - thick, z]);
  return half === 2 ? { rings: merge(upper, lower), bolts: merge(nuts(up, nut, [0, 1, 0]), nuts(down, nut, [0, -1, 0])) } : { rings: lower, bolts: nuts(down, nut, [0, -1, 0]) };
}

/** Tropföler mit Glas: Fuß bei y = 0, rund 6,5 × `r` hoch. */
export function oiler(r = 0.018): { metal: BufferGeometry; glass: BufferGeometry } {
  const metal = merge(
    lathe([[0, 0], [r * 0.5, 0], [r * 0.5, r * 0.9], [r * 1.05, r * 1.2], [r * 1.05, r * 1.6], [0, r * 1.6]], { segments: 10, bevel: 0 }),
    lathe([[0, r * 4.2], [r * 1.05, r * 4.2], [r * 1.05, r * 4.6], [r * 0.5, r * 5.1], [r * 0.32, r * 5.2], [r * 0.4, r * 6], [r * 0.2, r * 6.4], [0, r * 6.4]], { segments: 10, bevel: 0 }),
    lathe([[0, r * 1.5], [r * 0.13, r * 1.5], [r * 0.13, r * 4.3], [0, r * 4.3]], { segments: 6, bevel: 0 }),
  );
  return { metal, glass: lathe([[r * 0.8, r * 1.55], [r * 0.95, r * 1.55], [r * 0.95, r * 4.25], [r * 0.8, r * 4.25]], { segments: 10, bevel: 0 }) };
}
