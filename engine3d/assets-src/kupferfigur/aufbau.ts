// Gemeinsames der beiden Prüfungsfiguren: Maßstab, Halsebene, Relief der Metallzeichen, Naht zwischen Kopf und Körper.
// Gebaut wird dreimal so groß wie am Tisch, sonst wären die Einzelheiten kleiner als das Raster der Bildhauerei.
import { CatmullRomCurve3, Vector3, type BufferGeometry, type Group, type Object3D } from "three";
import type { MaterialName } from "../../src/materials/names.ts";
import { SIGNS } from "../fenster-rund/signs.ts";
import type { Kit, V2, V3 } from "../kit/index.ts";
import type { Shape } from "../kit/shapes.ts";
import type { SculptPart } from "../kit/sculpt.ts";

/** Meter am Tisch je Meter im Bau. */
export const SCALE = 1 / 3;
/** Halsebene im Bau: Hier endet jeder Körper und beginnt jeder Kopf. */
export const NECK = 0.6;
/**
 * Was am Hals zusammengehört, im Bau: Loch im Körper und was vom Kopf darin sitzt. Rund passt in rund, Achteck in Achteck
 * (`Abstand der Fläche von der Mitte`). Über Kreuz passt nichts: Die Ecken der Platte stoßen am runden Kragen an, der
 * Perlenkranz verliert sich im Achteck.
 */
export const FIT = { kupfer: { hole: 0.079, head: 0.0768 }, zinn: { hole: 0.0785, head: 0.074 } } as const;
/** Klickkörper beider Figuren am Tisch, samt Kopf. Der Ersatzkasten in `base.json` hat dasselbe Maß. */
export const CLICK: V3 = [0.18, 0.34, 0.17];
export type Piece = [geometry: BufferGeometry, material: MaterialName];
export type Metal = "kupfer" | "eisen-matt";

/** Baut Netze aus Stücken, auf Tischgröße verkleinert. `at` in Metern am Tisch. */
export function shrink(kit: Kit, pieces: readonly Piece[], at: V3 = [0, 0, 0]): Object3D[] {
  return pieces.map(([g, material]) => {
    const small = kit.place(g, { scale: SCALE, at });
    small.userData.painted = true;
    return kit.mesh(small, material);
  });
}

/** Zeichen des Metalls (♀ Kupfer, ♃ Zinn) als Relief. `on` legt jeden Punkt des Zeichens auf die Fläche. */
export function sign(kit: Kit, name: "kupfer" | "zinn", size: number, thick: number, on: (p: V2) => V3): BufferGeometry {
  const strokes = SIGNS[name]!.map((path) => kit.tube(kit.curve(path.map(([x, y]): V2 => [x * size, y * size]), 1).map(on), thick, { radial: 8 }));
  return kit.paint(kit.merge(...strokes), { wear: 1, tone: 0.5 });
}

export type SeamSpec = { /** grob gelötet, was nicht zusammengehört, sonst eine dünne, saubere Leimfuge */ foreign: boolean; /** Radius und Höhe über der Halsebene, im Bau */ r: number; up: number; /** Hier laufen die Nasen herunter, außen am Kragen */ run: number };
/** Naht rundum am Hals, mit ein paar Nasen, die nach unten gelaufen sind. */
export function seam(kit: Kit, { foreign, r, up, run }: SeamSpec): Group {
  const random = kit.rng(foreign ? "lot" : "leim"), wobble = (by: number) => (random() - 0.5) * by, n = foreign ? 26 : 40, thick = foreign ? 0.0135 : 0.0066;
  const points = Array.from({ length: n }, (_, i): V3 => {
    const a = (i / n) * 2 * Math.PI, k = r + wobble(foreign ? 0.012 : 0);
    return [Math.sin(a) * k, NECK + up + wobble(foreign ? 0.014 : 0.0015), Math.cos(a) * k];
  });
  const tears = (foreign ? [-0.75, 0.2, 0.95, 2.4, 3.6, 4.6] : [-0.6, 0.85, 3.9]).map((a) => {
    const long = (foreign ? 0.05 : 0.018) * (0.75 + random() * 0.6), w = thick * 0.85;
    const drop = kit.lathe([[0, -long - w], [w * 0.85, -long - w * 0.45], [w, -long + w * 0.2], [w * 0.55, -long * 0.4], [w * 0.7, 0.004], [0, 0.006]], { segments: 12, bevel: 0 });
    return kit.place(drop, { at: [Math.sin(a) * run, NECK + up, Math.cos(a) * run] });
  });
  const g = kit.merge(kit.tube(points, thick, { closed: true, radial: 10 }), ...tears);
  return kit.group(...shrink(kit, [foreign ? [kit.paint(g, { wear: 0.55, dirt: 0.25, tone: -0.15 }), "eisen-matt"] : [g, "leuchten-orange"]]));
}

/** Ring als Form, wahlweise nach vorn gekippt. */
export const torus = (at: V3, big: number, small: number, lean = 0): Shape => {
  const s = Math.sin(lean), c = Math.cos(lean);
  return (x, y, z) => {
    const v = y - at[1], w = z - at[2], h = v * c - w * s, d = v * s + w * c;
    return Math.hypot(Math.hypot(x - at[0], d) - big, h) - small;
  };
};

/** Weicher Weg durch wenige Punkte. */
export function flow(points: readonly V3[], n: number): V3[] {
  return new CatmullRomCurve3(points.map((p) => new Vector3(...p)), false, "centripetal").getSpacedPoints(n).map((p): V3 => [p.x, p.y, p.z]);
}

/** Beide Seiten auf einmal: `f` bekommt −1 und 1. */
export const both = (f: (side: number) => SculptPart[]): SculptPart[] => [-1, 1].flatMap(f);
export const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
