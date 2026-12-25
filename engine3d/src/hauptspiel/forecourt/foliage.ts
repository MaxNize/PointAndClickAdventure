// Bäume und Büsche der Ferne, gezeichnet wie auf einem Abendbild: Stamm und Äste, daran Laubballen aus einzelnen Blättern. Zwischen den
// Ballen bleibt Luft, dort scheint der Himmel durch. Alle Blätter stehen zum Platz hin, denn nur von dort sieht man sie.
import { BufferAttribute, BufferGeometry, Color } from "three/webgpu";
import { clamp, smooth, type V3 } from "./plan.ts";
import { FOLIAGE, SHADED } from "./shapes.ts";

type Roll = () => number;
/** Hierhin zeigen alle Blätter: Mitte des Platzes */
const EYE: V3 = [-6, 2, 8];

/** Sammelt Dreiecke in einem wachsenden Feld. Je Blatt ein eigenes Netz anzulegen dauerte beim Laden zu lange. */
export function createInk() {
  let all = new Float32Array(11 * 3 * 4096), n = 0, kind = FOLIAGE;
  const shade = new Color(), corner = (p: V3, m: V3, tint: number, mist: number) => { all.set(p, n); all.set(m, n + 3); all[n + 6] = shade.r * tint; all[n + 7] = shade.g * tint; all[n + 8] = shade.b * tint; all[n + 9] = kind; all[n + 10] = mist; n += 11; };
  return {
    color(hex: string, dark = 1) { shade.set(hex).multiplyScalar(dark); },
    /** Wo ein Bau die Sonne verdeckt, scheint kein Licht durchs Laub. Dort streift es die Ballen von links. */
    shaded(on: boolean) { kind = on ? SHADED : FOLIAGE; },
    /** Dreieck mit eigener Richtung je Ecke. `mist`: Dunst je Ecke */
    tri(p: readonly [V3, V3, V3], m: readonly [V3, V3, V3], tint: number, mist: readonly [number, number, number]) {
      if (n + 33 > all.length) { const more = new Float32Array(all.length * 2); more.set(all); all = more; }
      for (let i = 0; i < 3; i++) corner(p[i]!, m[i]!, tint, mist[i]!);
    },
    done(): BufferGeometry {
      const count = n / 11, g = new BufferGeometry(), take = (from: number, size: number, wide = size) => { const out = new Float32Array(count * wide); for (let i = 0; i < count; i++) for (let k = 0; k < size; k++) out[i * wide + k] = all[i * 11 + from + k]!; return new BufferAttribute(out, wide); };
      g.setAttribute("position", take(0, 3)); g.setAttribute("normal", take(3, 3)); g.setAttribute("color", take(6, 3)); g.setAttribute("look", take(9, 2, 4));
      return g;
    },
  };
}
export type Ink = ReturnType<typeof createInk>;

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const anywhere = (roll: Roll): V3 => { const y = 2 * roll() - 1, a = 6.283 * roll(), r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; };

/** Wo der Baum steht und wie fein er gezeichnet wird. `leaf`: Kante eines Blattes (m), `mist`: Dunst, am Fuß dichter, `damp`: wie viel davon am Fuß dazukommt, `clear`: ab dieser Höhe frei davon (m) */
type Stand = { foot: number; leaf: number; mist: number; damp: number; clear: number };
export const DAMP = 0.42;
/** Am Boden steht Dunst, oben ist der Baum frei. */
const mistAt = ({ foot, mist, damp, clear }: Stand, y: number) => mist + damp * (1 - smooth(-0.3, clear, y - foot));

