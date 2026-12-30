// Gemeinsames Maß der sechs Verschlüsse vor dem Becken: Anschluss an der Vorderwand, Gehäuse, geneigte Spindel, Griff am `pivot:`.
// Ursprung je Verschluss: auf dem Boden bei z = 2,52 m, 7 cm vor der Wand. Der Griff dreht um seine Spindel (lokale Z-Achse).
import type { BufferGeometry, Group, Object3D } from "three";
import { axle, nuts } from "../kit/fittings.ts";
import type { Kit } from "../kit/index.ts";
import { noise } from "../kit/paint.ts";
import { deform } from "../kit/geom.ts";
import { ring } from "../kit/hardware.ts";
import type { V2, V3 } from "../kit/solid.ts";

const RAD = Math.PI / 180;
/** Neigung der Spindel über der Waagerechten, Mitte des Gehäuses, Abstand zum Griff */
export const TILT = 40, BODY: V3 = [0, 0.3, -0.02], REACH = 0.125;
/** Vorderwand des Beckens und Achse der Rohre, beides lokal */
export const FACE = -0.07, AXIS = BODY[2];
/** Leiste an der Wand, an der alle Rohre hängen */
export const RAIL = 0.165;
export const GRIP: V3 = [0, BODY[1] + Math.sin(TILT * RAD) * REACH, BODY[2] + Math.cos(TILT * RAD) * REACH];
/** Reihenfolge von links, Abstand zur Mitte des Beckens in Metern, Radius des Rohrs, das in den Boden geht (0: keins) */
export const SIX = [["silber", -0.75, 0], ["zinn", -0.45, 0.021], ["messing", -0.15, 0.021], ["kupfer", 0.15, 0.021], ["eisen", 0.45, 0.044], ["blei", 0.75, 0.033]] as const;

/** Drehteil entlang der Spindel, `y` = 0 in der Mitte des Gehäuses */
export const onStem = (kit: Kit, profile: readonly V2[], segments = 20, bevel = 0): BufferGeometry => kit.place(kit.lathe(profile, { segments, bevel, bevelSegments: 1, crease: 40 }), { at: BODY, rotate: [90 - TILT, 0, 0] });
/** Rosette an der Wand mit Muttern */
export function rosette(kit: Kit, r: number, wide: number, count = 4): BufferGeometry[] {
  const at: V3 = [0, BODY[1], FACE], plate = kit.place(kit.lathe([[0, -0.004], [wide - 0.003, -0.004], [wide, 0], [wide, 0.006], [wide - 0.004, 0.01], [r + 0.008, 0.012], [r + 0.002, 0.02], [0, 0.02]], { segments: 24, bevel: 0 }), { at, rotate: [90, 0, 0] });
  return [plate, ...(count ? [nuts(ring((r + wide) / 2 + 0.003, count, { axis: "z", center: [0, BODY[1], FACE + 0.01], start: 45 }), 0.0058, [0, 0, 1])] : [])];
}
export const inlet = (kit: Kit, r: number): BufferGeometry => kit.tube([[0, BODY[1], FACE], BODY], r, { radial: 16 });
/** Rohr vom Gehäuse gerade in den Boden, mit Hülse */
export function drain(kit: Kit, r: number, collar = 0.012): BufferGeometry[] {
  return [kit.tube([BODY, [0, RAIL, AXIS], [0, -0.004, AXIS]], r, { radial: 18, bend: 0 }), kit.place(kit.lathe([[r - 0.002, 0], [r + collar + 0.004, 0], [r + collar + 0.004, 0.008], [r + collar, 0.013], [r + 0.004, 0.018], [r - 0.002, 0.018]], { segments: 22, bevel: 0 }), { at: [0, 0, AXIS] })];
}
export const handle = (kit: Kit, metal: string, ...children: Object3D[]): Group => axle(kit, `griff-${metal}`, GRIP, [-TILT, 0, 0], ...children);
/** Klickkörper: Griff und Rohr darunter */
export const target = (kit: Kit, metal: string) => kit.hotspot(`hotspot-${metal}`, kit.merge(
  kit.place(kit.bevelBox(0.25, 0.25, 0.1, { bevel: 0 }), { at: GRIP, rotate: [-TILT, 0, 0] }), kit.place(kit.bevelBox(0.13, 0.32, 0.11, { bevel: 0 }), { at: [0, 0.16, AXIS + 0.005] })));

/** Unruhe in der Haut, für Guss, Staub und Blei */
export const uneven = (g: BufferGeometry, by: number, scale: number, seed: number): BufferGeometry =>
  deform(g, (p) => { const n = (k: number) => (noise(p.x * scale, p.y * scale, p.z * scale, seed + k) - 0.5) * by * 2; p.set(p.x + n(0), p.y + n(1), p.z + n(2)); }, { crease: 70 });
