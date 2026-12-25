// Vitas Rock, neu geschnitten: drei Lagen mit Falten, die im Bund entspringen und nach unten aufgehen, Bogenkante mit Einfassung und
// geklöppelter Spitze, Innenseite und Stoffdicke. Weite und Länge sind an den Lagen der Vorlage gemessen.
// Die alte Bahn hatte vorn eine Naht, an der die UV einmal ganz zurücklief: Dort drängte sich das ganze Gewebe in einem hellen Streifen.
// Für die nächste Figur: Lagen in `LAYERS` (Bund, Saum, Abstand, Spitze), Zahl der Falten und Bögen in `PLEATS` und `ARCS`.
import { Vector3 } from "three";
import type { SourceName, SourcePart } from "./source.ts";
import { borrowPainted } from "../kit/figur/weights.ts";
import { DENSITY, type Density } from "./detail.ts";
import { smooth } from "../kit/figur/shape.ts";

const TURN = 48, RISE = 24;
/** Weite je Richtung und Höhe, ohne die Falten der Vorlage: über 60° gemittelt */
function widthOf(part: SourcePart): { at(phi: number, y: number): number; low: number; high: number } {
  let low = 9, high = -9; for (let i = 1; i < part.position.length; i += 3) { low = Math.min(low, part.position[i]!); high = Math.max(high, part.position[i]!); }
  const far = new Float32Array(TURN * RISE), row = (y: number) => Math.min(RISE - 1, Math.max(0, Math.floor(((y - low) / (high - low)) * RISE)));
  for (let i = 0; i < part.position.length; i += 3) { const [x, y, z] = [part.position[i]!, part.position[i + 1]!, part.position[i + 2]!], k = row(y) * TURN + (Math.floor((Math.atan2(x, z) / (2 * Math.PI) + 1) * TURN) % TURN); far[k] = Math.max(far[k]!, Math.hypot(x, z)); }
  for (let j = 1; j < RISE; j++) for (let i = 0; i < TURN; i++) if (!far[j * TURN + i]) far[j * TURN + i] = far[(j - 1) * TURN + i]!;
  for (let j = RISE - 2; j >= 0; j--) for (let i = 0; i < TURN; i++) if (!far[j * TURN + i]) far[j * TURN + i] = far[(j + 1) * TURN + i]!;
  const soft = far.map((_, k) => { let s = 0; for (let d = -4; d <= 4; d++) s += far[Math.floor(k / TURN) * TURN + ((k % TURN) + d + TURN) % TURN]!; return s / 9; });
  return { low, high, at(phi, y) {
    const u = (((phi / (2 * Math.PI)) % 1) + 1) % 1 * TURN - 0.5, v = Math.min(RISE - 1.001, Math.max(0, ((y - low) / (high - low)) * RISE - 0.5)), i = Math.floor(u), j = Math.floor(v), get = (a: number, b: number) => soft[b * TURN + ((a + TURN) % TURN)]!, line = (b: number) => get(i, b) * (1 - u + i) + get(i + 1, b) * (u - i);
    return line(j) * (1 - v + j) + line(Math.min(RISE - 1, j + 1)) * (v - j);
  } };
}

/** Bögen am Saum, je Hauptfalte zwei */
const ARCS = 28, PLEATS = 14;
/** Falten: runder Rücken, schmales Tal. Die Hauptfalten beginnen im Bund, dazwischen öffnen sich weiter unten kleinere. −1 bis 1 */
function pleat(phi: number, t: number): number {
  const x = phi + 0.035 * Math.sin(3 * phi + 1.1) + 0.02 * Math.sin(7 * phi + 0.4), main = Math.abs(Math.cos(x * PLEATS * 0.5)) ** 0.62 * 1.7 - 1, high = 0.72 + 0.28 * Math.sin(phi * 5.3 + 2);
  const small = Math.abs(Math.cos(x * PLEATS + 0.5)) ** 0.8 - 0.62;
  return main * high * (0.16 + 0.84 * smooth(0, 0.95, t)) + 0.55 * small * smooth(0.3, 1, t);
}

