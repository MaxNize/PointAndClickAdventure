// Wege und Zeiten der Türfahrt als reine Rechnung: wo Lio und die Kamera wann sind. Alles folgt aus der Lage der Tür, den
// beiden Ansichten und Lios Weg. Ein Test prüft damit ohne Browser jede Tür in beide Richtungen.
import { MathUtils, Vector3 } from "three";
import type { Point, Room } from "@engine/core/schema/index.ts";
import type { Door } from "./doors.ts";
import { glide } from "./rideLegs.ts";
import { CAMERA_SEC, findRoute } from "./rideRoute.ts";
import { axisOf, walkThrough } from "./rideWalk.ts";
import type { RoomFrame } from "./roomFrame.ts";
import type { CameraGoal } from "./viewCamera.ts";

export { CAMERA_SEC };
export const DOOR_SEC = 0.5;
/** Die Kamera fährt nach ihm an, erst wenn eine gedrehte Ansicht zurückgekehrt ist (HOME_SEC). */
const CAMERA_WAIT = 0.75;

/**
 * In den Sälen fährt die Kamera durch die offene Seite. Der Blick dreht dort nur in diesem Teil der Zeit, der an der Tür liegt,
 * damit die Wand der offenen Seite nicht mehr im Bild ist. `far`: wenn er dafür weiter als `FAR` (rad) drehen muss (Bühne).
 */
const HALL_TURN = { near: 0.75, far: 0.62 } as const, FAR = 1.9;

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
  /** Boden des neuen Raums. Mit ihm geht Lio um die Figuren herum, die dort stehen, ohne ihn gerade an seinen Platz. */
  floor?: { walkable: Room["walkable"]; frame: RoomFrame };
  /** Wo die anderen Figuren beider Räume stehen. Die Kamera und Lio weichen ihnen aus. */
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

/** Der Flügel geht auf, wenn Lio nach `detour` Sekunden vor ihm steht. */
const opening = (t: number, detour: number) => ease((t - detour) / DOOR_SEC);

/**
 * Die Fahrt, solange ihr Weg noch gesucht wird: Bis `until` steht die Kamera ohnehin, und Lio geht erst zur Tür. Bis dahin ist sie
 * Bild für Bild dieselbe wie mit dem fertigen Weg, die Zeiten danach sind nur Platzhalter.
 */
export function pendingPlan(ends: TransitEnds): { plan: TransitPlan; until: number } {
  const { viewFrom: { position, target, fov } } = ends, walk = walkThrough(ends, axisOf(ends).axis, 0), until = walk.detour + CAMERA_WAIT, end = until + CAMERA_SEC;
  const plan = { duration: end + 0.1, thresholdAt: end, outDoor: end, leaves: end, ahead: !walk.wait, door: (t: number) => opening(t, walk.detour), walker: walk.walker, camera: () => ({ position: position.clone(), target: target.clone(), fov }) };
  return { plan, until };
}

/** Ruhigster Weg, der überall Abstand hält, in einem Zug gesucht. Im Spiel verteilt `reroute.ts` die Schritte auf mehrere Bilder. */
export function planTransit(ends: TransitEnds): TransitPlan {
  const steps = planSteps(ends);
  for (;;) { const { done, value } = steps.next(); if (done) return value; }
}

/** Dieselbe Suche in Schritten von je einem Abschnitt. Jeder meldet, wie viele Punkte er angesehen hat. Bleibt der Weg der Kamera zu nah, versucht die Spielfigur die andere Seite der Tür. */
export function* planSteps(ends: TransitEnds): Generator<number, TransitPlan> {
  const own = yield* planAside(ends, 0);
  if (own.trouble === 0 || !own.other) return own.plan;
  const other = yield* planAside(ends, 1);
  return other.trouble < own.trouble ? other.plan : own.plan;
}

function* planAside(ends: TransitEnds, spot: 0 | 1): Generator<number, { plan: TransitPlan; trouble: number; /** Auf der anderen Seite der Tür wäre auch Platz zum Warten. */ other: boolean }> {
  const { viewFrom, viewTo } = ends, way = axisOf(ends), { inward, axis } = way, { along, first, second } = axis;
  const walk = walkThrough(ends, axis, spot), cameraStart = walk.detour + CAMERA_WAIT, cameraEnd = cameraStart + CAMERA_SEC;

  const straight = { yaw: Math.atan2(along.x, along.z), pitch: 0 }, [start, stop] = [heading(viewFrom), heading(viewTo)], turnOf = ({ yaw }: { yaw: number }) => wrap(straight.yaw - yaw);
  const route = yield* findRoute(ends, way, walk, { cameraStart, startTurn: turnOf(start), stopTurn: turnOf(stop) });
  /** Blick auf der Anfahrt oder der Ausfahrt: 0 Standardansicht, 1 geradeaus durch die Tür. `left`: Sekunden bis zur geraden Strecke oder seit ihr */
  const straightness = (sec: number, hall: boolean, left: number) => 1 - glide(left / sec / (!hall ? 1 : inward && Math.abs(turnOf(stop)) > FAR ? HALL_TURN.far : HALL_TURN.near));
  const { near, far, enter, speed, throughSec } = route, inDoor = cameraStart + near.sec, outDoor = inDoor + throughSec;

  const eye = (t: number) => (t < inDoor ? near.at(t - cameraStart) : t < outDoor ? enter.clone().addScaledVector(along, (t - inDoor) * speed) : far.at(t - outDoor));

  const lio = walk.follow(eye, outDoor - throughSec / 2, cameraEnd);
  const plan: TransitPlan = {
    duration: Math.max(lio.end, cameraEnd) + 0.1,
    outDoor, leaves: lio.leaves, ahead: !walk.wait, thresholdAt: inDoor + first.clone().lerp(second, 0.5).sub(enter).dot(along) / speed,
    // Auf geht sie erst, wenn Lio kommt, zu erst, wenn die Kamera durch ist.
    door: (t) => Math.min(opening(t, walk.detour), 1 - ease((t - (cameraEnd - DOOR_SEC)) / DOOR_SEC)),
    walker: lio.walker,
    camera(t) {
      const position = eye(t), before = t < inDoor, other = before ? start : stop;
      const k = before ? straightness(near.sec, !inward, inDoor - t) : straightness(far.sec, inward, t - outDoor);
      const yaw = other.yaw + turnOf(other) * k, pitch = MathUtils.lerp(other.pitch, straight.pitch, k), share = glide((t - cameraStart) / CAMERA_SEC);
      const target = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(MathUtils.lerp(start.reach, stop.reach, share)).add(position);
      return { position, target, fov: MathUtils.lerp(viewFrom.fov, viewTo.fov, share) };
    },
  };
  return { plan, trouble: route.trouble, other: walk.other };
}

/** So lange kehrt eine vom Spieler gedrehte Kamera auf die Standardansicht zurück. Die Fahrt selbst beginnt erst danach. */
export const HOME_SEC = 0.7;

/** Bild der Fahrt nach `t` Sekunden, wenn die Kamera beim Klick auf die Tür nicht auf der Standardansicht stand, sondern bei `loose`. */
export function homeward(loose: CameraGoal | undefined, goal: CameraGoal, t: number): CameraGoal {
  const k = 1 - MathUtils.smoothstep(t, 0, HOME_SEC);
  if (!loose || k === 0) return goal;
  return { position: goal.position.clone().lerp(loose.position, k), target: goal.target.clone().lerp(loose.target, k), fov: goal.fov };
}
