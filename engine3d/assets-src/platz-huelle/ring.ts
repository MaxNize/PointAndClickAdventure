// Der Ring aus der Nähe: zwei gebrochene Flügel fassen die Mulde, hinter der Klasse steht die Mauer mit dem dunklen Tor, durch das man kommt.
// Alles ist gemalt (`bild`): letztes Abendlicht von oben, Schein vom Stein, Schein der Feuer.
import { Vector3 } from "three";
import { STOREYS } from "../aussicht-korridor/arenaPlan.ts";
import { mix, Painting, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, EXIT, MID, POSTS, RING_Z, smooth } from "./plan.ts";

const BLOCK = rgb(0x4a333b), SHADE = rgb(0x140d14), SKYLIT = rgb(0x74606f), EMBER = rgb(0xb0482a), FIRE = rgb(0xffa04e);
/** Woher der Schein des Steins kommt: vom Fuß des großen Risses */
const HEART = new Vector3(12, 5, -23);
type Frame = (u: number, v: number, w: number) => Vector3;
export type Quarry = { p: Painting; quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, out: Vector3, tone?: number): void };

export function quarry(): Quarry {
  const p = new Painting(), n = new Vector3(), u1 = new Vector3(), u2 = new Vector3(), way = new Vector3();
  const light = (q: V3, tone: number): Tone => {
    const at = new Vector3(...q), far = way.subVectors(HEART, at).length(), front = clamp(n.dot(way.normalize()) * 0.8 + 0.2);
    let c = mix(SHADE, BLOCK, 0.5 * tone);
    c = mix(c, SKYLIT, clamp(n.y * 0.6 + 0.12) * 0.75 * tone * smooth(-2, 12, at.y + 6));
    c = mix(c, EMBER, front * 0.62 * Math.exp(-far / 38));
    for (const { fire: [x, y, z] } of POSTS) { way.set(x, y + 1.3, z).sub(at); const d = way.length(); c = mix(c, FIRE, 0.62 * clamp(n.dot(way.normalize()) + 0.25) * Math.exp(-d / 2.4)); }
    return c;
  };
  return { p, quad(a, b, c, d, out, tone = 1) {
    n.crossVectors(u1.subVectors(b, a), u2.subVectors(c, a)); if (n.lengthSq() < 1e-9) n.crossVectors(u1.subVectors(c, a), u2.subVectors(d, a));
    const flip = n.dot(out) < 0; n.normalize(); if (flip) n.negate();
    const all = (flip ? [d, c, b, a] : [a, b, c, d]).map((v): V3 => [v.x, v.y, v.z]);
    p.poly(all, (q) => light(q, tone));
  } };
}
/** Quader im Rahmen, ohne Rückseite und Boden, senkrecht geteilt, damit das Licht verlaufen kann */
function slab(q: Quarry, f: Frame, [u0, u1]: readonly [number, number], [v0, v1]: readonly [number, number], [w0, w1]: readonly [number, number], tone = 1): void {
  const parts = Math.max(1, Math.ceil((v1 - v0) / 1.2)), side = f(1, 0, 0).sub(f(0, 0, 0)), out = f(0, 0, 1).sub(f(0, 0, 0)), up = new Vector3(0, 1, 0);
  for (let k = 0; k < parts; k++) {
    const a = v0 + ((v1 - v0) * k) / parts, b = v0 + ((v1 - v0) * (k + 1)) / parts;
    q.quad(f(u0, a, w1), f(u1, a, w1), f(u1, b, w1), f(u0, b, w1), out, tone);
    q.quad(f(u0, a, w0), f(u0, a, w1), f(u0, b, w1), f(u0, b, w0), side.clone().negate(), tone);
    q.quad(f(u1, a, w0), f(u1, a, w1), f(u1, b, w1), f(u1, b, w0), side, tone);
  }
  q.quad(f(u0, v1, w0), f(u1, v1, w0), f(u1, v1, w1), f(u0, v1, w1), up, tone);
}
type Bay = { half: number; spring: number; point: number; low: number; high: number; deep: number; side: number; top(u: number): number };
/** Mauerstück mit Bogen, Laibung und schwarzem Grund */
function bay(q: Quarry, f: Frame, b: Bay, tone: number): void {
  const out = f(0, 0, 1).sub(f(0, 0, 0)), side = f(1, 0, 0).sub(f(0, 0, 0)), rows = (from: number, to: number) => { const n = Math.max(1, Math.ceil((to - from) / 1.2)); return Array.from({ length: n }, (_, i) => [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n] as const); };
  const line = Array.from({ length: 13 }, (_, i) => { const t = Math.PI * (1 - i / 12), x = Math.cos(t); return [b.half * x, b.spring + b.half * (Math.sin(t) + (b.point - 1) * (1 - Math.abs(x)) * 1.15)] as const; });
  for (const [u0, u1] of [[-b.side, -b.half], [b.half, b.side]] as const) for (const [v0, v1] of rows(b.low, b.high)) { const [t0, t1] = [Math.min(v1, b.top(u0)), Math.min(v1, b.top(u1))]; if (t0 > v0 || t1 > v0) q.quad(f(u0, v0, 0), f(u1, v0, 0), f(u1, Math.max(v0, t1), 0), f(u0, Math.max(v0, t0), 0), out, tone); }
  for (const s of [-1, 1]) for (const [v0, v1] of rows(b.low, Math.min(b.spring, b.top(s * b.half)))) q.quad(f(s * b.half, v0, 0), f(s * b.half, v0, -b.deep), f(s * b.half, v1, -b.deep), f(s * b.half, v1, 0), side.clone().multiplyScalar(-s), tone * 0.9);
  for (let i = 1; i < line.length; i++) {
    const [[u0, v0], [u1, v1]] = [line[i - 1], line[i]], [t0, t1] = [Math.max(v0, b.top(u0)), Math.max(v1, b.top(u1))];
    if (b.top(u0) < v0 || b.top(u1) < v1) continue;
    q.quad(f(u0, v0, 0), f(u1, v1, 0), f(u1, t1, 0), f(u0, t0, 0), out, tone);
    q.quad(f(u0, v0, 0), f(u1, v1, 0), f(u1, v1, -b.deep), f(u0, v0, -b.deep), new Vector3(0, -1, 0), tone * 0.7);
  }
  const crown = Math.min(b.top(-b.half), b.top(b.half), b.spring + b.half * b.point);
  q.p.poly([f(-b.half, b.low, -b.deep), f(b.half, b.low, -b.deep), f(b.half, crown, -b.deep), f(-b.half, crown, -b.deep)].map((v): V3 => [v.x, v.y, v.z]), [10, 6, 10]);
}
const SIDE = 3.1;
/** Ein Flügel vom Rand der Brüstung bis fast an den Stein. `up`: so viele Geschosse stehen je Joch noch */
function wing(kit: Kit, q: Quarry, s: -1 | 1, up: readonly number[]): void {
  const roll = kit.rng(`fluegel-${s}`), from = new Vector3(MID + s * 9.3, 0, -1.6), to = new Vector3(MID + s * 15.8, 0, -25), along = to.clone().sub(from).normalize(), inward = new Vector3(-s * -along.z, 0, -s * along.x).multiplyScalar(-1);
  if (inward.x * -s < 0) inward.negate();
  up.forEach((stand, i) => {
    const mid = from.clone().addScaledVector(along, SIDE + i * 2 * SIDE), f: Frame = (u, v, w) => mid.clone().addScaledVector(along, u).addScaledVector(inward, w).setY(v);
    STOREYS.forEach((st, k) => {
      const left = clamp(stand - k), tall = st.high - st.low, tone = 0.85 + 0.35 * roll(), rag = [roll(), roll(), roll(), roll()], whole = left > 0.97, after = clamp((up[i + 1] ?? 0) - k), before = clamp((up[i - 1] ?? stand) - k);
      if (left < 0.05) return;
      const top = (u: number) => (whole ? st.high : st.low + clamp((before + (after - before) * ((u / SIDE + 1) / 2)) * 0.5 * tall + left * 0.5 * tall - 1.7 * rag[clamp(Math.floor((u / SIDE + 1) * 2), 0, 3)], 0.3, tall));
      bay(q, f, { ...st, half: 2.15, spring: st.low + (st.spring - st.low) * 0.95, side: SIDE + 0.02, top }, tone);
      if (whole) slab(q, f, [-SIDE, SIDE], [st.high - 0.5, st.high + 0.35], [-0.5, 0.55], 1.25 * tone);
      if (!whole && left > 0.3) for (let r = 0; r < 3; r++) { const u = (roll() - 0.5) * 4, size = 0.5 + 0.7 * roll(); slab(q, f, [u, u + size], [-3 + 0.2 * r, -2.4 + size * 0.6], [1.5 + 2 * roll(), 3 + 2 * roll()], 0.8); }
    });
    const stands = Math.min(stand, up[i + 1] ?? 0.4), n = Math.min(2, Math.floor(stands)), h = STOREYS[n].low + (STOREYS[n].high - STOREYS[n].low) * clamp(stands - n);
    slab(q, (u, v, w) => f(u + SIDE, v, w), [-0.6, 0.6], [-4, h], [-0.3, 1.1], 1.05);
    slab(q, f, [-SIDE, SIDE], [-4.5, 0.04], [-0.5, 1.5], 0.9);
  });
}
/** Mauer im Rücken der Klasse, leicht gewölbt, in der Mitte das Tor */
function back(kit: Kit, q: Quarry): void {
  const roll = kit.rng("ringmauer"), stand = [3, 2.45, 3, 2.7, 2, 2, 1.4, 2, 1.2];
  stand.forEach((up, i) => {
    const a = (i - 4) * 0.083, r = 78, f: Frame = (u, v, w) => new Vector3(MID - Math.sin(a) * (r + 0) - Math.cos(a) * u + Math.sin(a) * w, v, RING_Z + (Math.cos(a) - 1) * r - Math.sin(a) * u * -1 * -1 - Math.cos(a) * w);
    STOREYS.forEach((st, k) => {
      const left = clamp(up - k), tall = st.high - st.low, tone = 0.8 + 0.4 * roll(), rag = [roll(), roll(), roll(), roll()], gate = i === 4 && k === 0;
      if (left < 0.05) return;
      const top = (u: number) => (left > 0.97 ? st.high : st.low + clamp(left * tall - 2 * rag[clamp(Math.floor((u / 3.24 + 1) * 2), 0, 3)], 0.3, tall));
      bay(q, f, { ...st, half: gate ? 2.2 : 2.4, spring: gate ? 3.1 : st.spring, deep: gate ? 7 : 2.4, side: 3.26, top }, tone);
      if (left > 0.97) slab(q, f, [-3.24, 3.24], [st.high - 0.5, st.high + 0.35], [-0.5, 0.6], 1.25 * tone);
    });
    slab(q, (u, v, w) => f(u + 3.24, v, w), [-0.7, 0.7], [0, STOREYS[Math.min(2, Math.floor(up))].low + 5], [-0.3, 1.2], 1);
  });
}
/** Wache im Mantel mit Spieß, wie aus einem Block gehauen */
function guard(q: Quarry, [x, y, z]: V3, turn: number): void {
  const ring = [[0.36, 0], [0.33, 0.5], [0.27, 1.1], [0.29, 1.42], [0.12, 1.56], [0.15, 1.7], [0.13, 1.84], [0.02, 1.98]] as const, at = (r: number, h: number, a: number) => new Vector3(x + Math.cos(a) * r * 1.1, y + h, z + Math.sin(a) * r * 0.8);
  for (let k = 1; k < ring.length; k++) for (let i = 0; i < 14; i++) { const [a, b] = [i, i + 1].map((j) => (j / 14) * 2 * Math.PI), [[r0, h0], [r1, h1]] = [ring[k - 1], ring[k]], m = (a + b) / 2; q.quad(at(r0, h0, a), at(r0, h0, b), at(r1, h1, b), at(r1, h1, a), new Vector3(Math.cos(m), (r0 - r1) * 0.8, Math.sin(m)), 0.45); }
  const f: Frame = (u, v, w) => new Vector3(x + turn * 0.46 + u, y + v, z + 0.1 + w);
  slab(q, f, [-0.02, 0.02], [0, 2.5], [-0.02, 0.02], 0.5); slab(q, f, [-0.045, 0.045], [2.5, 2.86], [-0.012, 0.012], 1.3);
}

