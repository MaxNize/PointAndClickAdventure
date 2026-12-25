// Wege und Zeiten der Türfahrt als reine Rechnung: wo Lio und die Kamera wann sind. Alles folgt aus der Lage der Tür, den
// beiden Ansichten und Lios Weg. Ein Test prüft damit ohne Browser jede Tür in beide Richtungen.
import { MathUtils, Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { DOOR_SIZE, type Door } from "./doors.ts";
import { CLEARANCE, leafGap, wallGap } from "./rideGaps.ts";
import { calmest, glide, leg, type Leg } from "./rideLegs.ts";
import { walkThrough } from "./rideWalk.ts";
import type { RoomFrame } from "./roomFrame.ts";
import type { CameraGoal } from "./viewCamera.ts";

export const DOOR_SEC = 0.5;
/** Kamera von der Ausgangsansicht bis zur Ansicht des neuen Raums */
export const CAMERA_SEC = 5.5;
/** Die Kamera fährt nach ihm an, erst wenn eine gedrehte Ansicht zurückgekehrt ist (HOME_SEC). */
const CAMERA_WAIT = 0.75;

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
/**
 * In den Sälen fährt die Kamera durch die offene Seite. Der Blick dreht dort nur in diesem Teil der Zeit, der an der Tür liegt,
 * damit die Wand der offenen Seite nicht mehr im Bild ist. `far`: wenn er dafür weiter als `FAR` (rad) drehen muss (Bühne).
 */
const HALL_TURN = { near: 0.75, far: 0.62 } as const, FAR = 1.9;

/** So viel Abstand soll die Kamera waagerecht halten (m), dazu `CLEARANCE` zu jeder Figur: zu den Saalwänden mit ihren Vorhängen und Pfeilern, zum offenen Flügel, zu schmalen Dingen wie der Vorhangkordel */
const WALL_GAP = 0.8, LEAF_GAP = 0.4, POST_GAP = 0.44;
/** Hängt so etwas nahe der Achse (m), endet die gerade Strecke so weit davor, damit die Kamera ausweichen kann. */
const POST_AT = 0.5, POST_LEAD = 0.9;
/** Türen mit `side`: So weit vor ihnen steht der Brunnen im geraden Weg. Die Kamera kommt auf der anderen Seite an ihm vorbei, so weit neben der Achse. */
const FOUNTAIN = { from: 4.6, to: 6.2, aside: 0.8 } as const;
/** Ein Meter zu nah wiegt schwerer als jede Unruhe. */
const TROUBLE = 5000;
/** So viel zählt schnelles Drehen (rad/s zum Quadrat) gegen unruhiges Fahren: Wer weit drehen muss, bekommt mehr Zeit. */
const TURNING = 40;

export type TransitPlan = {
  /** Gesamtdauer in Sekunden */
  duration: number;
  /** Zeitpunkt, zu dem der aktive Raum wechselt: Die Kamera steht mitten in der Wand. */
  thresholdAt: number; /** Die gerade Strecke hinter der Tür endet, der Blick beginnt zu drehen. */ outDoor: number; /** Lio tritt frühestens jetzt von der Seite an seinen Platz. */ leaves: number; /** Er wartet nicht an der Seite, sondern geht der Kamera voraus bis an seinen Platz. */ ahead: boolean; /** So viel länger dauert sie, damit der Blick ruhig dreht (rideCalm.ts) */ extra?: number;
  /** Türflügel 0 bis 1 */
  door(t: number): number;
  /** Fußpunkt und Blickrichtung von Lio */
  walker(t: number): { position: Vector3; direction: Vector3; moving: boolean };
  camera(t: number): CameraGoal;
};

export type TransitEnds = {
  door: Door;
  /** Raum, aus dem es losgeht */
  from: string;
  /** Umriss des Saals hinter der Tür, damit die Kamera nicht an seinen Seitenwänden streift */
  hall?: Pick<RoomFrame, "edges" | "toPlan">;
  viewFrom: CameraGoal; viewTo: CameraGoal;
  /** Lios Weg bis zum Standplatz vor der Tür. Ein einziger Punkt, wenn er schon dort steht. */
  approach: readonly Vector3[];
  /** Lios Platz im neuen Raum */
  end: Vector3;
  /** Wo die anderen Figuren beider Räume stehen. Die Kamera weicht ihnen aus. */
  figures?: readonly Vector3[];
  /** Schmale Dinge in Augenhöhe, an denen man anpackt (`grip` in world3d), z. B. die Vorhangkordel gleich hinter der Tür zur Bühne */
  posts?: readonly Vector3[];
};
const ease = (x: number) => { const t = MathUtils.clamp(x, 0, 1); return t * t * (3 - 2 * t); };
const wrap = (a: number) => MathUtils.euclideanModulo(a + Math.PI, 2 * Math.PI) - Math.PI;

/** Weg im Grundriss als Weltpunkte auf dem Boden, dicht genug für Rampen und Treppen */
export function floorPath(frame: RoomFrame, path: readonly Point[]): Vector3[] {
  return path.flatMap((b, i) => {
    const a = path[i - 1];
    if (!a) return [frame.toWorld(b)];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 40));
    return Array.from({ length: n }, (_, k) => frame.toWorld([MathUtils.lerp(a[0], b[0], (k + 1) / n), MathUtils.lerp(a[1], b[1], (k + 1) / n)]));
  });
}

