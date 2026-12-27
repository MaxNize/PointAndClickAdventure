// Was im Magazin auf den Regalen liegt: Bücherhaufen, Kisten, Töpfe und Bündel aus Rollen. Von vorn ist es Gerümpel, verrutscht, verdreht
// und jedes Stück anders. Den Schatten werfen glatte Körper, die darin stecken, erst an der Wand sind es Häuser. `thing` sagt, was ein
// Körper ist (things.ts), `only`, ob man ihn nur sieht oder ob er nur Schatten wirft. Maße in Metern, im Raum gemessen.
import { RACK, SHELVES, type Shelf } from "../magazin-huelle/measures.ts";

export { SHELVES };
export const TOP = RACK.top;
type At = readonly [number, number, number];
export type Piece = { thing: "book" | "cover" | "slat" | "pot" | "scroll" | "core"; at: At; only?: "seen" | "shadow"; /** Drehung um die Hochachse, in Grad */ turn?: number } & (
  | { kind: "box"; size: At; roll?: number }
  | { kind: "cone" | "tube"; r: number; h: number }
  | { kind: "ball"; r: number });

/** Ein Haufen um x = 0, unten bei 0: Breite und Höhe */
type Heap = (w: number, h: number, n: number) => Piece[];
const DEEP = 0.16, rad = (deg: number): number => (deg * Math.PI) / 180;
/** Ungleichmäßig, aber immer gleich: −1 bis 1 */
const odd = (n: number): number => Math.sin(n * 12.9898 + 4.1) * Math.cos(n * 4.37);
const body = (thing: Piece["thing"], x: number, y: number, w: number, h: number, d = DEEP, z = 0): Piece => ({ kind: "box", thing, size: [w, h, d], at: [x, y + h / 2, z] });
/** Liegende Bände übereinander, verrutscht und verdreht. Der Rand franst um rund einen Zentimeter aus, im weichen Schatten wird daraus eine Mauer. */
function pile(x: number, w: number, y: number, h: number, seed: number): Piece[] {
  const n = Math.max(1, Math.round(h / 0.042)), cuts = Array.from({ length: n + 1 }, (_, i) => (i === 0 || i === n ? i / n : (i + 0.3 * odd(seed + i * 3)) / n));
  return Array.from({ length: n }, (_, i) => ({ ...body("book", x + odd(seed + i * 5) * 0.012, y + cuts[i]! * h, w * (0.95 + 0.07 * odd(seed + i * 7)), (cuts[i + 1]! - cuts[i]!) * h, DEEP - 0.02 * (i % 2), 0.02 * odd(seed + i)), turn: odd(seed + i * 11) * 11 }));
}
const REACH = 0.014;
/** Haufen, der nach oben schmaler wird. Darin steckt ein glattes Dach, jedes Buch reicht ein Stück darüber hinaus und verdeckt es. */
function heaped(w: number, y: number, deg: number, seed: number): Piece[] {
  const half = w / 2 + REACH, high = half * Math.tan(rad(deg)), long = half / Math.cos(rad(deg)), n = Math.max(3, Math.round(high / 0.034)), step = high / n;
  const books = Array.from({ length: n }, (_, i): Piece => ({ ...body("book", odd(seed + i) * 0.006, y + i * step, 2 * half * (1 - i / n) + 0.016 + 0.01 * odd(seed + i * 3), step, DEEP + 0.02 - 0.012 * i), only: "seen", turn: odd(seed + i * 7) * (9 + i * 5) }));
  const roof = [-1, 1].map((s): Piece => ({ kind: "box", thing: "core", only: "shadow", size: [long, 0.02, 0.08], at: [(s * half) / 2, y + high / 2 - 0.01, 0], roll: -s * deg }));
  return [...books, ...roof, ...[0, 0.33, 0.62].map((t): Piece => ({ ...body("core", 0, y + t * high, 2 * half * (1 - t - 0.33), 0.33 * high, 0.08), only: "shadow" }))];
}
const rise = (w: number, deg: number): number => (w / 2 + REACH) * Math.tan(rad(deg));
/** Lattenkiste: Durch die Lücken fällt Licht. Höhe `CRATE`, vorn und hinten offen */
const CRATE = 0.075;
function crate(w: number, y: number, seed: number): Piece[] {
  const n = Math.max(2, Math.round(w / 0.075)), post = 0.026, thick = 0.014, slat = (x: number, at: number, wide: number, h: number, z: number): Piece => body("slat", x, at, wide, h, 0.012, z);
  const posts = Array.from({ length: n + 1 }, (_, i) => slat(-w / 2 + post / 2 + ((w - post) * i) / n + (i % n ? 0.004 * odd(seed + i) : 0), y, post, CRATE, (i % 2 ? 1 : -1) * 0.05));
  return [...posts, body("slat", 0, y, w, thick, 0.13), body("slat", 0, y + CRATE - thick, w, thick, 0.13)];
}
const mound: Heap = (w, h, n) => { const at = h - rise(w, 50); return [...pile(0, w, 0, at, n), ...heaped(w, at, 50, n)]; };
/** Bücher in der Kiste. Man sieht sie nur: Von vorn ist die Kiste voll, im Schatten fällt Licht durch die Latten. */
const inside = (w: number, y: number, seed: number): Piece[] => [0, 1].map((i): Piece => ({ ...body("book", odd(seed + i) * 0.01, y + 0.015 + i * 0.023, w + 0.03, 0.022, 0.07), only: "seen", turn: odd(seed + i * 5) * 4 }));
/** Dasselbe auf einer Lattenkiste */
const boxed: Heap = (w, h, n) => { const at = h - rise(w, 38); return [...pile(0, w, 0, at - CRATE, n), ...crate(w, at - CRATE, n), ...inside(w, at - CRATE, n), ...heaped(w, at, 38, n)]; };
/** Rollen, zu einem Bündel gestellt, die längste in der Mitte. Darin steckt ein Kegel. */
const bundle: Heap = (w, h, n) => {
  const tip = Math.min(h * 0.45, w * 1.35), y = h - tip, r = w * 0.6;
  const rolls = Array.from({ length: 11 }, (_, i): Piece => { const far = i ? (i < 5 ? 0.36 : 0.8) : 0, a = i * 1.7 + n; return { kind: "tube", thing: "scroll", only: "seen", r: 0.017 + 0.003 * odd(n + i), h: tip * (1.02 - far * 0.72 + 0.09 * odd(n + i * 3)), at: [Math.cos(a) * r * far, y, Math.sin(a) * r * far * 0.9] }; });
  return [...pile(0, w, 0, y, n), ...rolls, { kind: "cone", thing: "core", only: "shadow", r, h: tip, at: [0, y, 0] }];
};
/** Bauchiger Topf, umgedreht in einem Kranz aus Büchern, der Fuß zeigt nach oben */
const pot: Heap = (w, h, n) => { const r = w * 0.46, at = h - r - 0.045; return [...pile(0, w * 1.06, 0, at, n), { kind: "ball", thing: "pot", r, at: [0, at, 0] }, { kind: "tube", thing: "pot", r: r * 0.24, h: 0.05, at: [0, at + r - 0.005, 0] }]; };
/** Zwei ungleiche Stapel, darüber lehnt ein Band, dahinter steckt eine Rolle */
const askew: Heap = (w, h, n) => {
  const deg = 21, low = h * 0.62, high = low + w * 0.5 * Math.tan(rad(deg));
  return [...pile(-w / 4, w / 2, 0, low, n), ...pile(w / 4, w / 2, 0, high, n + 1), { kind: "box", thing: "cover", size: [w / Math.cos(rad(deg)) + 0.03, 0.036, DEEP], at: [0, low + (w / 4) * Math.tan(rad(deg)) + 0.014, 0], roll: deg }, { kind: "tube", thing: "scroll", r: 0.016, h: h * 0.52, at: [-w * 0.24, h * 0.48, -0.06] }];
};

