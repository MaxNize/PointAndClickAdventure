// Kreide auf einer Tafel: Striche, Schrift und kleine Zeichnungen als hauchdünne Flächen in XY, Blick nach +Z. Ein Strich besteht aus
// schmalen Bahnen nebeneinander, die abreißen, wo die Kreide das Korn nicht berührt. Auch für Karten und Pläne.
// `chalk(kit, "name")` sammelt, `done()` gibt eine fertig bemalte Geometrie für das Material `stein`: Dessen Kalkrand ist die Kreide.
import type { BufferGeometry } from "three";
import { SIGNS } from "../fenster-rund/signs.ts";
import { script, type ScriptOptions, through } from "./script.ts";
import { finish, type V2 } from "./solid.ts";
import type { Kit } from "./types.ts";

export type StrokeOptions = {
  /** Breite in Metern */ w?: number;
  /** Wie trocken die Kreide ist: 0 deckt voll, 1 lässt nur Krümel */ dry?: number;
  /** Verwischt: 0 ist frische weiße Kreide, 1 nur noch der Stein */ faint?: number;
  /** Rote Kreide statt weißer */ red?: boolean;
  /** Zittern der Hand in Metern */ shake?: number;
  /** Abstand der Stützpunkte in Metern, für Schrift unter 2 cm kleiner als die Vorgabe, 0 nimmt nur die Ecken des Zugs */ step?: number;
  /** Bahnen nebeneinander, sonst aus der Breite gerechnet */ lanes?: number;
};
export type WriteOptions = Omit<ScriptOptions, "random"> & StrokeOptions;
const STEP = 0.011, LANE = 0.0034;
/** Was von Buchstaben bleibt, wenn man sie nicht lesen kann: Bögen, Schlaufen, Ober- und Unterlängen */
const MINIMS: readonly (readonly V2[])[] = [
  [[0.05, 0], [0.08, 0.95], [0.5, 0.98], [0.62, 0]], [[0.08, 0.95], [0.12, 0.05], [0.5, 0.06], [0.62, 0.95]], [[0.62, 0.8], [0.3, 1], [0.08, 0.5], [0.3, 0.02], [0.66, 0.2]], [[0.35, 1], [0.08, 0.5], [0.35, 0], [0.6, 0.5], [0.35, 1]],
  [[0.3, 1], [0.32, 0]], [[0.25, 1.7], [0.28, 0.05], [0.5, 0]], [[0.1, 1.7], [0.12, 0], [0.55, 0.1], [0.5, 0.9], [0.14, 0.7]], [[0.08, 0], [0.12, 0.95], [0.55, 0.9]], [[0.55, 0.95], [0.12, 0.8], [0.5, 0.35], [0.1, 0.02]], [[0.6, 0.95], [0.15, 0.6], [0.55, 0.3], [0.45, -0.6], [0.1, -0.5]],
];

