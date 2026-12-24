// Fußabdrücke eines laufenden Dings. Sie stehen fest, bevor es losgeht: Jeder Fuß hat eine Liste, wann er abhebt, wann er
// aufsetzt und wo. Dazwischen steht er in der Welt still, rutschen kann er also nicht. Dreifußgang heißt: Vorder- und
// Hinterfuß der einen Seite gehen mit dem Mittelfuß der anderen.
import type { Place, Route } from "./route.ts";

export type Gait = {
  /** Weg je Runde aller Füße im Reisetempo, in Metern. Langsamer werden die Schritte kürzer. */
  stride: number;
  /** Anteil der Runde, in dem ein Fuß steht */
  duty: number;
  /** So hoch hebt er sich, in Metern */
  lift: number;
};
/** Ruheplatz der Sohle vor dem Körper (+z ist vorn), `phase`: Anteil der Runde, um den dieser Fuß später dran ist */
export type Stand = { x: number; z: number; phase: number };
/** Ein Schritt: hebt bei `from` ab und steht ab `to` auf `place` */
export type Step = { from: number; to: number; place: Place };
export type Footing = {
  /** Fuß am Boden (0) oder Anteil des Schritts */ swing: number;
  before: Place; after: Place;
  /** Zeit seit dem Aufsetzen und bis zum Abheben, zusammen sagen sie, wie viel Last der Fuß trägt */ since: number; until: number;
};
export type Steps = {
  /** Ab hier steht jeder Fuß auf seinem Ruheplatz */
  readonly seconds: number;
  readonly feet: readonly (readonly Step[])[];
  at(foot: number, t: number): Footing;
  /** Füße, die im Zeitraum (a, b] aufgesetzt haben */
  landed(a: number, b: number): number[];
};

const TICK = 1 / 120;
/** Im Stillstand gehen die Beine noch mit diesem Anteil des vollen Takts: So werden Schritte kürzer, statt ewig zu dauern. */
const SLOW = 0.5;
/** Kürzere Schritte lohnen sich nicht */
const SMALL = 0.01;

/** Takt der Beine über die Zeit, und zurück */
function createClock(route: Route, { stride, duty }: Gait, speed: number, moving: boolean) {
  const full = speed / stride, begin = duty - 1, rates: number[] = [begin], count = Math.ceil((route.seconds + 2.5 / (full * SLOW)) / TICK);
  for (let i = 0; i < count; i++) rates.push(rates[i]! + TICK * full * (SLOW + (1 - SLOW) * (route.at((i + 0.5) * TICK).v / speed)));
  const time = (turns: number): number => {
    if (turns <= begin) return moving ? (turns - begin) / full : 0;
    let lo = 0, hi = count;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (rates[mid]! <= turns) lo = mid; else hi = mid; }
    return TICK * (lo + Math.min(1, (turns - rates[lo]!) / (rates[hi]! - rates[lo]!)));
  };
  return { begin, end: rates[Math.min(count, Math.round(route.seconds / TICK))]!, time };
}

/** Ruheplatz eines Fußes, wenn der Körper bei `body` steht */
export function standAt(body: Place, { x, z }: Pick<Stand, "x" | "z">): Place {
  const c = Math.cos(body.yaw), s = Math.sin(body.yaw);
  return { x: body.x + c * x + s * z, z: body.z - s * x + c * z, yaw: body.yaw };
}

export function planSteps(route: Route, stands: readonly Stand[], gait: Gait, { speed, moving = false }: { speed: number; moving?: boolean | undefined }): Steps {
  const clock = createClock(route, gait, speed, moving), end = route.place(route.length), first = route.place(0);
  /** Abdruck der Runde `n`: unter dem Ruheplatz dort, wo der Körper zur Mitte der Standzeit ist */
  const placeOf = (stand: Stand, n: number): Place => {
    const land = n + stand.phase, middle = land + gait.duty / 2;
    if (middle >= clock.end) return standAt(end, stand);
    if (land <= clock.begin + 1e-9 && !moving) return standAt(first, stand);
    return standAt(route.place(route.at(clock.time(middle)).s), stand);
  };
  const feet = stands.map((stand) => {
    const steps: Step[] = [{ from: -Infinity, to: -Infinity, place: placeOf(stand, -2) }];
    for (let n = -1; ; n++) {
      const place = placeOf(stand, n), last = steps.at(-1)!.place;
      if (Math.hypot(place.x - last.x, place.z - last.z) > SMALL) steps.push({ from: clock.time(n - 1 + stand.phase + gait.duty), to: clock.time(n + stand.phase), place });
      if (n + stand.phase + gait.duty / 2 >= clock.end) return steps;
    }
  });
  return {
    feet, seconds: Math.max(route.seconds, ...feet.map((f) => f.at(-1)!.to)),
    at(foot, t) {
      const steps = feet[foot]!;
      let lo = 0, hi = steps.length;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (steps[mid]!.from <= t) lo = mid; else hi = mid; }
      const now = steps[lo]!, before = steps[Math.max(0, lo - 1)]!.place;
      const swing = t < now.to ? (t - now.from) / (now.to - now.from) : 0;
      return { swing, before: swing > 0 ? before : now.place, after: now.place, since: t - now.to, until: (steps[hi]?.from ?? Infinity) - t };
    },
    landed: (a, b) => feet.flatMap((steps, foot) => (steps.some((s) => s.to > a && s.to <= b) ? [foot] : [])),
  };
}
