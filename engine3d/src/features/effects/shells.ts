// Ein Raketenschuss als fertige Liste von Teilchen: Zündung am Boden, Aufstieg mit Funkenschweif, Blüte in einer von
// vier Formen, Funkenregen, der vom Boden abprallt. Reine Rechnung ohne three. Alles entsteht im Augenblick des Starts
// mit Geburten in der Zukunft, dieselbe Zeit gibt deshalb immer dasselbe Bild.
import { flightLegs, positionAt, velocityAt, type Air, type Bounce, type Leg, type Surface, type V3 } from "./ballistics.ts";

/** Sekunden vom Start bis zur Blüte. Der Klang (world3d/foyer/sounds.json) setzt den Schlag auf denselben Abstand. */
export const RISE = 0.6;
export const ROCKET: Air = { lift: -9.81, drag: 2.5 };
/** So hoch über ihrem Startpunkt blühen die fernen Raketen (m): in der Standardkamera knapp unter dem Torbogen. */
export const CLIMB = 4.3;
/** Sterne: leicht, die Luft bremst sie schnell, dann sinken sie. */
export const STAR: Air = { lift: -3.4, drag: 2.7 };
/** Funken: fallen fast frei. */
export const SPARK: Air = { lift: -9.81, drag: 1.3 };
const BOUNCE: Bounce = { up: 0.4, along: 0.6, max: 3 }, FLOOR: Surface[] = [{ y: 0.004 }];

export type Speck = Leg & {
  birth: number; life: number; size: number; seed: number;
  /** Länge des Schweifs als Belichtungszeit in Sekunden */
  trail: number;
  /** „shell“: Farbe der Rakete, „gold“: Glühfarbe */
  tone: "shell" | "gold";
  /** funkelt am Ende, statt gleichmäßig zu verlöschen */
  twinkle: boolean;
  later: Leg[];
};
export type Shot = {
  /** Flugbahn der Rakete bis zur Blüte */
  rocket: Leg;
  bloom: { t: number; p: V3 };
  stars: Speck[]; sparks: Speck[];
};
export const FORMS = ["peony", "ring", "willow", "cross"] as const;
export type Form = (typeof FORMS)[number];

const scaled = ([x, y, z]: V3, k: number): V3 => [x * k, y * k, z * k];
const added = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** Start auf der Höhe `ground`, sodass die Rakete nach `RISE` Sekunden bei `target` ist. `direction` ist ihre Flugrichtung. */
export function launch(t: number, target: V3, direction: V3, ground = 0): Leg {
  const back = (target[1] - ground) / Math.max(0.3, direction[1]), from: V3 = [target[0] - direction[0] * back, ground, target[2] - direction[2] * back];
  const f = (1 - Math.exp(-ROCKET.drag * RISE)) / ROCKET.drag, end = ROCKET.lift / ROCKET.drag;
  return { t, p: from, v: [(target[0] - from[0]) / f, end + (target[1] - ground - end * RISE) / f, (target[2] - from[2]) / f] };
}

/**
 * `target`: Mitte der Blüte, `radius` ihr Halbmesser in m, `ground`: Höhe des Starts. `far`: hinter dem Tor, ohne Zündung
 * und Funkenregen, niemand sähe sie.
 */
