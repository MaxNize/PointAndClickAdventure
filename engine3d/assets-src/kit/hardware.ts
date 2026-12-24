// Kleinteile, die sich wiederholen: Nieten und Schrauben, Kettenglieder, Federn. Dazu Helfer, die Plätze ausrechnen.
import type { BufferGeometry } from "three";
import { Vector3 } from "three";
import { extrude, lathe, tube } from "./geom.ts";
import { csg } from "./manifold.ts";
import { circle } from "./outline.ts";
import { merge, place, toMatrix, type Placement, type V2, type V3 } from "./solid.ts";

export type HeadStyle = "round" | "flat" | "hex" | "slot";
export type RivetOptions = {
  radius: number;
  height?: number;
  style?: HeadStyle;
  /** Richtung, in die der Kopf zeigt. Vorgabe +Z (aus der Wand heraus). */
  up?: V3;
  segments?: number;
};

/** Ein Kopf, Fuß bei y = 0, zeigt nach +Y. Steckt ein wenig in der Fläche, damit kein Spalt bleibt. */
export function head({ radius: r, height = r * 0.62, style = "round", segments = 12 }: RivetOptions): BufferGeometry {
  const sunk = -r * 0.15;
  if (style === "round") {
    const steps = 4, dome = Array.from({ length: steps + 1 }, (_, i): V2 => { const a = (i / steps) * (Math.PI / 2); return [Math.cos(a) * r, Math.sin(a) * height]; });
    return lathe([[0, sunk], [r, sunk], ...dome.slice(0, -1), [0, height]], { segments, bevel: 0 });
  }
  if (style === "hex") {
    const nut = place(extrude(circle(r, 6), { depth: height, bevel: r * 0.1, segments: 1, rim: 0 }), { rotate: [-90, 0, 0] });
    const washer = lathe([[0, sunk], [r * 1.25, sunk], [r * 1.25, height * 0.18], [0, height * 0.18]], { segments: 16, bevel: r * 0.05, bevelSegments: 1 });
    return merge(nut, washer);
  }
  const disc = lathe([[0, sunk], [r, sunk], [r, height * 0.7], [r * 0.72, height], [0, height]], { segments: Math.max(segments, 14), bevel: r * 0.06, bevelSegments: 1 });
  if (style === "flat") return disc;
  return csg.cut(disc, place(extrude([[-r * 1.2, 0], [r * 1.2, 0], [r * 1.2, r], [-r * 1.2, r]], { depth: r * 0.26, bevel: 0, center: true }), { at: [0, height * 0.5, 0] }));
}

/** Nieten oder Schrauben an vielen Plätzen, als eine Geometrie. Kostet keinen eigenen Zeichenaufruf. */
export function rivets(at: readonly V3[], options: RivetOptions): BufferGeometry {
  const one = head(options), up = options.up ?? [0, 0, 1];
  // Jeder Kopf sitzt etwas anders gedreht, wie von Hand gesetzt. Bei runden sieht man es nicht.
  return merge(at.map((p, i) => place(place(one, { rotate: [0, (i * 137.5) % 360, 0] }), { at: p, up })));
}

/** Gleichmäßige Plätze von `from` nach `to`. Zahl oder höchster Abstand in Metern. */
export function row(from: V3, to: V3, by: { count: number } | { spacing: number }): V3[] {
  const a = new Vector3(...from), b = new Vector3(...to), count = "count" in by ? by.count : Math.max(2, Math.round(a.distanceTo(b) / by.spacing) + 1);
  return Array.from({ length: count }, (_, i) => a.clone().lerp(b, count === 1 ? 0.5 : i / (count - 1)).toArray() as unknown as V3);
}

/** Plätze auf einem Kreis um `center`, Achse frei wählbar (Vorgabe Z). */
export function ring(radius: number, count: number, { center = [0, 0, 0] as V3, axis = "z" as "x" | "y" | "z", start = 0 } = {}): V3[] {
  return Array.from({ length: count }, (_, i): V3 => {
    const a = (start * Math.PI) / 180 + (i / count) * Math.PI * 2, c = Math.cos(a) * radius, s = Math.sin(a) * radius;
    const p = axis === "z" ? [c, s, 0] : axis === "y" ? [c, 0, s] : [0, c, s];
    return [center[0] + p[0], center[1] + p[1], center[2] + p[2]];
  });
}

export type ChainSpec = { path: readonly V3[]; length?: number; width?: number; wire?: number; closed?: boolean };
export type Links = { link: BufferGeometry; places: Placement[] };

/** Ein Glied und die Plätze aller Glieder, jedes zweite quer. Für Ketten, die laufen: `kit.instances(link, …, places)`. */
export function chainLinks({ path, length = 0.05, width = length * 0.62, wire = length * 0.14, closed = false }: ChainSpec): Links {
  const w = (width - wire) / 2, l = (length - wire) / 2 - w, pitch = length - wire * 2;
  const oval: V3[] = [];
  for (const side of [1, -1]) for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI; oval.push([Math.cos(a) * w * side, side * l + Math.sin(a) * w * side, 0]); }
  const link = tube(oval, wire / 2, { closed: true, radial: 7 });
  const line = path.map((p) => new Vector3(...p));
  if (closed) line.push(line[0].clone());
  const lengths = [0];
  for (let i = 1; i < line.length; i++) lengths.push(lengths[i - 1] + line[i].distanceTo(line[i - 1]));
  const total = lengths[lengths.length - 1];
  let count = Math.max(1, Math.round(total / pitch));
  if (closed && count % 2) count++; // sonst stoßen zwei gleich gedrehte Glieder aneinander
  const at = (d: number) => { let i = 1; while (i < line.length - 1 && lengths[i] < d) i++; return line[i - 1].clone().lerp(line[i], (d - lengths[i - 1]) / (lengths[i] - lengths[i - 1])); };
  const places = Array.from({ length: count }, (_, i): Placement => {
    const step = total / count, a = at(i * step), b = at((i + 1) * step);
    return { at: a.clone().add(b).multiplyScalar(0.5).toArray() as unknown as V3, up: b.sub(a).normalize().toArray() as unknown as V3, rotate: [0, i % 2 ? 90 : 0, 0] };
  });
  return { link, places };
}

/** Kette, die hängt oder liegt, als eine Geometrie. */
export function chain(spec: ChainSpec): BufferGeometry {
  const { link, places } = chainLinks(spec);
  return merge(places.map((p) => place(link, toMatrix(p))));
}

/** Schraubenfeder um Y, Fuß bei y = 0. */
export function spring({ radius, height, turns, wire, radial = 7 }: { radius: number; height: number; turns: number; wire: number; radial?: number }): BufferGeometry {
  const n = Math.max(8, Math.round(turns * 16));
  return tube(Array.from({ length: n + 1 }, (_, i): V3 => { const a = (i / 16) * Math.PI * 2; return [Math.cos(a) * radius, wire + (i / n) * (height - 2 * wire), Math.sin(a) * radius]; }), wire, { radial });
}
