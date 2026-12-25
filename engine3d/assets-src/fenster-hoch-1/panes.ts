// Glas, das man sieht, als gemalte Flächen (`bild`): farbiges Glas im Zeichen und Sprünge. Je Tageszeit ein
// Satz, denn es leuchtet mit dem Himmel dahinter. RGB der Vertexfarbe ist die sichtbare Farbe, A = 0.
import { BufferAttribute, BufferGeometry } from "three";
import type { V2 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { PLANE, WINDOW } from "../korridor-huelle/measures.ts";

export type Element = "feuer" | "wasser" | "luft" | "erde";
export type Hour = "tag" | "abend";
type Tone = readonly [number, number, number];
/** Scheibe mit dem Zeichen im Kopf des Fensters */
export const DISC = { y: WINDOW.height - 0.8, r: 0.36 } as const;
/** Raster der Scheiben: Zeilenhöhe, senkrechter Steg, Höhe des Flügels */
export const GRID = { step: 0.262, rows: 9, x: 0.28, wing: [0.52, 1.31] } as const;

/** Spitze oben: Feuer und Luft. Spitze unten: Wasser und Erde. */
export function triangle(element: Element, r = DISC.r - 0.04): V2[] {
  const up = element === "feuer" || element === "luft" ? 1 : -1;
  return [90, 210, 330].map((deg): V2 => { const a = (deg * Math.PI) / 180; return [Math.cos(a) * r, DISC.y + up * Math.sin(a) * r]; });
}

const GLASS: Record<Element, Tone> = { feuer: [236, 74, 40], luft: [206, 226, 210], wasser: [58, 142, 206], erde: [82, 156, 92] };
const DAY: Tone = [255, 214, 160], NIGHT: Tone = [96, 112, 190], LINE: Record<Hour, Tone> = { tag: [190, 142, 106], abend: [98, 110, 172] };
const mix = (a: Tone, b: Tone, t: number): Tone => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t))) as unknown as Tone;
const times = (a: Tone, k: number): Tone => a.map((v) => v * k) as unknown as Tone;

/** Fläche aus Dreiecken um die Mitte, Farbe je Ecke, Blick aus dem Raum */
function pane(corners: readonly V2[], z: number, paint: (p: V2) => Tone): BufferGeometry {
  const middle: V2 = [corners.reduce((s, p) => s + p[0], 0) / corners.length, corners.reduce((s, p) => s + p[1], 0) / corners.length], all = [middle, ...corners], n = corners.length;
  const area = corners.reduce((s, [x, y], i) => { const [u, v] = corners[(i + 1) % n]; return s + x * v - u * y; }, 0), g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(Float32Array.from(all.flatMap(([x, y]) => [x, y, z])), 3));
  g.setAttribute("normal", new BufferAttribute(Float32Array.from(all.flatMap(() => [0, 0, 1])), 3));
  g.setAttribute("uv", new BufferAttribute(Float32Array.from(all.flat()), 2));
  g.setAttribute("color", new BufferAttribute(Uint8Array.from(all.flatMap((p) => [...paint(p).map((v) => Math.min(255, Math.round(v))), 0])), 4, true));
  g.setIndex(corners.flatMap((_, i) => (area > 0 ? [0, i + 1, ((i + 1) % n) + 1] : [0, ((i + 1) % n) + 1, i + 1])));
  return g;
}

/** Das Zeichen: farbiges Glas, aus vier Stücken gesetzt, jedes ein wenig anders durchgefärbt */
export function coloured(kit: Kit, element: Element, hour: Hour): BufferGeometry[] {
  const [a, b, c] = triangle(element), mid = (p: V2, q: V2): V2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], random = kit.rng(`glas-${element}`), base = GLASS[element];
  return [[a, mid(a, b), mid(a, c)], [mid(a, b), b, mid(b, c)], [mid(a, c), mid(b, c), c], [mid(a, b), mid(b, c), mid(a, c)]].map((piece) => {
    const own = 0.8 + random() * 0.3, light = hour === "tag" ? 1 : 0.42;
    return pane(piece, PLANE - 0.012, ([x, y]) => times(mix(base, hour === "tag" ? DAY : NIGHT, 0.12 + 0.35 * (kit.noise(x * 9, y * 9, own) - 0.3)), own * light));
  });
}

/** Sprünge: von einem Einschlag laufen feine helle Linien weg */
export function cracks(kit: Kit, { cracks: list, seed }: { cracks: readonly (readonly [number, number, number])[]; seed: string }, hour: Hour): BufferGeometry[] {
  const random = kit.rng(`sprung-${seed}`);
  return list.flatMap(([cx, cy, size]) => Array.from({ length: 6 }, (_, i) => {
    const points: V2[] = [[cx, cy]]; let a = (i + random() * 0.7) * (Math.PI / 3);
    for (let k = 0; k < 3; k++) { a += (random() - 0.5) * 0.7; const [x, y] = points[k], step = (size / 3) * (0.6 + random() * 0.7); points.push([x + Math.cos(a) * step, y + Math.sin(a) * step]); }
    return points.slice(1).map((q, k) => { const p = points[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]), t = 0.0024 * (1 - k * 0.28), nx = (-(q[1] - p[1]) / l) * t, ny = ((q[0] - p[0]) / l) * t; return pane([[p[0] + nx, p[1] + ny], [p[0] - nx, p[1] - ny], [q[0] - nx, q[1] - ny], [q[0] + nx, q[1] + ny]], PLANE - 0.008, () => LINE[hour]); });
  }).flat());
}
