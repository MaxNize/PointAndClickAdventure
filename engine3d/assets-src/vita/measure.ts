// Misst die Vereinfachung gegen die Vorlage: Beide in dieselbe Haltung bringen, dann den Abstand der Flächen in beide
// Richtungen, je Teil. Verstecktes (hidden.ts) zählt nicht mit, es gibt dort nichts mehr zu vergleichen.
import { hiddenOf, type Model, type Slim } from "./model.ts";
import { bend, poser, type Moment, type Pose } from "../kit/import/pose.ts";
import type { Source, SourceName } from "./source.ts";
import { surfaceOf } from "./surface.ts";

export type Gap = { part: SourceName; /** Meter */ max: number; /** 99 von 100 Punkten liegen näher */ p99: number; mean: number; /** Ort der größten Abweichung */ at: [number, number, number] };

/** `step`: nur jeder n-te Punkt, für schnelle Tests. */
export function gapOf(slim: Slim, pose: Pose, step = 1): Gap {
  const { part, keep } = slim, hidden = hiddenOf(part.name), full = bend(part, pose), seen = new Set<number>(), found: number[] = [], out: Gap = { part: part.name, max: 0, p99: 0, mean: 0, at: [0, 0, 0] };
  for (let t = 0; t < part.index.length / 3; t++) if (!hidden(t)) for (let k = 0; k < 3; k++) seen.add(part.index[t * 3 + k]);
  const index = slim.index.map((i) => keep[i]), ours = surfaceOf(full, index), theirs = surfaceOf(full, part.index);
  const add = (d: number, x: number, y: number, z: number) => { found.push(d); if (d > out.max) { out.max = d; out.at = [x, y, z]; } };
  let n = 0;
  for (const i of seen) if (n++ % step === 0) { const [x, y, z] = full.subarray(i * 3, i * 3 + 3); add(ours.distance(x, y, z), x, y, z); }
  // Die Punkte der Vereinfachung liegen auf dem Original. Abweichen können nur Kanten und Flächen dazwischen.
  for (let t = 0; t < index.length; t += 3 * step) for (const w of [[1, 1, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1]]) {
    const s = w[0] + w[1] + w[2], [x, y, z] = [0, 1, 2].map((k) => (full[index[t] * 3 + k] * w[0] + full[index[t + 1] * 3 + k] * w[1] + full[index[t + 2] * 3 + k] * w[2]) / s);
    add(theirs.distance(x, y, z), x, y, z);
  }
  found.sort((a, b) => a - b);
  out.p99 = found[Math.floor(found.length * 0.99)]; out.mean = found.reduce((a, b) => a + b, 0) / found.length;
  return out;
}

export type ClipGap = { clip: string; at: number; gaps: Gap[] };
/** Jeder Augenblick mit ausgelenktem Rock, Haar und ausgelenkter Schleppe, jedes zweite Mal in Ruhe. */
export function measure(source: Source, model: Model, list: readonly Moment[], step = 1): ClipGap[] {
  const pose = poser(source), slims = model.nets.flatMap((n) => n.slims);
  return list.map((m, i) => { const p = pose({ ...m, swing: i % 2 ? 14 : 0 }); return { clip: m.clip, at: m.at, gaps: slims.map((s) => gapOf(s, p, step)) }; });
}

/** Überdeckung zweier Umrisse (Schnitt durch Vereinigung) aus Richtung `yaw` in Grad: 0 vorn, 90 Seite, 180 hinten. */
export function outline(slims: readonly Slim[], pose: Pose, yaw: number, cell = 0.0015, above = -Infinity): number {
  const width = Math.ceil(1.6 / cell), height = Math.ceil(2 / cell), c = Math.cos((yaw * Math.PI) / 180), s = Math.sin((yaw * Math.PI) / 180), theirs = new Uint8Array(width * height), ours = new Uint8Array(width * height);
  const fill = (mask: Uint8Array, p: Float64Array, index: ArrayLike<number>) => {
    for (let t = 0; t < index.length; t += 3) {
      const v = [0, 1, 2].map((k) => { const i = index[t + k] * 3; return [(p[i] * c - p[i + 2] * s + 0.8) / cell, (p[i + 1] + 0.1) / cell]; }), low = Math.max(0, Math.ceil(Math.min(v[0][1], v[1][1], v[2][1]) - 0.5)), high = Math.min(height - 1, Math.floor(Math.max(v[0][1], v[1][1], v[2][1]) - 0.5));
      for (let row = low; row <= high; row++) {
        const y = row + 0.5;
        let from = Infinity, to = -Infinity;
        for (let k = 0; k < 3; k++) { const [ax, ay] = v[k], [bx, by] = v[(k + 1) % 3]; if (ay <= y !== by <= y) { const x = ax + ((y - ay) / (by - ay)) * (bx - ax); from = Math.min(from, x); to = Math.max(to, x); } }
        for (let x = Math.max(0, Math.ceil(from - 0.5)); x <= Math.min(width - 1, Math.floor(to - 0.5)); x++) mask[row * width + x] = 1;
      }
    }
  };
  for (const { part, keep, index } of slims) { const p = bend(part, pose); fill(theirs, p, part.index); fill(ours, p, index.map((i) => keep[i])); }
  let both = 0, any = 0;
  for (let i = Math.max(0, Math.ceil((above + 0.1) / cell)) * width; i < theirs.length; i++) { both += theirs[i] & ours[i]; any += theirs[i] | ours[i]; }
  return both / any;
}