/** Gleiche Abstände entlang des Zugs, bei 0 die Ecken, wie sie sind */
function even(points: readonly V2[], step: number): readonly V2[] {
  if (step <= 0) return points;
  const run = [0];
  for (let i = 1; i < points.length; i++) run.push(run[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
  const total = run.at(-1)!, n = Math.max(1, Math.ceil(total / step));
  let k = 1;
  return Array.from({ length: n + 1 }, (_, i): V2 => {
    const s = (total * i) / n;
    while (k < run.length - 1 && run[k]! < s) k++;
    const a = points[k - 1]!, b = points[k]!, t = (s - run[k - 1]!) / (run[k]! - run[k - 1]! || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

export function chalk(kit: Kit, seed: string) {
  const random = kit.rng(`kreide/${seed}`), points: number[] = [], index: number[] = [], look: number[] = [];
  let stroke = 0;
  const line = (path: readonly V2[], { w = 0.009, dry = 0.3, faint = 0, red = false, shake = 0.0014, step = STEP, lanes: wanted }: StrokeOptions = {}): void => {
    const id = ++stroke, p = even(path, step).map(([x, y]): V2 => [x + shake * 2 * (kit.noise(x * 14, y * 14, id) - 0.5), y + shake * 2 * (kit.noise(x * 14, y * 14, id + 91) - 0.5)]);
    const lanes = wanted ?? Math.max(2, Math.round(w / LANE)), wide = w / lanes, press = 0.85 + 0.3 * random();
    for (let l = 0; l < lanes; l++) {
      const off = (l - (lanes - 1) / 2) * wide, rim = Math.abs(l - (lanes - 1) / 2) / (lanes / 2);
      let last = -1;
      p.forEach(([x, y], i) => {
        const a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!, len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
        // Das Korn der Tafel hängt am Ort, nicht am Strich: Wo es tief liegt, bleibt jede Kreide aus
        const grain = kit.noise((x + nx * off) * 95, (y + ny * off) * 95, 7), cover = grain + 0.45 * (1 - dry) - 0.42 * rim * (0.35 + dry) - 0.32 * dry + 0.1;
        if (cover < 0.24) { last = -1; return; }
        const half = wide * (0.3 + 0.2 * Math.min(1, cover) + 0.34 * kit.noise(x * 260 + l * 7, y * 260, 13)) * press, at = points.length / 3;
        for (const s of [-1, 1]) { points.push(x + nx * (off + s * half), y + ny * (off + s * half), 0); look.push(red ? -1 : (1 - faint) * Math.min(1, 0.42 + cover * 0.75)); }
        if (last >= 0) index.push(last, at, at + 1, last, at + 1, last + 1);
        last = at;
      });
    }
  };
  const all = (paths: readonly (readonly V2[])[], o?: StrokeOptions): void => paths.forEach((path) => line(path, o));
  const arc = (x: number, y: number, r: number | V2, from: number, to: number): V2[] => {
    const [rx, ry] = typeof r === "number" ? [r, r] : r;
    return Array.from({ length: 33 }, (_, i): V2 => { const a = ((from + ((to - from) * i) / 32) * Math.PI) / 180; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; });
  };
  return {
    line, all,
    /** Weicher Bogen durch die Punkte */
    curve: (path: readonly V2[], o?: StrokeOptions) => line(through(path, undefined, 8), o),
    arc: (x: number, y: number, r: number | V2, from: number, to: number, o?: StrokeOptions) => line(arc(x, y, r, from, to), o),
    /** Kreis von Hand: Der Schluss trifft den Anfang nicht genau */
    circle: (x: number, y: number, r: number, o?: StrokeOptions) => { const a = 60 + random() * 60; line(arc(x, y, r, a, a + 372).map(([u, v], i): V2 => [x + (u - x) * (1 + i * 0.0014), y + (v - y) * (1 + i * 0.001)]), o); },
    arrow: (path: readonly V2[], head = 0.045, o?: StrokeOptions) => {
      const p = through(path, undefined, 8), [ax, ay] = p.at(-3)!, [bx, by] = p.at(-1)!, a = Math.atan2(by - ay, bx - ax);
      line(p, o); for (const s of [-1, 1]) line([[bx, by], [bx - Math.cos(a + s * 0.5) * head, by - Math.sin(a + s * 0.5) * head]], o);
    },
    /** Schraffur in einem Kasten, die Seite der Kreide. `free` [x, y, r] bleibt frei */
    hatch: ([x0, y0]: V2, [x1, y1]: V2, gap: number, o?: StrokeOptions, free?: readonly [number, number, number]) => { for (let x = x0; x < x1 + (y1 - y0); x += gap * (0.8 + 0.4 * random())) { const a = Math.max(0, x - x1), b = Math.min(y1 - y0, x - x0); if (b - a <= gap * 0.4) continue; let run: V2[] = []; const flush = () => { if (run.length > 1) line(run, o); run = []; }; for (const [u, v] of even([[x - a, y0 + a], [x - b, y0 + b]], 0.02)) if (free && Math.hypot(u - free[0], v - free[1]) < free[2]) flush(); else run.push([u, v]); flush(); } },
    /** Zeichen eines Metalls: blei, zinn, eisen, gold, kupfer, quecksilber, silber */
    sign: (name: string, [x, y]: V2, size: number, o?: StrokeOptions) => all(SIGNS[name]!.map((path) => path.map(([u, v]): V2 => [x + u * size, y + v * size])), o),
    /** Schreibt eine Zeile und gibt ihre Länge zurück */
    write: (text: string, at: V2, { size, align, slant, hand, narrow, ...o }: WriteOptions): number => { const { strokes, width } = script(text, at, { size, random, ...(align && { align }), ...(slant !== undefined && { slant }), ...(hand !== undefined && { hand }), ...(narrow !== undefined && { narrow }) }); all(strokes, { w: size * 0.13, shake: 0, ...o }); return width; },
    /** Eine Zeile unleserlicher Schrift, genau `width` lang. `size` ist die Höhe kleiner Buchstaben. Sechs bis zwölf Dreiecke je Buchstabe */
    scrawl: ([x0, y]: V2, width: number, size: number, o?: StrokeOptions): void => {
      const pitch = size * 0.66, count = Math.round(width / pitch);
      for (let i = 0, left = 0; i < count; i++) {
        if (left-- <= 0) { left = 2 + Math.floor(random() * 7); if (i > 0 && i < count - 2) continue; }
        const shape = MINIMS[Math.floor(random() * MINIMS.length)]!, x = x0 + i * (width / count), lift = 0.94 + 0.12 * random();
        line(shape.map(([u, v]): V2 => [x + u * pitch, y + v * size * lift]), { w: size * 0.17, lanes: 1, step: 0, shake: 0, ...o });
      }
    },
    done: (): BufferGeometry => {
      const g = finish({ points, index }), at = g.attributes.position, seen = new Map<string, number>();
      for (let i = 0; i < look.length; i++) seen.set(`${points[i * 3]!.toFixed(4)},${points[i * 3 + 1]!.toFixed(4)}`, look[i]!);
      const of = (v: readonly number[]) => seen.get(`${v[0]!.toFixed(4)},${v[1]!.toFixed(4)}`) ?? 0.8;
      if (at.count === 0) throw new Error("Auf der Tafel steht nichts");
      kit.paint(g, { dirt: 1, wear: 0.4, where: (p) => Math.max(0, of(p)) });
      kit.paint(g, { tone: 1, where: (p) => (of(p) < 0 ? 1 : 0) });
      g.userData.painted = true;
      return g;
    },
  };
}
export type Chalk = ReturnType<typeof chalk>;