/** Alles Gemalte rund um den Platz: Flügel, Ringmauer, Wachen, Feuerschalen, Mulde und Abendhimmel */
export function ring(kit: Kit): Painting {
  const q = quarry(), roll = kit.rng("mulde");
  wing(kit, q, -1, [3, 3, 2.5, 2]); wing(kit, q, 1, [2.6, 2, 1.45, 0.8]);
  back(kit, q);
  const exit: Frame = (u, v, w) => new Vector3(EXIT.x + u, v, EXIT.z + w);
  bay(q, exit, { half: EXIT.half, spring: 1.9, point: 1.3, low: 0, high: EXIT.tall, deep: 2.6, side: EXIT.side, top: () => EXIT.tall }, 1);
  slab(q, exit, [-EXIT.side - 0.1, EXIT.side + 0.1], [EXIT.tall, EXIT.tall + 0.4], [-0.6, 0.2], 1.2);
  slab(q, exit, [EXIT.side, EXIT.side + 0.02], [0, EXIT.tall], [-2.6, 0], 0.9);
  POSTS.forEach(({ fire: [x, y, z], guard: g }) => {
    guard(q, g, g[0] < x ? -1 : 1);
    const at = (r: number, h: number, a: number) => new Vector3(x + Math.cos(a) * r, y + h, z + Math.sin(a) * r), profile = [[0.3, 0], [0.16, 0.2], [0.13, 0.72], [0.42, 0.95], [0.48, 1.08]] as const;
    for (let k = 1; k < profile.length; k++) for (let i = 0; i < 12; i++) { const [a, b] = [i, i + 1].map((j) => (j / 12) * 2 * Math.PI), m = (a + b) / 2, [[r0, h0], [r1, h1]] = [profile[k - 1], profile[k]]; q.quad(at(r0, h0, a), at(r0, h0, b), at(r1, h1, b), at(r1, h1, a), new Vector3(Math.cos(m), (r0 - r1) * 0.7, Math.sin(m)), 0.7); }
  });
  // Mulde: fällt hinter der Brüstung ab, Schollen liegen darin, zum Stein hin glimmt der Boden.
  const low = (x: number, z: number) => -4.2 * smooth(-0.2, -8, z) + (kit.noise(x * 0.5, z * 0.5, 4) - 0.5) * 1.1 * smooth(-0.6, -4, z), floor = (x: number, z: number) => new Vector3(x, low(x, z), z);
  for (let z = 0.3; z > -27; z -= 0.75) for (let x = 0; x < 40; x += 0.9) q.quad(floor(x, z), floor(x + 0.9, z), floor(x + 0.9, z - 0.75), floor(x, z - 0.75), new Vector3(0, 1, 0.1), 0.55 + 0.4 * roll());
  for (let i = 0; i < 90; i++) {
    const x = 6 + 28 * roll(), z = -4 - 19 * roll(), size = 0.35 + 1.5 * roll() ** 2, turn = roll() * 3, lean = (roll() - 0.5) * 0.5, y = low(x, z) - 0.3;
    slab(q, (u, v, w) => new Vector3(x + Math.cos(turn) * u + Math.sin(turn) * w + lean * v, y + v + lean * u * 0.6, z - Math.sin(turn) * u + Math.cos(turn) * w), [-size, size], [0, size * (0.5 + 0.9 * roll())], [-size * 0.6, size * 0.6], 0.8);
  }
  // Himmel über der Ringmauer, nur im Rücken der Klasse. Vor ihr steht der Stein.
  const stops: readonly (readonly [number, Tone])[] = [[-4, rgb(0x6a3a48)], [9, rgb(0x5c3450)], [20, rgb(0x3a2850)], [44, rgb(0x191934)]];
  const sky = (v: V3): Tone => { const k = Math.max(1, stops.findIndex(([h]) => h > v[1])), [a, from] = stops[k - 1], [b, to] = stops[k]; return mix(mix(from, to, (v[1] - a) / (b - a)), rgb(0x8a5060), 0.55 * clamp((kit.noise(v[0] * 0.05, v[1] * 0.22, 3) - 0.5) * 3)); };
  const dome = (a: number, y: number): V3 => [MID + Math.sin(a) * 40, y, 4 + Math.cos(a) * 40];
  for (let i = -14; i < 14; i++) for (let y = -4; y < 43; y += 1.6) q.p.poly([dome((i + 1) * 0.12, y), dome(i * 0.12, y), dome(i * 0.12, y + 1.6), dome((i + 1) * 0.12, y + 1.6)], sky);
  return q.p;
}
