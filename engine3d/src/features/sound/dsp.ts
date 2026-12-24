// Klangerzeugung als reine Rechnung auf Float32Array: ohne WebAudio, damit alles im Worker und in Node läuft und bei jedem
// Lauf dasselbe herauskommt. `wrap` heißt: Das Feld ist eine Schleife, alles läuft über das Ende hinaus vorn weiter. So
// gibt es an der Schleifengrenze keine Naht, die man überblenden müsste.
export type Rng = () => number;
export type Take = { rate: number; length: number; rng: Rng; variant: number };

/** mulberry32: 0 bis 1, gleicher Startwert, gleiche Folge */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Startwert aus einem Namen (FNV-1a) */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
export const between = (rng: Rng, a: number, b: number) => a + (b - a) * rng();
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const silence = (t: Take, seconds?: number) => new Float32Array(seconds === undefined ? t.length : Math.max(1, Math.round(seconds * t.rate)));

export function noise(length: number, rng: Rng): Float32Array {
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = rng() * 2 - 1;
  return out;
}

type FilterKind = "low" | "high" | "band";
/** Filter zweiter Ordnung (RBJ). `band` hat in der Mitte Verstärkung 1. Verändert `x`. */
export function filter(x: Float32Array, rate: number, kind: FilterKind, hz: number, q = 0.707, wrap = false): Float32Array {
  const w = (2 * Math.PI * Math.min(hz, rate * 0.45)) / rate, c = Math.cos(w), alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
  const edge = kind === "low" ? (1 - c) / 2 : (1 + c) / 2;
  const b0 = (kind === "band" ? alpha : edge) / a0, b1 = (kind === "band" ? 0 : kind === "low" ? 1 - c : -(1 + c)) / a0, b2 = (kind === "band" ? -alpha : edge) / a0;
  const a1 = (-2 * c) / a0, a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  // In der Schleife läuft der Filter erst einmal leer durch und ist beim zweiten Mal eingeschwungen.
  for (let pass = wrap ? 0 : 1; pass < 2; pass++) for (let i = 0; i < x.length; i++) {
    const v = x[i]!, y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = v; y2 = y1; y1 = y;
    if (pass) x[i] = y;
  }
  return x;
}

/** Rauschen in einem Frequenzband, `hz` als [unten, oben] */
export function bandNoise(length: number, rate: number, rng: Rng, [low, high]: readonly [number, number], wrap = false): Float32Array {
  const x = noise(length, rng);
  if (low > 0) filter(x, rate, "high", low, 0.707, wrap);
  return filter(x, rate, "low", high, 0.707, wrap);
}

/** Zählt `part` ab Sekunde `at` dazu. */
export function mix(out: Float32Array, rate: number, part: Float32Array, at: number, gain: number, wrap = false): void {
  const start = Math.round(at * rate), n = out.length;
  for (let i = 0; i < part.length; i++) {
    const k = start + i;
    if (wrap) { const j = ((k % n) + n) % n; out[j] = out[j]! + part[i]! * gain; }
    else if (k >= 0 && k < n) out[k] = out[k]! + part[i]! * gain;
  }
}

/** Multipliziert mit einer Funktion der Zeit in Sekunden. */
export function shape(x: Float32Array, rate: number, f: (sec: number) => number): Float32Array {
  for (let i = 0; i < x.length; i++) x[i] = x[i]! * f(i / rate);
  return x;
}
/** Anschlag in `attack` Sekunden, danach Abfall mit Zeitkonstante `decay` */
export const pluck = (attack: number, decay: number) => (t: number) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));

export type Mode = readonly [hz: number, gain: number, decay: number];
/** Angeschlagener Körper: Summe abklingender Töne. Zeitkonstante `decay` in Sekunden. */
export function modes(rate: number, list: readonly Mode[], seconds = Math.max(...list.map((m) => m[2])) * 6): Float32Array {
  const out = new Float32Array(Math.round(seconds * rate));
  for (const [hz, gain, decay] of list) {
    if (hz > rate * 0.45) continue;
    // Rekursion statt Sinus je Wert, das macht lange Klänge etwa zehnmal schneller.
    const w = (2 * Math.PI * hz) / rate, r = Math.exp(-1 / (decay * rate)), c = 2 * r * Math.cos(w), d = r * r;
    let y1 = 0, y0 = gain * r * Math.sin(w);
    for (let i = 1; i < out.length; i++) { out[i] = out[i]! + y0; const y = c * y0 - d * y1; y1 = y0; y0 = y; }
  }
  return out;
}
/** Verhältnisse der Eigentöne einer frei schwingenden Platte oder Stange, grob */
const PLATE = [1, 1.59, 2.14, 2.65, 2.92, 3.6, 4.06, 5.13, 5.98, 7.3];
/** Metallteil: `hz` Grundton, `ring` Nachklang in Sekunden. Höhere Töne verklingen schneller. */
export function metal(rate: number, rng: Rng, hz: number, ring: number, count = 8): Float32Array {
  return modes(rate, PLATE.slice(0, count).map((p, i) => [hz * p * between(rng, 0.985, 1.015), between(rng, 0.5, 1) / (1 + i * 0.35), ring / (1 + i * 0.45)] as const));
}
/** Rauschstoß für Aufprall, Luft und Reibung */
export function puff(rate: number, rng: Rng, seconds: number, band: readonly [number, number], attack: number, decay: number): Float32Array {
  return shape(bandNoise(Math.round(seconds * rate), rate, rng, band), rate, pluck(attack, decay));
}
/** Dumpfer Schlag: Ton, der von `from` auf `to` Hertz fällt */
export function thud(rate: number, from: number, to: number, decay: number): Float32Array {
  const out = new Float32Array(Math.round(decay * 6 * rate));
  let phase = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    phase += (to + (from - to) * Math.exp(-t / 0.03)) / rate;
    out[i] = Math.sin(2 * Math.PI * phase) * Math.min(1, t / 0.002) * Math.exp(-t / decay);
  }
  return out;
}
/** Quietschen: rauer Ton mit Obertönen, dessen Höhe `hz(t)` folgt. `rough` 0 bis 1 */
export function squeal(rate: number, rng: Rng, seconds: number, hz: (t: number) => number, rough: number): Float32Array {
  const out = new Float32Array(Math.round(seconds * rate));
  let phase = 0, drift = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, end = Math.min(1, t / 0.03, (seconds - t) / 0.06);
    drift += (rng() * 2 - 1 - drift) * 0.02;
    phase += (hz(t) * (1 + drift * rough * 0.3)) / rate;
    const p = 2 * Math.PI * phase;
    out[i] = end * (1 + drift * rough * 4) * (Math.sin(p) + 0.45 * Math.sin(2 * p) + 0.3 * Math.sin(3 * p) + 0.12 * Math.sin(5 * p));
  }
  return out;
}
/** Welle mit ganzer Zahl Schwingungen je Schleife, 0 bis 1 */
export const swell = (length: number, rate: number, turns: number, phase = 0) => (t: number) => 0.5 - 0.5 * Math.cos(2 * Math.PI * ((t * rate * turns) / length + phase));

export function peakOf(channels: readonly Float32Array[]): number {
  let m = 0;
  for (const c of channels) for (let i = 0; i < c.length; i++) m = Math.max(m, Math.abs(c[i]!));
  return m;
}
export function rmsOf(channels: readonly Float32Array[]): number {
  let s = 0, n = 0;
  for (const c of channels) { n += c.length; for (let i = 0; i < c.length; i++) s += c[i]! * c[i]!; }
  return Math.sqrt(s / Math.max(1, n));
}
