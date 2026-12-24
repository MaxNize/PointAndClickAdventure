// Malerei aus Dreiecken: Flächen, Umrisse und einzelne Pinselstriche mit eigener Farbe je Punkt, alles eine Geometrie für `bild`.
import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from "three";
import type { V2, V3 } from "./solid.ts";

export type RGB = readonly [number, number, number];
export const rgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as RGB;
export const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * clamp(t)) as unknown as RGB;
/** Heller oder dunkler, 0 lässt den Ton. */
export const shade = (c: RGB, by: number): RGB => (by > 0 ? mix(c, [255, 240, 205], by) : mix(c, [24, 12, 22], -by));
/** Farbe aus einer Reihe von Stufen [Stelle, Farbe]. */
export function ramp(stops: readonly (readonly [number, string])[], t: number): RGB {
  const i = Math.max(1, stops.findIndex(([at]) => at >= t)), [a, b] = t >= stops[stops.length - 1][0] ? [stops[stops.length - 1], stops[stops.length - 1]] : [stops[i - 1], stops[i]];
  return mix(rgb(a[1]), rgb(b[1]), b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]));
}

/** Farbe nach dem Ort auf der Malfläche, nicht im Raum. */
export type Tone = RGB | ((x: number, y: number) => RGB);
/** Wie eine Fläche im Raum liegt: Punkt der Malfläche nach Punkt im Raum. */
export type Place = (x: number, y: number) => V3;

/** Malfläche irgendwo im Raum: `x` läuft entlang `along`, sichtbar ist die Seite, zu der `normal` zeigt, `lift` liegt darüber. */
export function onto(origin: V3, normal: V3, along: V3, lift = 0): Place {
  const unit = ([a, b, c]: V3): V3 => { const l = Math.hypot(a, b, c) || 1; return [a / l, b / l, c / l]; }, cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const n = unit(normal), side = unit(cross(n, along)), t = cross(side, n);
  return (x, y) => [0, 1, 2].map((k) => origin[k]! + t[k]! * x + side[k]! * y + n[k]! * lift) as unknown as V3;
}

export class Canvas {
  /** Anteil der Umgebungsverdeckung, den die nächsten Striche annehmen: 0 bleibt reine Farbe, 1 lässt Schatten am Fuß einer Figur zu. */
  cover = 0;
  private points: number[] = [];
  private index: number[] = [];
  private colors: number[] = [];

  private put(at: Place, x: number, y: number, tone: Tone): void {
    const p = at(x, y), c = typeof tone === "function" ? tone(x, y) : tone;
    if (![...p, ...c].every(Number.isFinite)) throw new Error(`pinsel: keine Zahl bei ${x}, ${y}`);
    this.points.push(...p);
    this.colors.push(...c.map((v) => Math.max(0, Math.min(255, Math.round(v)))), Math.round(this.cover * 255));
  }

  get triangles(): number { return this.index.length / 3; }

