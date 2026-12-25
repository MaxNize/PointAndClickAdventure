// Welche Bahnen und Strähnen Reginas Haar hat. Drei Größen: breite Bahnen geben Fluss und Fläche, Strähnen gliedern sie,
// einzelne Haare stehen nur am Rand für das Gegenlicht. Wie eine Bahn fällt, steht in hair.ts.
import { type Lock } from "./hair.ts";
import { rng } from "../kit/figur/random.ts";
import { mix, smooth, wrap } from "../kit/figur/shape.ts";

/** Bis zu diesem Winkel hängt der Pony, bis zum zweiten fällt das Haar vor die Schulter */
const FACE = 0.86, FRONT = 1.22;
/** Vor den Augen (Winkel) endet der Pony über ihnen, sonst schnitten seine Spitzen Kerben in ihr Licht */
const EYE_FROM = 0.26, EYE_TO = 0.72, EYE_TOP = 1.44;
type Tuft = { /** Winkel am Ansatz */ at: number; fall: number; to: number; out: number; curl: number };
type Part = Omit<Lock, "id" | "lift" | "curl" | "layer"> & Partial<Lock>;
type Hand = { add(l: Part): void; between(a: number, b: number): number };

/** Geschlossene Lage darunter: füllt jede Lücke zwischen Gesicht und Nacken und geht hinter die Schulter */
function underlay({ add }: Hand): void {
  const COUNT = 40;
  for (let i = 0; i < COUNT; i++) {
    const root = wrap(FACE - 0.05 + ((i + 0.5) / COUNT) * (2 * Math.PI - 2 * FACE + 0.1)), x = Math.abs(root), front = x < 1.02;
    add({ root, fall: front ? root : Math.sign(root) * Math.max(x, 1.86), to: (front ? 1.25 : mix(1.2, 1.13, smooth(1.9, 2.5, x))) + (i % 3) * 0.014, width: 0.046, thick: 0.004, layer: -0.007, wave: 0.6, steps: 13, size: "under", start: 0 });
  }
}

/** Büschel: vorn je Seite zwei, die vor der Schulter spitz zusammenlaufen, der Rest fällt hinter die Schulter, zur Mitte länger */
function tufts({ between }: Hand): Tuft[] {
  const BACK = 15, front = [-1, 1].flatMap((s) => [{ at: s * 0.97, fall: s * 0.74, to: 1.178, out: 0.004, curl: 0.004 }, { at: s * 1.13, fall: s * 0.98, to: 1.2 + 0.012 * s, out: 0.001, curl: 0.006 }]);
  const back = Array.from({ length: BACK }, (_, i) => { const x = (i + 0.5) / BACK, a = FRONT + x * 2 * (Math.PI - FRONT), mid = 1 - Math.abs(x - 0.5) * 2; return { at: wrap(a), fall: wrap(mix(1.78, 2 * Math.PI - 1.78, x)), to: mix(1.176, 1.062, smooth(0.36, 0.86, mid)) + between(-0.01, 0.014), out: (i % 2 ? 0.0035 : -0.001) + between(-0.001, 0.001), curl: between(0, 0.009) }; });
  return [...front, ...back];
}

type Fibre = Pick<Lock, "width" | "thick" | "steps" | "size" | "start"> & { up: number; more: number; wave?: number };
/** Ein Büschel: zwei breite Bahnen, eine dritte darauf, drei bis vier Strähnen, wenige einzelne Haare */
function fill(t: Tuft, { add, between }: Hand): void {
  const front = Math.abs(t.at) < FRONT, reach = front ? 0.085 : 0.12, spread = front ? 0.7 : 0.95, [broad, top, many, loose] = front ? [0.031, 0.034, 3, 1] : [0.046, 0.048, 4, 3];
  const strand = (k: number, share: number, { up, more, ...rest }: Fibre) => add({ wave: 1, ...rest, root: t.at + k * reach, fall: t.fall + k * reach * (1 - share) * spread, to: t.to + more, layer: t.out + up, curl: t.curl });
  for (const k of [-0.62, 0.62]) strand(k, 0.3, { width: broad, thick: 0.0055, steps: 24, size: "wide", up: -0.002, more: between(0.012, 0.022), start: 0 });
  strand(between(-0.15, 0.15), 0.6, { width: top, thick: 0.0075, steps: 26, size: "wide", up: 0.001, more: 0, start: 0.02 });
  for (let i = 0; i < many; i++) strand(between(-1, 1), 0.72, { width: between(0.008, 0.015), thick: between(0.004, 0.0058), steps: 22, size: "mid", up: between(0.0015, 0.0045), more: between(-0.012, 0.05), start: between(0, 0.3) });
  for (let i = 0; i < loose; i++) strand(between(-1.1, 1.1), 0.5, { width: between(0.001, 0.0022), thick: 0.0009, steps: 16, size: "fine", up: between(0.004, 0.009), more: between(0.004, 0.09), start: between(0.1, 0.6), wave: between(0.8, 2.4) });
}

/** Pony: elf Büschel, jedes eine Bahn mit zwei Strähnen, die Spitzen fallen leicht zur Seite */
function fringe({ add, between }: Hand): void {
  const COUNT = 11, clear = (fall: number, to: number) => (Math.abs(fall) > EYE_FROM && Math.abs(fall) < EYE_TO ? Math.max(to, EYE_TOP + between(0, 0.005)) : to);
  for (let i = 0; i < COUNT; i++) {
    const at = -FACE + ((i + between(0.4, 0.6)) / COUNT) * 2 * FACE, fall = at * 1.02 + 0.04 * (1 - Math.abs(at) / FACE), to = 1.433 - 0.07 * (Math.abs(at) / FACE) ** 4 + between(-0.008, 0.006);
    add({ root: at, fall: at, to: clear(at, to + 0.012), width: 0.034, thick: 0.004, layer: -0.006, wave: 0, steps: 14, size: "under", start: 0 });
    add({ root: at, fall, to: clear(fall, to), width: between(0.023, 0.029), thick: 0.0062, layer: i % 2 ? 0.001 : -0.0015, curl: between(0, 0.006), wave: 0.2, steps: 16, size: "wide", start: 0 });
    for (let k = 0; k < 2; k++) { const o = between(-0.07, 0.07), side = fall + o * 0.45; add({ root: at + o, fall: side, to: clear(side, to + between(-0.007, 0.012)), width: between(0.006, 0.011), thick: 0.004, layer: between(0.001, 0.003), curl: between(0, 0.005), wave: 0.2, steps: 12, size: "mid", start: between(0, 0.3) }); }
    if (i % 2) { const side = fall + between(-0.05, 0.1); add({ root: at + 0.06, fall: side, to: clear(side, to + between(-0.01, 0.01)), width: 0.0016, thick: 0.0009, layer: 0.003, lift: 0.004, wave: 0.6, steps: 10, size: "fine", start: 0.4 }); }
  }
}

export function locks(): Lock[] {
  const next = rng(23), out: Lock[] = [], hand: Hand = { add: (l) => { out.push({ lift: 0, curl: 0, layer: 0, ...l, id: next() }); }, between: (a, b) => a + (b - a) * next() };
  const all = tufts(hand);
  underlay(hand);
  for (const t of all) fill(t, hand);
  fringe(hand);
  return out;
}
