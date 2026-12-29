// Nahe Ansicht eines Raums (`near` in cameras.json, FA-E-41): Solange ihre Bedingung gilt, fährt die Folgekamera ruhig dorthin und danach
// zurück. Sie liegt unter dem Pult: Gespräche und Szenen gehen vor und kehren von selbst zu ihr zurück. Wann sie gilt: nearPlace.ts.
import { MathUtils, Vector3 } from "three";
import type { CameraGoal } from "../../world/viewCamera.ts";
import { calmOf, LIMITS } from "./scenes/calm.ts";
import { fovOf, near as turnNear, poseOf, viewOf, zoom, type View } from "./scenes/glide.ts";
import type { V3 } from "./track.ts";

/** Dauer einer Fahrt (s) und die Schritte dazwischen, in denen sie gesucht wird */
const LEAST = 2.4, MOST = 10, LONGER = 1.05;
/** Anteil der Grenzen, den eine Fahrt höchstens ausschöpft */
const SPARE = 0.85;
const KINDS = Object.keys(LIMITS) as (keyof typeof LIMITS)[];
/** So viel (Anteil je s) darf der Bildwinkel allein das Bild höchstens vergrößern oder verkleinern */
export const ZOOM = 0.3;
/** Erst wenn eine neue Richtung so lange (s) gilt, fährt die Kamera. So pendelt sie nicht, wenn jemand schnell hin und her klickt. */
export const DWELL = 0.3;
/** So viele Sekunden liegen bei „Bewegung verringern“ zwischen zwei Schnitten */
export const CUTS_APART = 1;

/** `cover`: Ein Platz am Pult verdeckt die Folgekamera ganz. `hold`: Er lässt sie noch durchscheinen, oder die Kamera kehrt gerade von ihm zurück. */
export type NearMode = "free" | "cover" | "hold";
export type NearGoal = { name: string; goal: CameraGoal };
/** `still`: „Bewegung verringern“ */
export type NearNow = { wanted: NearGoal | undefined; mode: NearMode; still: boolean };

/** Anteil der Standardansicht am Bild, danach, was die nahe Ansicht dazugibt: Ort (m, Welt), Blick, Bildwinkel, Abstand des Blickpunkts. So läuft die Folgekamera auch während der Fahrt mit. */
type Mix = readonly number[];
type Motion = { p: Mix; v: Mix; a: Mix };
export type Ride = { at(t: number): Mix; sec: number; /** Bleibt sie unter allen Grenzen? */ calm: boolean };

const list = ({ x, y, z }: Vector3): V3 => [x, y, z];
export const numbersOf = ({ position, yaw, pitch, fov, sharp }: View): Mix => [...position, yaw, pitch, zoom(fov), Math.log(sharp)];
/** Das Bild zu einer Mischung über der Standardansicht `base` */
export function viewBy([share, ...more]: Mix, base: Mix): View {
  const [x, y, z, yaw, pitch, wide, sharp] = more.map((v, i) => v + share! * base[i]!) as [number, number, number, number, number, number, number];
  return { position: [x, y, z], yaw, pitch, fov: fovOf(wide), blur: 0, sharp: Math.exp(sharp) };
}
/** Die Standardansicht selbst und nur die nahe `view` */
export const STANDARD: Mix = [1, 0, 0, 0, 0, 0, 0, 0];
export const only = (view: View): Mix => [0, ...numbersOf(view)];
export const resting = (p: Mix): Motion => ({ p, v: p.map(() => 0), a: p.map(() => 0) });

/** Weg aus der laufenden Bewegung zur Ruhe in `to`: Polynom fünften Grades, am Anfang stimmen Ort, Tempo und Beschleunigung. Aus der Ruhe ist es `smootherstep`. */
const pathOf = ({ p, v, a }: Motion, to: Mix, sec: number) => (t: number): Mix => p.map((from, i) => {
  const x = MathUtils.clamp(t / sec, 0, 1), h = to[i]! - from, s = v[i]! * sec, c = a[i]! * sec * sec;
  return from + x * (s + x * (c / 2 + x * (10 * h - 6 * s - 1.5 * c + x * (-15 * h + 8 * s + 1.5 * c + x * (6 * h - 3 * s - 0.5 * c)))));
});
/** Bewegung eines Wegs zur Zeit `t` */
function motionAt(at: (t: number) => Mix, t: number): Motion {
  const d = 1e-3, [before, p, after] = [at(t - d), at(t), at(t + d)] as const;
  return { p, v: p.map((_, i) => (after[i]! - before[i]!) / (2 * d)), a: p.map((x, i) => (after[i]! - 2 * x + before[i]!) / (d * d)) };
}

