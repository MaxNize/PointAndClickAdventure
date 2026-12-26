// Der Ring aus der Nähe: zwei gebrochene Flügel fassen die Mulde, hinter der Klasse steht die Mauer mit dem dunklen Tor, durch das man kommt.
// Alles ist gemalt (`bild`): letztes Abendlicht von oben, Schein vom Stein, Schein der Feuer.
import { Vector3 } from "three";
import { STOREYS } from "../aussicht-korridor/arenaPlan.ts";
import { mix, Painting, rgb, type Tone } from "../aussicht-korridor/brush.ts";
import type { V3 } from "../kit/solid.ts";
import type { Kit } from "../kit/types.ts";
import { clamp, EXIT, GATEKEEPER, HEARTHS, MID, POSTS, RING_Z, smooth, TORCH } from "./plan.ts";

const BLOCK = rgb(0x4a333b), SHADE = rgb(0x140d14), SKYLIT = rgb(0x74606f), EMBER = rgb(0xb0482a), FIRE = rgb(0xffa04e);
/** Woher der Schein des Steins kommt: vom Fuß des großen Risses */
const HEART = new Vector3(12, 5, -23);
const FLAMES: readonly V3[] = [...POSTS.map(({ fire: [x, y, z] }): V3 => [x, y + 1.3, z]), ...HEARTHS.map(([x, y, z]): V3 => [x, y + 1.3, z]), TORCH];
/** Abendhimmel, unten noch warm vom letzten Licht, mit langen Wolkenbänken */
const STOPS: readonly (readonly [number, Tone])[] = [[-4, rgb(0x66343e)], [5, rgb(0x583248)], [13, rgb(0x4a2f55)], [24, rgb(0x2c2347)], [46, rgb(0x171832)]];
const skyOf = (kit: Kit) => (v: V3): Tone => { const k = Math.max(1, STOPS.findIndex(([h]) => h > v[1])), [a, from] = STOPS[k - 1], [b, to] = STOPS[k]; return mix(mix(from, to, (v[1] - a) / (b - a)), rgb(0x9a5a62), 0.5 * clamp((kit.noise((v[0] + v[2]) * 0.05, v[1] * 0.22, 3) - 0.5) * 3)); };
type Frame = (u: number, v: number, w: number) => Vector3;
export type Quarry = { p: Painting; sky(v: V3): Tone; quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3, out: Vector3, tone?: number): void };