/** Ast als Band zum Platz hin, zu den Enden schmaler. Dünner als `leaf` / 4 wird er nie, sonst flimmert er. */
function limb(ink: Ink, stand: Stand, a: V3, b: V3, from: number, to: number): void {
  const toward = unit(less(EYE, a)), side = unit(cross(less(b, a), toward)), least = stand.leaf / 8, f = Math.max(from, least), t = Math.max(to, least), m: V3 = [toward[0] * 0.8, 0.2, toward[2] * 0.8];
  const [p, q, r, s] = [add(a, side, -f), add(a, side, f), add(b, side, t), add(b, side, -t)], low = mistAt(stand, a[1]), high = mistAt(stand, b[1]);
  ink.tri([p, q, r], [m, m, m], 0.8, [low, low, high]); ink.tri([p, r, s], [m, m, m], 0.8, [low, high, high]);
}
/** Laubballen: innen ein dunkler Kern, außen Blätter. `heart`: Mitte der ganzen Krone, `dense`: wie dicht, lichtes Laub hat einen kleineren Kern */
function puff(ink: Ink, roll: Roll, stand: Stand, at: V3, r: number, flat: number, dense: number, heart: V3): void {
  const { leaf } = stand, core = clamp(dense - 0.3, 0.36, 0.64), toward = unit(less(EYE, at)), right = unit(cross([0, 1, 0], toward)), rim = (a: number, k: number): V3 => [at[0] + right[0] * Math.cos(a) * k, at[1] + Math.sin(a) * k * flat, at[2] + right[2] * Math.cos(a) * k];
  for (let i = 0, turn = roll() * 6; i < 9; i++) {
    const [a, b] = [turn + (i * Math.PI) / 4.5, turn + ((i + 1) * Math.PI) / 4.5], [p, q] = [rim(a, r * (core + 0.1 * Math.sin(a * 3 + r))), rim(b, r * (core + 0.1 * Math.sin(b * 3 + r)))];
    ink.tri([at, p, q], [toward, unit(less(p, at)), unit(less(q, at))].map((m) => unit(add(m, toward, 1.4))) as unknown as [V3, V3, V3], 0.62, [mistAt(stand, at[1]), mistAt(stand, p[1]), mistAt(stand, q[1])]);
  }
  const many = Math.round(dense * 4.6 * (r / leaf) ** 2 * Math.min(1, flat));
  for (let i = 0; i < many; i++) {
    const out = anywhere(roll), far = r * (0.62 + 0.52 * roll() ** 1.6), p: V3 = [at[0] + out[0] * far, at[1] + out[1] * far * flat, at[2] + out[2] * far], size = leaf * (0.55 + 0.75 * roll()), a = roll() * 6.283;
    const spot = (turn: number, k: number): V3 => [p[0] + right[0] * Math.cos(turn) * k, p[1] + Math.sin(turn) * k, p[2] + right[2] * Math.cos(turn) * k], m = unit(add(add(out, unit(less(p, heart)), 0.7), [0, 1, 0], 0.15)), mist = mistAt(stand, p[1]);
    ink.tri([spot(a, size * 0.66), spot(a + 1.9 + 0.5 * roll(), size * 0.5), spot(a + 3.9 + 0.6 * roll(), size * 0.6)], [m, m, m], 0.84 + 0.32 * roll(), [mist, mist, mist]);
  }
}

type Kind = {
  color: string;
  /** Anteil des Stamms ohne Laub */ bare: number;
  /** Halbe Breite der Krone, Anteil der Höhe */ wide: number;
  puffs: number; /** Halbmesser eines Ballens, Anteil der Höhe */ size: number; /** Höhe zu Breite des Ballens */ flat: number; dense: number;
  /** Breite der Krone über ihre Höhe (0 unten, 1 oben) */ outline(k: number): number;
};
const round = (low: number) => (k: number) => Math.sin(Math.PI * (low + (0.94 - low) * k)) ** 0.7;
/** Arten der Gegend. Jede ist schon am Umriss zu erkennen. */
export const KINDS = {
  eiche: { color: "#1d1210", bare: 0.24, wide: 0.44, puffs: 13, size: 0.15, flat: 0.72, dense: 1, outline: round(0.3) },
  linde: { color: "#1f1511", bare: 0.17, wide: 0.27, puffs: 14, size: 0.135, flat: 0.95, dense: 1, outline: round(0.2) },
  birke: { color: "#33201a", bare: 0.3, wide: 0.2, puffs: 13, size: 0.1, flat: 1.2, dense: 0.68, outline: round(0.32) },
  kiefer: { color: "#1b1111", bare: 0.6, wide: 0.28, puffs: 7, size: 0.13, flat: 0.4, dense: 1.15, outline: (k: number) => 1 - 0.62 * k },
  pappel: { color: "#1c1211", bare: 0.09, wide: 0.05, puffs: 15, size: 0.066, flat: 2.1, dense: 0.95, outline: (k: number) => Math.sin(Math.PI * (0.16 + 0.8 * k)) },
  busch: { color: "#1e1410", bare: 0.02, wide: 0.5, puffs: 7, size: 0.32, flat: 0.8, dense: 0.95, outline: (k: number) => 1 - 0.7 * k },
} satisfies Record<string, Kind>;
export type Name = keyof typeof KINDS | "kahl";