type Layer = { top: number; hem: number; /** Abstand zur äußersten Lage */ under: number; swing: number; part: "rock" | "rock-hell"; lace: boolean; deep: number };
const LAYERS: readonly Layer[] = [
  { top: 1.049, hem: 0.919, under: 0, swing: 0.0052, part: "rock", lace: true, deep: 0.0075 },
  { top: 1.03, hem: 0.889, under: 0.0046, swing: 0.0056, part: "rock", lace: false, deep: 0.007 },
  { top: 1.0, hem: 0.866, under: 0.009, swing: 0.006, part: "rock-hell", lace: true, deep: 0.006 },
];

export class Mesh {
  position: number[] = []; uv: number[] = []; index: number[] = [];
  add(p: Vector3, u: number, v: number): number { this.position.push(p.x, p.y, p.z); this.uv.push(u, v); return this.position.length / 3 - 1; }
  quad(a: number, b: number, c: number, d: number): void { this.index.push(a, b, c, a, c, d); }
  /** Normalen aus den Dreiecken, gewogen mit ihrer Fläche. `same` legt Punkte zusammen, die an der Naht doppelt liegen. */
  normals(): Float32Array {
    const n = new Float64Array(this.position.length), key = new Map<string, number>(), id = Array.from({ length: this.position.length / 3 }, (_, i) => { const k = [0, 1, 2].map((c) => Math.round(this.position[i * 3 + c]! * 1e5)).join(); return key.get(k) ?? key.set(k, i).get(k)!; });
    const P = (i: number) => new Vector3().fromArray(this.position, i * 3);
    for (let t = 0; t < this.index.length; t += 3) { const [a, b, c] = [this.index[t]!, this.index[t + 1]!, this.index[t + 2]!], f = P(b).sub(P(a)).cross(P(c).sub(P(a))); for (const v of [a, b, c]) { n[id[v]! * 3]! += f.x; n[id[v]! * 3 + 1]! += f.y; n[id[v]! * 3 + 2]! += f.z; } }
    return Float32Array.from({ length: n.length }, (_, k) => { const i = id[Math.floor(k / 3)]! * 3; return n[i + (k % 3)]! / (Math.hypot(n[i]!, n[i + 1]!, n[i + 2]!) || 1); });
  }
  /** Schnur aus vier Kanten durch die Punkte, `r` ist der halbe Durchmesser */
  cord(path: readonly Vector3[], r: number, sides = 4): void {
    const rows = path.map((p, i) => {
      const way = (path[i + 1] ?? p).clone().sub(path[i - 1] ?? p).normalize(), out = new Vector3(p.x, 0, p.z).normalize(), side = new Vector3().crossVectors(way, out).normalize(), up = new Vector3().crossVectors(side, way);
      return Array.from({ length: sides }, (_, k) => { const a = ((k + 0.5) / sides) * 2 * Math.PI; return this.add(p.clone().addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r), i * 0.002, k * r * 1.6); });
    });
    for (let i = 1; i < rows.length; i++) for (let k = 0; k < sides; k++) { const m = (k + 1) % sides; this.quad(rows[i - 1]![k]!, rows[i]![k]!, rows[i]![m]!, rows[i - 1]![m]!); }
  }
}