export function quarry(kit: Kit): Quarry {
  const p = new Painting(), n = new Vector3(), u1 = new Vector3(), u2 = new Vector3(), way = new Vector3();
  const light = (q: V3, tone: number): Tone => {
    const at = new Vector3(...q), far = way.subVectors(HEART, at).length(), front = clamp(n.dot(way.normalize()) * 0.8 + 0.2);
    let c = mix(SHADE, BLOCK, 0.5 * tone);
    c = mix(c, SKYLIT, clamp(n.y * 0.6 + 0.12) * 0.75 * tone * smooth(-2, 12, at.y + 6));
    c = mix(c, EMBER, front * 0.62 * Math.exp(-far / 38));
    for (const [x, y, z] of FLAMES) { way.set(x, y, z).sub(at); const d = way.length(); c = mix(c, FIRE, 0.62 * Math.min(1, 0.25 + 0.85 * tone) * clamp(n.dot(way.normalize()) + 0.25) * Math.exp(-d / 2.4)); }
    return c;
  };
  return { p, sky: skyOf(kit), quad(a, b, c, d, out, tone = 1) {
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
/** Was hinter dem Bogen steht: der Umgang mit einem kleineren Fenster zum Abendhimmel, der Gang im Tor oder nichts */
type Behind = "umgang" | "gang" | "frei";
/** Höhenstreifen von höchstens 1,2 m, damit das Licht verlaufen kann */
const rows = (from: number, to: number) => { const n = Math.max(1, Math.ceil((to - from) / 1.2)); return Array.from({ length: n }, (_, i) => [from + ((to - from) * i) / n, from + ((to - from) * (i + 1)) / n] as const); };
/** Der Umgang hinter einem Bogen: zwei Meter tief, in seiner Außenwand ein schmales Fenster zum Himmel */
function gallery(q: Quarry, f: Frame, b: Bay, crown: number, tone: number): void {
  const out = f(0, 0, 1).sub(f(0, 0, 0)), wide = b.half + 1.05, inner = b.half * 0.5, sill = b.low + (b.spring - b.low) * 0.28, back = b.deep + 1.6, wall: Frame = (u, v, w) => f(u, v, w - back), s = -0.68, top = b.spring - 0.2 + inner * (b.point + 0.15);
  q.quad(f(-wide, b.low, -b.deep), f(wide, b.low, -b.deep), f(wide, b.low, -back), f(-wide, b.low, -back), new Vector3(0, 1, 0), tone * 0.7);
  for (const [v0, v1] of rows(b.low, sill)) q.quad(wall(-inner, v0, 0), wall(inner, v0, 0), wall(inner, v1, 0), wall(-inner, v1, 0), out, tone * 0.62);
  bay(q, wall, { half: inner, spring: b.spring - 0.2, point: b.point, low: b.low, high: crown + 0.6, deep: 0.7, side: b.half + 1.2, top: () => crown + 0.6 }, tone * 0.62, "frei");
  for (const [v0, v1] of rows(sill, top)) q.p.poly([wall(-inner, v0, s), wall(inner, v0, s), wall(inner, v1, s), wall(-inner, v1, s)].map((v): V3 => [v.x, v.y, v.z]), q.sky);
  q.quad(wall(-inner, sill, 0), wall(inner, sill, 0), wall(inner, sill, s), wall(-inner, sill, s), new Vector3(0, 1, 0), tone);
}
/** Der Gang im Tor: Er endet an einer Wand im Schein der Fackel. */
function passage(q: Quarry, f: Frame, b: Bay, crown: number): void {
  const out = f(0, 0, 1).sub(f(0, 0, 0)), wide = b.half + 0.05;
  for (const [v0, v1] of rows(b.low, crown)) for (let i = 0; i < 6; i++) { const [u0, u1] = [i, i + 1].map((k) => (k / 3 - 1) * wide); q.quad(f(u0, v0, -b.deep), f(u1, v0, -b.deep), f(u1, v1, -b.deep), f(u0, v1, -b.deep), out, 0.6); }
}
function backdrop(q: Quarry, f: Frame, b: Bay, tone: number, behind: Behind): void {
  const crown = Math.min(b.top(-b.half), b.top(b.half), b.spring + b.half * (b.point + 0.12));
  if (behind === "umgang") gallery(q, f, b, crown, tone);
  if (behind === "gang") passage(q, f, b, crown);
}
/** Linker und rechter Pfeiler neben dem Bogen, oben so abgebrochen wie die Mauer */
function jambs(q: Quarry, f: Frame, b: Bay, tone: number): void {
  const out = f(0, 0, 1).sub(f(0, 0, 0));
  for (const [u0, u1] of [[-b.side, -b.half], [b.half, b.side]] as const) for (const [v0, v1] of rows(b.low, b.high)) { const [t0, t1] = [Math.min(v1, b.top(u0)), Math.min(v1, b.top(u1))]; if (t0 > v0 || t1 > v0) q.quad(f(u0, v0, 0), f(u1, v0, 0), f(u1, Math.max(v0, t1), 0), f(u0, Math.max(v0, t0), 0), out, tone); }
}
/** Mauerstück mit Bogen und Laibung. Dahinter liegt immer etwas, nie Schwarz. */
function bay(q: Quarry, f: Frame, b: Bay, tone: number, behind: Behind = "umgang"): void {
  const out = f(0, 0, 1).sub(f(0, 0, 0)), side = f(1, 0, 0).sub(f(0, 0, 0));
  const line = Array.from({ length: 13 }, (_, i) => { const t = Math.PI * (1 - i / 12), x = Math.cos(t); return [b.half * x, b.spring + b.half * (Math.sin(t) + (b.point - 1) * (1 - Math.abs(x)) * 1.15)] as const; });
  jambs(q, f, b, tone);
  for (const s of [-1, 1]) for (const [v0, v1] of rows(b.low, Math.min(b.spring, b.top(s * b.half)))) q.quad(f(s * b.half, v0, 0), f(s * b.half, v0, -b.deep), f(s * b.half, v1, -b.deep), f(s * b.half, v1, 0), side.clone().multiplyScalar(-s), tone * 0.9);
  for (let i = 1; i < line.length; i++) {
    const [[u0, v0], [u1, v1]] = [line[i - 1], line[i]], [t0, t1] = [Math.max(v0, b.top(u0)), Math.max(v1, b.top(u1))];
    if (b.top(u0) < v0 || b.top(u1) < v1) continue;
    q.quad(f(u0, v0, 0), f(u1, v1, 0), f(u1, t1, 0), f(u0, t0, 0), out, tone);
    q.quad(f(u0, v0, 0), f(u1, v1, 0), f(u1, v1, -b.deep), f(u0, v0, -b.deep), new Vector3(0, -1, 0), tone * 0.7);
  }
  backdrop(q, f, b, tone, behind);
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
    // Das freie Ende des Flügels ist zu, sonst sähe man von der Seite zwischen die Mauern.
    if (!i) slab(q, f, [-SIDE - 0.5, -SIDE], [-4, STOREYS[Math.min(2, Math.ceil(stand) - 1)].high], [-4.6, 0.3], 0.95);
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
      bay(q, f, { ...st, half: gate ? 2.2 : 2.4, spring: gate ? 3.1 : st.spring, deep: gate ? 7 : 2.4, side: 3.26, top }, tone, gate ? "gang" : "umgang");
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
  const q = quarry(kit), roll = kit.rng("mulde");
  wing(kit, q, -1, [3, 3, 2.5, 2]); wing(kit, q, 1, [2.6, 2, 1.45, 0.8]);
  back(kit, q);
  const exit: Frame = (u, v, w) => new Vector3(EXIT.x + u, v, EXIT.z + w);
  bay(q, exit, { half: EXIT.half, spring: 1.9, point: 1.3, low: 0, high: EXIT.tall, deep: 2.6, side: EXIT.side, top: () => EXIT.tall }, 1, "gang");
  slab(q, exit, [-EXIT.side - 0.1, EXIT.side + 0.1], [EXIT.tall, EXIT.tall + 0.4], [-0.6, 0.2], 1.2);
  slab(q, exit, [EXIT.side, EXIT.side + 0.02], [0, EXIT.tall], [-2.6, 0], 0.9);
  POSTS.forEach(({ fire: [x], guard: g }) => guard(q, g, g[0] < x ? -1 : 1));
  guard(q, GATEKEEPER, 1);
  slab(q, (u, v, w) => new Vector3(TORCH[0] + u, TORCH[1] - 0.12 + v, TORCH[2] + w), [-0.09, 0.5], [-0.3, 0], [-0.09, 0.09], 0.6);
  [...POSTS.map((p) => p.fire), ...HEARTHS].forEach(([x, y, z]) => {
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
  // Land außerhalb des Rings, nur aus den hohen Bögen zu sehen
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) for (let z = -36; z < 44; z += 8) { const [a, b] = [18.5 + i * 7, 25.5 + i * 7].map((x) => MID + s * x); q.quad(new Vector3(a, -1.4, z), new Vector3(b, -1.4, z), new Vector3(b, -1.4, z + 8), new Vector3(a, -1.4, z + 8), new Vector3(0, 1, 0), 0.3 + 0.12 * roll()); }
  // Himmel ringsum. Seitlich reicht er bis an den Stein, davor läge Schwarz: Die Kamera sieht 60 m weit.
  const rim: readonly (readonly [number, number])[] = [[-44, -36], [-42, -16], ...Array.from({ length: 21 }, (_, i) => { const a = -Math.PI / 2 + (i / 20) * Math.PI; return [Math.sin(a) * 40, 4 + Math.cos(a) * 40] as const; }), [42, -16], [44, -36]];
  for (let i = 1; i < rim.length; i++) { const [[x0, z0], [x1, z1]] = [rim[i - 1], rim[i]]; for (let y = -6; y < 45; y += 1.6) q.p.poly([[MID + x1, y, z1], [MID + x0, y, z0], [MID + x0, y + 1.6, z0], [MID + x1, y + 1.6, z1]], q.sky); }
  return q.p;
}