  /** Raster aus Linien, für Grund und Himmel. */
  grid(xs: readonly number[], ys: readonly number[], at: Place, tone: Tone): void {
    const first = this.points.length / 3, n = xs.length;
    for (const y of ys) for (const x of xs) this.put(at, x, y, tone);
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < n - 1; i++) { const k = first + j * n + i; this.index.push(k, k + 1, k + n + 1, k, k + n + 1, k + n); }
  }

  /** Gefüllter Umriss. */
  shape(outline: readonly V2[], at: Place, tone: Tone): void {
    const first = this.points.length / 3, area = outline.reduce((s, [x, y], i) => { const [u, v] = outline[(i + 1) % outline.length]; return s + x * v - u * y; }, 0), ring = area < 0 ? [...outline].reverse() : outline;
    for (const [x, y] of ring) this.put(at, x, y, tone);
    for (const t of ShapeUtils.triangulateShape(ring.map(([x, y]) => new Vector2(x, y)), [])) this.index.push(...t.map((i) => first + i));
  }

  /**
   * Ein Strich mit dem Borstenpinsel: spitz aufgesetzt, leicht gebogen, eine Kante mit mehr Farbe als die andere. `turn` in
   * Bogenmaß, `bend` in Teilen der Länge.
   */
  stroke([x, y]: V2, length: number, width: number, turn: number, at: Place, tone: RGB, bend = 0, thick = 0.07): void {
    const [c, s] = [Math.cos(turn), Math.sin(turn)], first = this.points.length / 3;
    const corner = (u: number, v: number, light: number) => { const a = u * length, b = v * width + bend * length * (0.25 - u * u) * 4; this.put(at, x + a * c - b * s, y + a * s + b * c, shade(tone, light)); };
    corner(-0.5, 0.1, 0); corner(-0.28, -0.5, -thick); corner(0.3, -0.42, -thick); corner(0.5, 0, 0); corner(0.24, 0.5, thick); corner(-0.34, 0.46, thick);
    this.index.push(first, first + 1, first + 5, first + 1, first + 2, first + 5, first + 2, first + 4, first + 5, first + 2, first + 3, first + 4);
  }

  /**
   * Strich mit sichtbaren Borsten: `bands` Streifen nebeneinander, jeder etwas heller oder dunkler und mit eigenem Anfang und Ende.
   * Gebogen kostet er 4 Dreiecke je Streifen, gerade 2. `end`: Farbe, in die er ausläuft. `round`: 1 läuft spitz zu, 0 endet stumpf.
   */
  bristle([x, y]: V2, length: number, width: number, turn: number, at: Place, tone: RGB, random: () => number, { bands = 2, bend = 0, thick = 0.09, end = tone, round = 1 }: { bands?: number; bend?: number; thick?: number; end?: RGB; round?: number } = {}): void {
    const [c, s] = [Math.cos(turn), Math.sin(turn)], first = this.points.length / 3, n = bands + 1, rows = bend ? 3 : 2;
    // Die Mitte setzt früher auf und hebt später ab: ein Strich mit rundem Kopf, keine Papierschnitzel.
    const edge = Array.from({ length: n }, (_, k) => ({ v: (k / bands - 0.5) * width, from: -0.5 + Math.abs(k / bands - 0.5) * 0.3 * round + random() * 0.05, to: 0.5 - Math.abs(k / bands - 0.5) * 0.56 * round - random() * 0.1, light: (random() - 0.5) * 2 * thick + (k === bands ? thick * 0.6 : k ? 0 : -thick * 0.6) }));
    for (let r = 0; r < rows; r++) for (const { v, from, to, light } of edge) {
      const t = r / (rows - 1), u = from + (to - from) * t, a = u * length, b = v * (1 - 0.35 * t * round) + bend * length * (0.25 - u * u) * 4;
      this.put(at, x + a * c - b * s, y + a * s + b * c, shade(mix(tone, end, t * t), light));
    }
    for (let r = 0; r < rows - 1; r++) for (let k = 0; k < bands; k++) { const a = first + r * n + k; this.index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
  }

  /** Dreieck frei im Raum, jede Ecke mit eigener Farbe. `both`: auch von hinten zu sehen. */
  facet(corners: readonly [V3, V3, V3], tones: readonly [RGB, RGB, RGB], both = false): void {
    // Jede Seite mit eigenen Punkten, sonst höben sich ihre Normalen auf.
    for (const order of both ? [[0, 1, 2], [0, 2, 1]] : [[0, 1, 2]]) {
      const first = this.points.length / 3;
      for (const i of order) this.put(() => corners[i]!, 0, 0, tones[i]!);
      this.index.push(first, first + 1, first + 2);
    }
  }

  /** Fertiges Netz übernehmen, die Farbe kommt aus Ort und Normale. */
  body(g: BufferGeometry, tone: (p: V3, n: V3) => RGB): void {
    const first = this.points.length / 3, p = g.getAttribute("position"), n = g.getAttribute("normal");
    for (let i = 0; i < p.count; i++) { const at: V3 = [p.getX(i), p.getY(i), p.getZ(i)]; this.put(() => at, 0, 0, tone(at, [n.getX(i), n.getY(i), n.getZ(i)])); }
    if (g.index) for (const i of g.index.array) this.index.push(first + i); else for (let i = 0; i < p.count; i++) this.index.push(first + i);
  }

  /** Kurzer Tupfer für Laub, unten breit, oben spitz. */
  dab([x, y]: V2, length: number, width: number, turn: number, at: Place, tone: RGB): void {
    const [c, s] = [Math.cos(turn), Math.sin(turn)], first = this.points.length / 3;
    for (const [u, v, light] of [[-0.5, 0, -0.06], [-0.1, -0.7, 0], [0.5, 0, 0.05], [-0.1, 0.7, 0.03]]) this.put(at, x + u * length * c - v * width * s, y + u * length * s + v * width * c, shade(tone, light));
    this.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  geometry(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(this.points), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(this.points.flatMap((_, i) => (i % 3 === 0 ? [this.points[i], this.points[i + 1]] : []))), 2));
    g.setAttribute("color", new BufferAttribute(new Uint8Array(this.colors), 4, true));
    g.setIndex(this.index);
    // Unbeleuchtet, aber die Verdeckung der Bildkette rechnet mit der Normale: Zeigt sie weg vom Auge, wird die Farbe schwarz.
    g.computeVertexNormals();
    g.userData.painted = true;
    return g;
  }
}