/** Blickrichtung einer Ansicht: Drehung um y, Neigung, Abstand zum Blickpunkt */
function heading({ position, target }: CameraGoal) {
  const d = target.clone().sub(position), reach = d.length();
  return { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y / reach), reach };
}

/** Ruhigster Weg, der überall Abstand hält. Bleibt er der Kamera zu nah, versucht die Spielfigur die andere Seite der Tür. */
export function planTransit(ends: TransitEnds): TransitPlan {
  const own = planAside(ends, 0);
  if (own.trouble === 0) return own.plan;
  const other = planAside(ends, 1);
  return other.trouble < own.trouble ? other.plan : own.plan;
}

function planAside(ends: TransitEnds, spot: 0 | 1): { plan: TransitPlan; trouble: number } {
  const { door, from, viewFrom, viewTo, figures = [], posts = [] } = ends, inward = door.front === from;
  /** Fahrtrichtung, rechts davon, Mitte der Öffnung in der ersten und in der zweiten Wandfläche */
  const along = door.into.clone().multiplyScalar(inward ? 1 : -1), right = new Vector3(-along.z, 0, along.x);
  const [front, back] = [door.position, door.position.clone().addScaledVector(door.into, DOOR_SIZE.wall)];
  const [first, second] = inward ? [front, back] : [back, front], frames = inward ? [FRAME.front, FRAME.back] : [FRAME.back, FRAME.front];
  const walk = walkThrough(ends, { along, right, first, second }, spot), cameraStart = walk.detour + CAMERA_WAIT, cameraEnd = cameraStart + CAMERA_SEC;

  const straight = { yaw: Math.atan2(along.x, along.z), pitch: 0 }, [start, stop] = [heading(viewFrom), heading(viewTo)], turnOf = ({ yaw }: { yaw: number }) => wrap(straight.yaw - yaw);
  const still = new Vector3();
  /** Länge der geraden Strecke vor (−1) oder hinter (1) der Wand, von ihrer Fläche aus */
  const run = (face: Vector3, way: 1 | -1, length: number) => Math.min(length, ...posts.map((p) => p.clone().sub(face)).filter((v) => v.dot(along) * way > 0 && Math.abs(v.dot(right)) < POST_AT).map((v) => Math.max(0.2, v.dot(along) * way - POST_LEAD)));
  const gates = (before: number, after: number) => ({
    enter: first.clone().addScaledVector(along, -run(first, -1, frames[0]! + STRAIGHT.before * before)).setY(first.y + STRAIGHT.height),
    leave: second.clone().addScaledVector(along, run(second, 1, frames[1]! + STRAIGHT.after * after)).setY(second.y + STRAIGHT.height),
  });

  const wall = wallGap(ends), leaf = leafGap(door), given = inward ? door.side : -door.side;
  /** Wie weit ein Abschnitt zu nahe an etwas gerät, gewichtet. Er beginnt nach `offset` Sekunden, die Spielfigur geht dabei. */
  const trouble = (offset: number) => (l: Leg) => {
    let most = 0;
    // Steht eine Ansicht selbst nah an der Wand, zählt dort erst, was noch näher kommt. Sonst verdeckte das jede zu nahe Figur.
    const ends = [0, l.sec].map((t) => l.at(t)), room = (p: Vector3) => Math.min(WALL_GAP, ...ends.map((e) => wall(e) + e.distanceTo(p) / 2));
    for (let i = 0; i <= 40; i++) {
      const t = (i / 40) * l.sec, p = l.at(t), v = p.clone().sub(front), ahead = -v.dot(door.into);
      const lio = walk.at(offset + t);
      most = Math.max(most, walk.clearance - Math.hypot(lio.x - p.x, lio.z - p.z));
      for (const f of figures) most = Math.max(most, CLEARANCE - Math.hypot(f.x - p.x, f.z - p.z));
      for (const f of posts) most = Math.max(most, POST_GAP - Math.hypot(f.x - p.x, f.z - p.z));
      most = Math.max(most, room(p) - wall(p), LEAF_GAP - leaf(p));
      if (given && ahead > FOUNTAIN.from && ahead < FOUNTAIN.to) most = Math.max(most, FOUNTAIN.aside + v.dot(right) * given);
    }
    return most * TROUBLE;
  };
  const bend = (a: number, b: number) => along.clone().multiplyScalar(a).addScaledVector(right, b);
  const planRoute = ({ speed, top, reach }: (typeof STYLES)[number], tight = { near: false, far: false }) => {
    const { enter, leave } = gates(tight.near ? reach : 1, tight.far ? reach : 1), cruise = along.clone().multiplyScalar(speed), throughSec = enter.distanceTo(leave) / speed, rest = CAMERA_SEC - throughSec;
    return SPLITS.map((split) => {
      const near = calmest((a, b) => leg({ position: viewFrom.position, speed: still }, { position: enter, speed: cruise }, rest * split, bend(a, b), top, "end"), trouble(cameraStart));
      const far = calmest((a, b) => leg({ position: leave, speed: cruise }, { position: viewTo.position, speed: still }, rest * (1 - split), bend(a, b), top, "start"), trouble(cameraStart + rest * split + throughSec));
      return { near: near.leg, far: far.leg, enter, speed, throughSec, cost: near.cost + far.cost + TURNING * ((turnOf(start) / near.leg.sec) ** 2 + (turnOf(stop) / far.leg.sec) ** 2), trouble: near.trouble + far.trouble, tight: { near: near.trouble > 0, far: far.trouble > 0 } };
    }).reduce((a, b) => (b.cost < a.cost ? b : a));
  };
  // Kürzer wird die gerade Strecke nur auf der Seite der Tür, auf der es eng ist.
  let route = planRoute(STYLES[0]!);
  const { tight } = route;
  for (const style of STYLES.slice(1)) if (route.trouble > 0) { const next = planRoute(style, tight); if (next.trouble < route.trouble) route = next; }
  /** Blick auf der Anfahrt oder der Ausfahrt: 0 Standardansicht, 1 geradeaus durch die Tür. `left`: Sekunden bis zur geraden Strecke oder seit ihr */
  const straightness = (sec: number, hall: boolean, left: number) => 1 - glide(left / sec / (!hall ? 1 : inward && Math.abs(turnOf(stop)) > FAR ? HALL_TURN.far : HALL_TURN.near));
  const { near, far, enter, speed, throughSec } = route, inDoor = cameraStart + near.sec, outDoor = inDoor + throughSec;

  const eye = (t: number) => (t < inDoor ? near.at(t - cameraStart) : t < outDoor ? enter.clone().addScaledVector(along, (t - inDoor) * speed) : far.at(t - outDoor));

  const lio = walk.follow(eye, outDoor - throughSec / 2, cameraEnd);
  const plan: TransitPlan = {
    duration: Math.max(lio.end, cameraEnd) + 0.1,
    outDoor, leaves: lio.leaves, ahead: !walk.wait, thresholdAt: inDoor + first.clone().lerp(second, 0.5).sub(enter).dot(along) / speed,
    // Auf geht sie erst, wenn Lio kommt, zu erst, wenn die Kamera durch ist.
    door: (t) => Math.min(ease((t - walk.detour) / DOOR_SEC), 1 - ease((t - (cameraEnd - DOOR_SEC)) / DOOR_SEC)),
    walker: lio.walker,
    camera(t) {
      const position = eye(t), before = t < inDoor, other = before ? start : stop;
      const k = before ? straightness(near.sec, !inward, inDoor - t) : straightness(far.sec, inward, t - outDoor);
      const yaw = other.yaw + turnOf(other) * k, pitch = MathUtils.lerp(other.pitch, straight.pitch, k), share = glide((t - cameraStart) / CAMERA_SEC);
      const target = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(MathUtils.lerp(start.reach, stop.reach, share)).add(position);
      return { position, target, fov: MathUtils.lerp(viewFrom.fov, viewTo.fov, share) };
    },
  };
  return { plan, trouble: route.trouble };
}

/** So lange kehrt eine vom Spieler gedrehte Kamera auf die Standardansicht zurück. Die Fahrt selbst beginnt erst danach. */
export const HOME_SEC = 0.7;

/** Bild der Fahrt nach `t` Sekunden, wenn die Kamera beim Klick auf die Tür nicht auf der Standardansicht stand, sondern bei `loose`. */
export function homeward(loose: CameraGoal | undefined, goal: CameraGoal, t: number): CameraGoal {
  const k = 1 - MathUtils.smoothstep(t, 0, HOME_SEC);
  if (!loose || k === 0) return goal;
  return { position: goal.position.clone().lerp(loose.position, k), target: goal.target.clone().lerp(loose.target, k), fov: goal.fov };
}
