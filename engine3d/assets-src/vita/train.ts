// Saum der Schleppe: Einfassung und Spitze entlang ihrer Unterkante, und Falten, die im Bund beginnen.
// Für die nächste Figur: `trainTrim` findet die Unterkante jedes hinten offenen Tuchs selbst, nur die Faltenliste `FOLDS` ist Vitas.
import { Vector3 } from "three";
import type { SourceName, SourcePart } from "./source.ts";
import { borrowPainted } from "../kit/figur/weights.ts";
import { DENSITY, type Density } from "./detail.ts";
import { Mesh } from "./skirt.ts";
import { smooth, type Relief } from "../kit/figur/shape.ts";

/** Unterkante von einer Seite zur anderen: je Richtung der tiefste Punkt der Außenseite, auf den Kanten gesucht */
function hemOf({ position, index }: SourcePart, BINS: number): Vector3[] {
  const low = new Map<number, Vector3>(), P = (i: number) => new Vector3().fromArray(position, i * 3), put = (p: Vector3) => {
    const turn = Math.atan2(p.x, -p.z), k = Math.round(((turn / Math.PI + 1) / 2) * BINS * 2), old = low.get(k); if (p.y < 0.45 && (!old || p.y < old.y)) low.set(k, p); };
  for (let t = 0; t < index.length; t += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) for (let s = 0; s <= 4; s++) put(P(index[t + a]!).lerp(P(index[t + b]!), s / 4));
  const line = [...low].sort((a, b) => a[0] - b[0]).map(([, p]) => p);
  // Ein Durchgang glättet das Raster, die Spitzen der Bögen bleiben
  return line.map((p, i) => (i && i < line.length - 1 ? p.clone().multiplyScalar(2).add(line[i - 1]!).add(line[i + 1]!).divideScalar(4) : p));
}

export function trainTrim(train: SourcePart, light: SourcePart, { bins }: Density["train"] = DENSITY.normal.train): SourcePart {
  const hem = hemOf(train, bins), mesh = new Mesh(), drop = (p: Vector3, by: number) => new Vector3(p.x * (1 + by * 0.3), p.y - by, p.z * (1 + by * 0.3)), wide = 0.017;
  mesh.cord(hem, 0.0016, 5);
  mesh.cord(hem.map((p) => drop(p, wide * 0.45)), 0.0005, 3);
  const far = hem.map((p, i) => drop(p, wide * (0.72 + 0.28 * Math.abs(Math.sin((i * Math.PI) / 6))))); mesh.cord(far, 0.0007, 4);
  hem.forEach((p, i) => { if (i % 2 === 0) mesh.cord([p, far[i]!], 0.0005, 3); });
  for (let i = 0; i + 3 < far.length; i += 3) mesh.cord([far[i]!, drop(far[i + 1]!, 0.0032), drop(far[i + 2]!, 0.0032), far[i + 3]!], 0.0005, 3);
  const position = Float32Array.from(mesh.position), { joint, weight } = borrowPainted(train, position), tone = [0, 1, 2].map((k) => light.color[k]!);
  return { name: "spitze" as SourceName, position, normal: mesh.normals(), uv: Float32Array.from(mesh.uv), color: Float32Array.from({ length: position.length }, (_, i) => tone[i % 3]!), joint, weight, index: Uint32Array.from(mesh.index) };
}

/** Zusätzliche Falten: schmale Grate aus dem Bund, die nach unten breiter und flacher auslaufen, einige enden früher */
const FOLDS = [[-1.25, 0.0034, 0.3], [-1.02, 0.0046, 0.62], [-0.8, 0.003, 0.36], [-0.61, 0.0048, 0.7], [-0.4, 0.0034, 0.3], [-0.2, 0.0044, 0.58], [0.03, 0.0036, 0.4], [0.24, 0.0048, 0.72], [0.45, 0.003, 0.34], [0.66, 0.0046, 0.6], [0.86, 0.0036, 0.3], [1.06, 0.0046, 0.66], [1.27, 0.0032, 0.34]] as const;
export const flow: Relief = (p) => {
  const t = (1.03 - p.y) / 0.78, turn = Math.atan2(p.x, -p.z), r = Math.hypot(p.x, p.z);
  return smooth(0, 0.05, t) * FOLDS.reduce((sum, [at, high, long]) => { const d = Math.abs(turn - at - 0.03 * Math.sin(t * 5 + at * 9)) * r / (0.006 + 0.012 * t); return sum + high * (Math.exp(-d) - 0.3 * Math.exp(-(((d - 1.9) / 1.1) ** 2))) * smooth(long * 1.25, long * 0.35, t); }, 0);
};