export function createShot({ t, target, direction, radius, count, form, far, ground = 0, random }: {
  t: number; target: V3; direction: V3; radius: number; count: number; form: Form; far: boolean; ground?: number; random: () => number;
}): Shot {
  const rocket = launch(t, target, direction, ground), p = positionAt(rocket, RISE, ROCKET), bloom = { t: t + RISE, p };
  const stars: Speck[] = [], sparks: Speck[] = [];
  /** Gleichmäßig auf der Kugel */
  const sphere = (): V3 => { const h = 2 * random() - 1, a = 2 * Math.PI * random(), r = Math.sqrt(1 - h * h); return [r * Math.cos(a), h, r * Math.sin(a)]; };
  /** Gleichmäßig verteilt statt zufällig, sonst hat die Kugel Löcher und Klumpen. */
  const even = (i: number, n: number, shift: number): V3 => { const h = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - h * h), a = i * 2.39996 + shift; return [r * Math.cos(a), h, r * Math.sin(a)]; };
  const star = (leg: Leg, life: number, size: number, more: Partial<Speck> = {}): Speck => {
    const s: Speck = { ...leg, birth: leg.t, life, size, seed: random(), trail: 0.05, tone: "shell", twinkle: false, later: [], ...more };
    stars.push(s);
    return s;
  };
  const spark = (leg: Leg, life: number, size: number, trail = 0.03) => {
    const [first, ...later] = far ? [leg] : flightLegs(leg, leg.t + life, SPARK, FLOOR, BOUNCE, random);
    sparks.push({ ...first!, birth: leg.t, life, size, seed: random(), trail, tone: "gold", twinkle: false, later });
  };
  /** Anfangsgeschwindigkeit, mit der ein Stern `r` Meter weit kommt */
  const reach = (r: number) => r * STAR.drag, burst = (v: V3): Leg => ({ t: bloom.t, p, v });

  // Aufstieg: der helle Kopf, dahinter ein Schweif, der sich löst und fällt.
  star(rocket, RISE, 0.045, { trail: 0.09, tone: "gold" });
  const shed = Math.round(count * (far ? 0.15 : 0.55));
  for (let i = 0; i < shed; i++) {
    const at = RISE * ((i + random()) / shed) ** 1.3, v = velocityAt(rocket, at, ROCKET);
    spark({ t: t + at, p: positionAt(rocket, at, ROCKET), v: added(scaled(v, -0.05), scaled(sphere(), 0.55)) }, 0.25 + 0.6 * random() ** 2, 0.006 + 0.008 * random());
  }
  // Zündung: Funken sprühen flach über das Mosaik.
  if (!far) for (let i = 0; i < count * 0.35; i++) {
    const a = 2 * Math.PI * random(), out = 0.8 + 2.6 * random();
    spark({ t: t + 0.16 * random(), p: [rocket.p[0], 0.03, rocket.p[2]], v: [Math.cos(a) * out, 0.4 + 2.2 * random() ** 2, Math.sin(a) * out] }, 0.3 + 0.5 * random(), 0.006 + 0.008 * random());
  }

  const spin = random() * 6.28;
  if (form === "peony") {
    // Volle Kugel, darin ein goldener Kern, der halb so weit fliegt
    for (let i = 0; i < count; i++) star(burst(scaled(even(i, count, spin), reach(radius) * (0.94 + 0.1 * random()))), 1.25 + 0.4 * random(), 0.036, { trail: 0.1, twinkle: random() < 0.25 });
    const core = Math.round(count * 0.4);
    for (let i = 0; i < core; i++) star(burst(scaled(even(i, core, spin + 1), reach(radius) * 0.45)), 0.9 + 0.3 * random(), 0.028, { tone: "gold", trail: 0.07 });
  } else if (form === "ring") {
    // Zwei gekippte Ringe um eine lockere Mitte
    const outer = Math.round(count * 0.4);
    for (const [k, n, r, tone] of [[0, outer, 1.12, "shell"], [1, Math.round(count * 0.3), 0.72, "gold"]] as const) {
      const tilt = (k ? -1 : 1) * (0.35 + 0.35 * random()), roll = (random() - 0.5) * 1.1, [ct, st, cr, sr] = [Math.cos(tilt), Math.sin(tilt), Math.cos(roll), Math.sin(roll)];
      for (let i = 0; i < n; i++) {
        const a = spin + (2 * Math.PI * i) / n, x = Math.cos(a), z = Math.sin(a), y = z * st;
        star(burst(scaled([x * cr - y * sr, x * sr + y * cr, z * ct], reach(radius) * r)), 1.35 + 0.25 * random(), 0.036, { tone, trail: 0.09 });
      }
    }
    for (let i = 0; i < count * 0.3; i++) star(burst(scaled(sphere(), reach(radius) * 0.4 * random())), 1.1 + 0.5 * random(), 0.024, { twinkle: true, trail: 0.03 });
  } else if (form === "willow") {
    // Trauerweide: wenige Farbsterne, lange goldene Fäden, die bis auf den Boden regnen
    for (let i = 0; i < count * 0.7; i++) {
      const [x, y, z] = even(i, Math.round(count * 0.7), spin);
      star(burst(scaled([x, y * 0.8 + 0.3, z], reach(radius) * (0.8 + 0.25 * random()))), 1.6 + 0.5 * random(), 0.024, { tone: i % 4 ? "gold" : "shell", trail: 0.32, twinkle: i % 3 === 0 });
    }
  } else {
    // Kreuzschlag: dicke Sterne fliegen aus und zerplatzen je in vier
    const heads = Math.max(8, Math.round(count / 7));
    for (let i = 0; i < heads; i++) {
      const leg = burst(scaled(even(i, heads, spin), reach(radius) * 0.85)), life = 0.4 + 0.07 * random(), a = random() * 1.57;
      star(leg, life, 0.042, { trail: 0.12 });
      const q = positionAt(leg, life, STAR), drift = velocityAt(leg, life, STAR);
      for (let k = 0; k < 4; k++) {
        const w = a + (k * Math.PI) / 2, v = reach(radius * 0.42);
        star({ t: leg.t + life, p: q, v: added(scaled(drift, 0.5), [Math.cos(w) * v, Math.sin(w) * v, (random() - 0.5) * v * 0.6]) }, 0.75 + 0.4 * random(), 0.03, { trail: 0.11, tone: k % 2 ? "gold" : "shell", twinkle: true });
      }
    }
  }
  if (!far) for (let i = 0; i < count * (form === "willow" ? 0.9 : 0.45); i++) {
    spark({ t: bloom.t + 0.12 * random(), p, v: added(scaled(sphere(), radius * (0.8 + 1.6 * random())), [0, 0.8, 0]) }, 1.3 + 0.9 * random(), 0.008 + 0.01 * random() ** 2, 0.05);
  }
  return { rocket, bloom, stars, sparks };
}

/** Helligkeit des Raumlichts `age` Sekunden nach der Blüte: Schlag, dann glühen die Sterne nach. */
export const blast = (age: number): number => (age < 0 ? 0 : Math.min(1, age / 0.025) * (0.62 * Math.exp(-age / 0.11) + 0.38 * Math.exp(-age / 0.55)));
