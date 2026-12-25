// Sucht den Weg der Kamera durch die Tür: Anfahrt, gerade Strecke, Ausfahrt. Probiert werden Tempo, Länge der geraden Strecke und
// Aufteilung der Zeit, für jeden Abschnitt der ruhigste Bogen (rideSearch.ts).
import { Vector3 } from "three";
import { obstacles } from "./rideGaps.ts";
import type { Leg } from "./rideLegs.ts";
import { calmest, type Found, type Stretch } from "./rideSearch.ts";
import type { AxisOf, walkThrough } from "./rideWalk.ts";
import type { TransitEnds } from "./transitPath.ts";

/** Kamera von der Ausgangsansicht bis zur Ansicht des neuen Raums */
export const CAMERA_SEC = 5.5;
/**
 * Gerade Strecke durch die Tür: auf der Türachse, waagerechter Blick, festes Tempo. Meter vor und hinter der Wand gemessen
 * ab den *gebauten* Rahmen, die weiter vorstehen als die Wand (`FRAME`, zur Rotunde und zum Saal).
 */
const STRAIGHT = { before: 1.2, after: 1, height: 1.62 } as const;
const FRAME = { front: 0.06, back: 0.09 } as const;
/**
 * Tempo in der Tür (m/s) und Lage des Bogens davor und dahinter (rideLegs.ts), nacheinander probiert, bis nichts zu nahe kommt: Das erste
 * ist am ruhigsten. Steht jemand nahe der Achse, ist die gerade Strecke dort kürzer (`reach`, Anteil).
 */
const STYLES = [1, 0.65, 0.4].flatMap((reach) => [{ speed: 4, top: 0.32, reach }, { speed: 3.2, top: 0.24, reach }, { speed: 2.6, top: 0.2, reach }]);
/** Anfahrt und Ausfahrt teilen sich den Rest der Zeit. Probiert werden diese Anteile der Anfahrt. */
const SPLITS = [0.42, 0.46, 0.5, 0.54];
/** Hängt so etwas nahe der Achse (m), endet die gerade Strecke so weit davor, damit die Kamera ausweichen kann. */
const POST_AT = 0.5, POST_LEAD = 0.9;
/** So viel zählt schnelles Drehen (rad/s zum Quadrat) gegen unruhiges Fahren: Wer weit drehen muss, bekommt mehr Zeit. */
const TURNING = 40;

type Style = (typeof STYLES)[number];
/** Auf welcher Seite der Tür es eng ist */
type Tight = { near: boolean; far: boolean };
/** Anfahrt, gerade Strecke ab `enter` mit `speed` und Ausfahrt */
export type Way = { near: Leg; far: Leg; enter: Vector3; speed: number; throughSec: number; cost: number; trouble: number; tight: Tight };
/** Wann die Kamera losfährt und wie weit ihr Blick (rad) bis zur Tür und nach ihr dreht */
type Start = { cameraStart: number; startTurn: number; stopTurn: number };

/** Anfang und Ende der geraden Strecke für einen Anteil ihrer Länge vor und hinter der Wand */
function gatesOf({ posts = [] }: TransitEnds, { inward, axis: { along, right, first, second } }: AxisOf) {
  const frames = inward ? [FRAME.front, FRAME.back] : [FRAME.back, FRAME.front];
  /** Länge der geraden Strecke vor (−1) oder hinter (1) der Wand, von ihrer Fläche aus */
  const run = (face: Vector3, way: 1 | -1, length: number) => Math.min(length, ...posts.map((p) => p.clone().sub(face)).filter((v) => v.dot(along) * way > 0 && Math.abs(v.dot(right)) < POST_AT).map((v) => Math.max(0.2, v.dot(along) * way - POST_LEAD)));
  return (before: number, after: number) => ({
    enter: first.clone().addScaledVector(along, -run(first, -1, frames[0]! + STRAIGHT.before * before)).setY(first.y + STRAIGHT.height),
    leave: second.clone().addScaledVector(along, run(second, 1, frames[1]! + STRAIGHT.after * after)).setY(second.y + STRAIGHT.height),
  });
}

type Search = () => Generator<number, Found>;
/** Anfahrt und Ausfahrt, die enge Seite zuerst. Ist sie allein schon so schlecht wie `limit`, braucht es die andere nicht mehr. */
function* both(nearly: Search, farther: Search, farFirst: boolean, limit: number): Generator<number, { near: Found; far: Found } | undefined> {
  const [first, second] = farFirst ? [farther, nearly] : [nearly, farther], one = yield* first();
  if (one.cost >= limit) return undefined;
  const two = yield* second();
  return farFirst ? { near: two, far: one } : { near: one, far: two };
}

/** Der ruhigste Weg, dem nichts zu nahe kommt, oder der mit der kleinsten Not. Jeder Schritt sucht einen Abschnitt und meldet, wie viele Punkte er angesehen hat. */
export function* findRoute(ends: TransitEnds, axis: AxisOf, walk: ReturnType<typeof walkThrough>, { cameraStart, startTurn, stopTurn }: Start): Generator<number, Way> {
  const { viewFrom, viewTo } = ends, { along, right } = axis.axis, still = new Vector3(), gates = gatesOf(ends, axis), missing = obstacles(ends, axis, walk);
  const search = function* (offset: number, stretch: Omit<Stretch, "along" | "right">): Generator<number, Found> {
    const whole = { ...stretch, along, right }, found = calmest(whole, missing(offset, whole));
    yield found.probes;
    return found;
  };
  const planRoute = function* ({ speed, top, reach }: Style, tight: Tight = { near: false, far: false }): Generator<number, Way> {
    const { enter, leave } = gates(tight.near ? reach : 1, tight.far ? reach : 1), cruise = along.clone().multiplyScalar(speed), throughSec = enter.distanceTo(leave) / speed, rest = CAMERA_SEC - throughSec;
    let best: Way | undefined;
    for (const split of SPLITS) {
      const [nearSec, farSec] = [rest * split, rest * (1 - split)], turning = TURNING * ((startTurn / nearSec) ** 2 + (stopTurn / farSec) ** 2);
      const nearly = () => search(cameraStart, { from: { position: viewFrom.position, speed: still }, to: { position: enter, speed: cruise }, sec: nearSec, top, door: "end" });
      const farther = () => search(cameraStart + nearSec + throughSec, { from: { position: leave, speed: cruise }, to: { position: viewTo.position, speed: still }, sec: farSec, top, door: "start" });
      const found = yield* both(nearly, farther, tight.far && !tight.near, best ? best.cost - turning : Infinity);
      if (!found) continue;
      const { near, far } = found, cost = near.cost + far.cost + turning;
      if (!best || cost < best.cost) best = { near: near.leg, far: far.leg, enter, speed, throughSec, cost, trouble: near.trouble + far.trouble, tight: { near: near.trouble > 0, far: far.trouble > 0 } };
    }
    return best!;
  };
  // Kürzer wird die gerade Strecke nur auf der Seite der Tür, auf der es eng ist.
  let route = yield* planRoute(STYLES[0]!);
  const { tight } = route;
  for (const style of STYLES.slice(1)) if (route.trouble > 0) { const next = yield* planRoute(style, tight); if (next.trouble < route.trouble) route = next; }
  return route;
}