/** Je Regal: Haufen, Mitte und Breite (Anteile der Regalbreite), Höhe (Anteil der erlaubten Höhe). Der höchste ist überall gleich hoch. */
type Plan = readonly (readonly [Heap, number, number, number])[];
/** Vorn stehen vier Haufen mit Abstand: Zwischen ihren großen Schatten sieht man die kleinen der hinteren Reihe. */
const NEAR: readonly Plan[] = [
  [[mound, 0.11, 0.2, 0.68], [bundle, 0.31, 0.13, 1], [boxed, 0.64, 0.27, 0.86], [askew, 0.9, 0.18, 0.6]],
  [[boxed, 0.14, 0.27, 0.84], [askew, 0.37, 0.17, 0.58], [bundle, 0.66, 0.13, 1], [mound, 0.88, 0.22, 0.7]],
  [[askew, 0.1, 0.19, 0.6], [mound, 0.32, 0.19, 0.78], [pot, 0.61, 0.21, 1], [boxed, 0.88, 0.22, 0.78]],
];
const FAR: readonly Plan[] = [
  [[mound, 0.08, 0.15, 0.62], [pot, 0.27, 0.17, 1], [boxed, 0.51, 0.24, 0.7], [mound, 0.73, 0.15, 0.86], [askew, 0.91, 0.17, 0.56]],
  [[askew, 0.09, 0.17, 0.58], [mound, 0.27, 0.15, 0.84], [boxed, 0.5, 0.24, 0.68], [bundle, 0.72, 0.13, 1], [mound, 0.91, 0.17, 0.66]],
  [[boxed, 0.12, 0.23, 0.7], [bundle, 0.33, 0.13, 1], [mound, 0.52, 0.17, 0.72], [askew, 0.71, 0.17, 0.54], [mound, 0.91, 0.16, 0.82]],
];
/** Alles, was auf diesem Regal liegt. Jeder Haufen liegt parallel zur Rückwand, dann ist sein Umriss dort am klarsten */
export function cityOf(shelf: Shelf): Piece[] {
  const i = SHELVES.indexOf(shelf), plans = i < 6 ? NEAR : FAR, plan = plans[i % plans.length]!, flip = i % 4 > 1, a = rad(shelf.turn), long = shelf.wide * 0.94, across = Math.cos(a) * shelf.wide * 1.02;
  return plan.flatMap(([heap, x, wide, high], k) => {
    const along = (flip ? 0.5 - x : x - 0.5) * long, [ox, oz] = [shelf.at[0] + along * Math.cos(a), shelf.at[1] - along * Math.sin(a)];
    return heap(wide * across, high * shelf.high, i * 7 + k).map((p) => ({ ...p, at: [ox + p.at[0], TOP + p.at[1], oz + p.at[2]] }) as Piece);
  });
}
