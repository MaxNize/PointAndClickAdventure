// Kleine Helfer für das Planetenwerk: Drehteile um die Achse, blankes und angelaufenes Messing, Skalenstriche.
import { PlaneGeometry, type BufferGeometry } from "three";
import type { V2, V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";

export const RAD = Math.PI / 180;
export const polar = (r: number, deg: number, z = 0): V3 => [Math.cos(deg * RAD) * r, Math.sin(deg * RAD) * r, z];
export const own = <T extends BufferGeometry>(g: T): T => { g.userData.painted = true; return g; };
/** Drehteil um die Achse, Profil [Halbmesser, Höhe] von unten innen über außen nach oben innen */
export const turn = (kit: Kit, profile: V2[], segments = 32, bevel = 0): BufferGeometry => kit.place(kit.lathe(profile, { segments, bevel, bevelSegments: 1 }), { rotate: [90, 0, 0] });

/** Altes Messing: gleichmäßig nachgedunkelt mit feinen Wolken, an Griffstellen vom Putzen blank */
export const brass = (kit: Kit, g: BufferGeometry, { tone = -0.15, wear = 0.18, dirt = 0.4 } = {}): BufferGeometry =>
  own(kit.paint(kit.paint(g, { tone, wear }), { dirt, where: ([x, y, z]) => 0.45 + 0.35 * kit.noise(x * 3, y * 3, z * 3 + 3) + 0.2 * kit.noise(x * 31, y * 31, z * 31) }));

/** Skala: `count` Striche rund um den Ring auf seiner Unterseite, jeder `long`-te reicht über die ganze Breite. Flache Einlagen, zu sehen nur von unten */
export function ticks(kit: Kit, r: number, half: number, z: number, count: number, long: number): BufferGeometry[] {
  return Array.from({ length: count }, (_, i) => {
    const big = i % long === 0, w = big ? half * 2 : half * 1.1, deg = (i / count) * 360;
    return kit.place(new PlaneGeometry(w, big ? 0.008 : 0.005), { at: polar(r + (big ? 0 : half * 0.45), deg, z - 0.0008), rotate: [180, 0, deg] });
  });
}
/** Geschwungene flache Speiche von innen nach außen. `sweep`: So weit weicht sie seitlich aus, in Grad */
export function spoke(kit: Kit, from: number, to: number, deg: number, z: number, sweep: number, wide: number): BufferGeometry {
  const path = Array.from({ length: 9 }, (_, i): V3 => { const s = i / 8; return polar(from + (to - from) * s, deg + sweep * Math.sin(s * Math.PI) * (1 - s * 0.55), z); });
  const flat: V2[] = [[-wide, -0.0028], [wide, -0.0028], [wide, 0.0028], [-wide, 0.0028]];
  return kit.tube(path, 0, { profile: flat, normal: [0, 0, 1], taper: (s) => 1.15 - 0.95 * s * (1 - s) - 0.25 * s });
}