/** Ast, der sich teilt, für den kahlen Baum */
function fork(ink: Ink, roll: Roll, stand: Stand, at: V3, way: V3, long: number, thick: number, left: number): void {
  const bent = add(at, way, long * 0.5), end = add(add(bent, unit(add(way, anywhere(roll), 0.35)), long * 0.5), [0, 0.04 * long, 0]);
  limb(ink, stand, at, bent, thick, thick * 0.82); limb(ink, stand, bent, end, thick * 0.82, thick * 0.62);
  if (left) for (let i = 0, many = left > 2 ? 3 : 2; i < many; i++) fork(ink, roll, stand, i ? end : bent, unit(add(add(way, anywhere(roll), 0.85), [0, 1, 0], 0.18)), long * (0.62 + 0.2 * roll()), thick * 0.56, left - 1);
}

/** Zeichnet einen Baum. Nichts an ihm ragt höher als `tall`. `leaf`: Kante eines Blattes (m), fern gröber */
export function plant(ink: Ink, roll: Roll, name: Name, [x, y, z]: V3, tall: number, leaf: number, mist: number, damp: number): void {
  const stand: Stand = { foot: y, leaf, mist, damp, clear: tall * 0.34 };
  if (name === "kahl") { ink.color("#1c1213"); fork(ink, roll, stand, [x, y - 0.3, z], unit([0.16 * (roll() - 0.5), 1, 0]), tall * 0.28, tall * 0.03, 4); return; }
  const kind: Kind = KINDS[name], { bare, wide, puffs, size, flat, dense } = kind, lean = 0.16 * (roll() - 0.5), reach = 1.3 * size * flat + (0.7 * leaf) / tall, tip = 1 - reach;
  const trunk = (k: number): V3 => [x + tall * (lean * k + 0.02 * Math.sin(k * 5 + x)), y - 0.3 + (tall * tip + 0.3) * k, z], heart = trunk((bare + tip) / 2), one = 6.283 * roll();
  ink.color(kind.color);
  for (let i = 0; i < 4; i++) limb(ink, stand, trunk(i / 4), trunk((i + 1) / 4), tall * 0.026 * (1.25 - i * 0.27), tall * 0.026 * (0.98 - i * 0.27));
  for (let i = 0; i < puffs; i++) {
    const k = clamp((i + roll()) / puffs), up = bare + size * flat * 0.6 + (tip - bare - size * flat * 0.6) * k, a = one + i * 2.4 + 0.7 * roll(), out = wide * kind.outline(k) * (0.45 + 0.55 * roll()), stem = trunk(up / tip);
    const at: V3 = [stem[0] + Math.cos(a) * out * tall, y + up * tall, z + Math.sin(a) * out * tall], from = trunk(clamp((up - out * (name === "kiefer" ? 0.35 : 0.8)) / tip, 0.05, 1));
    if (out > 0.07) limb(ink, stand, from, at, tall * 0.011, tall * 0.005);
    puff(ink, roll, stand, at, size * tall * (0.68 + 0.46 * roll()), flat, dense, heart);
  }
}
/** Hecke von `a` nach `b`: Büsche ungleicher Höhe, mit Lücken */
export function hedge(ink: Ink, roll: Roll, ground: (x: number, z: number) => number, [ax, az]: readonly [number, number], [bx, bz]: readonly [number, number], tall: number, leaf: number, mist: number): void {
  const long = Math.hypot(bx - ax, bz - az), many = Math.ceil(long / (tall * 1.1)), swing = 6.3 * roll();
  ink.color(KINDS.busch.color);
  for (let i = 0; i < many; i++) {
    const k = (i + roll() * 0.8) / many, x = ax + (bx - ax) * k, z = az + (bz - az) * k + 0.02 * long * Math.sin(k * 7 + swing), y = ground(x, z), r = tall * (0.3 + 0.26 * roll()) * (0.75 + 0.35 * Math.sin(k * long * 0.21 + swing));
    if (Math.sin(k * long * 0.13 + swing * 3) > -0.88) puff(ink, roll, { foot: y, leaf, mist, damp: DAMP, clear: tall * 0.6 }, [x, y + r * 0.6, z], r, 0.85, 0.9, [x, y, z]);
  }
}
/** Ferner Wald: ein Ballen je Wipfel, spitz oder rund, er reicht bis zum Boden */
export function crown(ink: Ink, roll: Roll, [x, y, z]: V3, tall: number, leaf: number, mist: number): void {
  const pointed = roll() < 0.3, flat = pointed ? 2.2 : 0.9, r = (tall - 0.66 * leaf) / (pointed ? 4.6 : 1.9);
  puff(ink, roll, { foot: y, leaf, mist, damp: 0, clear: 1 }, [x, y + tall - r * flat * 1.14 - leaf * 0.66, z], r, flat, 0.95, [x, y, z]);
}