/** Feineres Gewebe als an der Mütze: 1 in der UV sind 0,6 m */
const FINE = 1.65;
const THICK = 0.0013;
/** `above`: Saum der Lage darüber. Was weiter darunter liegt, sieht man nie. */
function sew(l: Layer, above: number, width: ReturnType<typeof widthOf>, cloth: Mesh, trim: Mesh, d: Density["skirt"]): void {
  const COLUMNS = ARCS * d.columns, start = Math.min(l.top, above + d.under), part = (l.top - start) / (l.top - l.hem), ROWS = Math.max(4, Math.round(d.rows * (1 - part))), INSIDE = Math.max(2, Math.round(d.inside * (1 - part)));
  const arc = (phi: number) => Math.abs(Math.sin((phi * ARCS) / 2)) ** 0.75, hem = (phi: number) => l.hem - l.deep * (arc(phi) - 0.5), full = (y: number) => (l.top - y) / (l.top - l.hem);
  const spot = (phi: number, y: number, inward = 0) => { const t = full(y), r = width.at(phi, Math.max(width.low, y)) + Math.max(0, width.low - y) * 0.42 - 0.0022 - l.under * smooth(0, 0.35, t + 0.2) + l.swing * pleat(phi, t) - inward; return new Vector3(Math.sin(phi) * r, y, Math.cos(phi) * r); };
  const grid = (rows: number, inward: number) => Array.from({ length: rows + 1 }, (_, j) => Array.from({ length: COLUMNS + 1 }, (_, i) => { const phi = (i / COLUMNS) * 2 * Math.PI - Math.PI, t = j / rows, y = start + (hem(phi) - start) * t; return cloth.add(spot(phi, y, inward), phi * 0.108 * FINE, (l.top - y) * 1.04 * FINE); }));
  const out = grid(ROWS, 0), back = grid(INSIDE, THICK);
  for (let i = 0; i < COLUMNS; i++) {
    for (let j = 0; j < ROWS; j++) cloth.quad(out[j]![i]!, out[j + 1]![i]!, out[j + 1]![i + 1]!, out[j]![i + 1]!);
    for (let j = 0; j < INSIDE; j++) cloth.quad(back[j]![i]!, back[j]![i + 1]!, back[j + 1]![i + 1]!, back[j + 1]![i]!);
  }
  const ring = (f: (phi: number) => Vector3, r: number, into: Mesh, sides = 5) => into.cord(Array.from({ length: COLUMNS + 1 }, (_, i) => f((i / COLUMNS) * 2 * Math.PI - Math.PI)), r, sides);
  ring((phi) => spot(phi, hem(phi), THICK / 2), 0.0012, cloth); // Einfassung des Saums
  if (!l.lace) return;
  // Spitze: ein zweiter Bogen, Stege dorthin und kleine Ösen daran
  const wide = 0.0095, edge = (phi: number) => hem(phi) - wide * (0.35 + 0.65 * arc(phi));
  ring((phi) => spot(phi, edge(phi), 0.0008), 0.00062, trim, 4);
  ring((phi) => spot(phi, hem(phi) - wide * 0.42 * (0.35 + 0.65 * arc(phi)), 0.0008), 0.00042, trim, 3);
  for (let a = 0; a < ARCS; a++) for (let k = 0; k < d.bars; k++) {
    const phi = -Math.PI + ((a + (k + 0.5) / d.bars) / ARCS) * 2 * Math.PI, half = (Math.PI / ARCS / d.bars) * 0.875;
    trim.cord([-1, 1].map((s) => (s < 0 ? spot(phi, hem(phi), 0.0008) : spot(phi, edge(phi), 0.0008))), 0.00045, 3);
    trim.cord(Array.from({ length: d.loop + 1 }, (_, i) => i / d.loop).map((s) => { const p = phi + half * Math.cos(Math.PI * (1 - s)); return spot(p, edge(p) - 0.0026 * Math.sin(Math.PI * s), 0.0008); }), 0.00042, 3);
  }
}

const mean = ({ color }: SourcePart): [number, number, number] => [0, 1, 2].map((k) => { let s = 0; for (let i = k; i < color.length; i += 3) s += color[i]!; return s / (color.length / 3); }) as [number, number, number];
/** Beide Teile des Rocks: dunkles Tuch und der helle Unterrock samt aller Spitze */
export function sewSkirt(dark: SourcePart, light: SourcePart, density: Density["skirt"] = DENSITY.normal.skirt): { rock: SourcePart; "rock-hell": SourcePart } {
  const width = widthOf(dark), made = { rock: new Mesh(), "rock-hell": new Mesh() }, lace = { rock: new Mesh(), "rock-hell": new Mesh() };
  LAYERS.forEach((l, i) => sew(l, LAYERS[i - 1]?.hem ?? 9, width, made[l.part], lace["rock-hell"], density));
  const finish = (name: "rock" | "rock-hell", old: SourcePart, meshes: readonly Mesh[]): SourcePart => {
    const tone = mean(old), position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = [];
    for (const m of meshes) { const base = position.length / 3; for (const v of m.position) position.push(v); for (const v of m.normals()) normal.push(v); for (const v of m.uv) uv.push(v); for (const i of m.index) index.push(base + i); }
    const at = Float32Array.from(position), { joint, weight } = borrowPainted(old, at);
    return { name: name as SourceName, position: at, normal: Float32Array.from(normal), uv: Float32Array.from(uv), color: Float32Array.from({ length: at.length }, (_, i) => tone[i % 3]!), joint, weight, index: Uint32Array.from(index) };
  };
  return { rock: finish("rock", dark, [made.rock]), "rock-hell": finish("rock-hell", light, [made["rock-hell"], lace["rock-hell"]]) };
}