/** Wie nah kommt die Fahrt den Grenzen? 1 ist genau darauf. */
function strain(at: (t: number) => Mix, base: Mix, sec: number): number {
  const d = 0.02, view = (t: number) => viewBy(at(t), base), calm = calmOf((t) => poseOf(view(t)), 0, sec, 0.04);
  return Math.max(...calm.map((c) => Math.max(...KINDS.map((of) => Math.abs(c[of]) / LIMITS[of]), Math.abs(zoom(view(c.t + d).fov) - zoom(view(c.t - d).fov)) / (2 * d) / ZOOM)));
}

/** Kürzeste ruhige Fahrt nach `to`. Sie lässt Luft zu den Grenzen, damit auch ein Umkehren mittendrin ruhig bleibt. Ist keine ruhig, gilt die ruhigste. */
export function nearRide(from: Motion, to: Mix, base: Mix): Ride {
  let best: { at(t: number): Mix; sec: number; most: number } | undefined;
  for (let sec = LEAST; sec <= MOST; sec *= LONGER) {
    const at = pathOf(from, to, sec), most = strain(at, base, sec);
    if (!best || most < best.most) best = { at, sec, most };
    if (most <= SPARE) break;
  }
  return { at: best!.at, sec: best!.sec, calm: best!.most <= 1 };
}

export function createNearView() {
  let on: NearGoal | undefined, ride: (Ride & { t: number }) | undefined, base: CameraGoal, yaw = 0, held = 0, apart = Infinity;
  /** Ansicht ohne Sprung im Schwenkwinkel, auch wenn sie über die volle Drehung läuft */
  const smooth = ({ position, target, fov }: CameraGoal) => turnNear(viewOf(list(position), list(target), fov), yaw);
  const mixOf = (to: NearGoal | undefined) => (to ? only(smooth(to.goal)) : STANDARD);
  const jump = (to: NearGoal | undefined) => { on = to; ride = undefined; held = 0; };
  function go(to: NearGoal | undefined) {
    ride = { ...nearRide(ride ? motionAt(ride.at, ride.t) : resting(mixOf(on)), mixOf(to), numbersOf(smooth(base))), t: 0 };
    on = to;
    held = 0;
  }
  /** Was niemand sieht, springt ans Ziel. */
  const hide = (to: NearGoal | undefined) => { apart = 0; if (to?.name !== on?.name) jump(to); ride = undefined; };
  function turnTo(dt: number, { wanted, mode, still }: NearNow) {
    if (mode === "cover") return hide(wanted);
    apart += dt;
    held = mode === "free" && wanted?.name !== on?.name ? held + dt : 0;
    if (held < DWELL || (still && apart < CUTS_APART)) return;
    if (!still) return go(wanted);
    jump(wanted);
    apart = 0;
  }
  return {
    /** Name der Ansicht, solange das Bild nicht genau die Standardansicht ist, auch auf der Rückfahrt */
    get name() { return on?.name ?? (ride && "rückfahrt"); },
    /** Die Ansicht, die gilt */
    get wanted() { return on?.name; },
    /** Sofort dort oder auf der Standardansicht, ohne Fahrt */
    snap(to?: NearGoal) { jump(to); },
    /** `standard`: Bild der Folgekamera. Zurück kommt das Bild und der Anteil der nahen Ansicht daran, mit ihrem Blickpunkt. */
    update(dt: number, standard: CameraGoal, now?: NearNow): { goal: CameraGoal; share: number; spot: Vector3 | undefined } {
      base = standard;
      if (ride && (ride.t += dt) >= ride.sec) ride = undefined;
      if (now) turnTo(dt, now);
      if (!ride) { const goal = on?.goal ?? standard; yaw = smooth(goal).yaw; return { goal, share: on ? 1 : 0, spot: on?.goal.target }; }
      const mix = ride.at(ride.t), view = viewBy(mix, numbersOf(smooth(standard))), { position, target, fov } = poseOf(view), spot = new Vector3(...target);
      yaw = view.yaw;
      return { goal: { position: new Vector3(...position), target: spot, fov }, share: MathUtils.clamp(1 - mix[0]!, 0, 1), spot };
    },
  };
}
export type NearView = ReturnType<typeof createNearView>;
