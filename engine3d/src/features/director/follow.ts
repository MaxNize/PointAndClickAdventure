// Folgekamera: die Standardansicht des Raums, die Lios Körper folgt, dazu Drehen und Zoomen durch den Spieler. Reine
// Rechnung. In Ruhe steht sie auf den Punkt genau auf der Standardansicht.
import { MathUtils, Vector3 } from "three";
import { METERS_PER_UNIT, type RoomFrame } from "../../world/roomFrame.ts";
import { annexAt } from "../../world/roomShape.ts";
import { FOLLOW_SEC, viewAt, type StandardView, type Viewed } from "../../world/standardView.ts";
import { standardGoal, type CameraGoal } from "../../world/viewCamera.ts";
import { createNearView, type NearGoal, type NearNow } from "./nearView.ts";

/** Grenzen für den Spieler: Drehung in Grad (seitlich, nach unten, nach oben), Abstand als Faktor. Seitlich 18 statt 20
 *  Grad: In der Galerie stünde die Kamera sonst in der Seitenwand. */
export const LIMITS = { yaw: 18, down: -4, up: 14, near: 0.5, far: 1.08 } as const;
/** Ohne Maus und Tasten kehrt die Kamera nach so vielen Sekunden zurück. */
export const REST_SEC = 3;
/** Zeitkonstante für Drehen und Zoomen (s) */
const HAND_SEC = 0.09, RETURN_SEC = 0.32;
/** Unter einem halben Millimeter und 0,005° zählt es als angekommen. */
const DONE = 5e-4;
/** Höhe an Lio, auf die das Heranzoomen zielt (m) */
const CHEST = 1.15;

/** Weiter zur Seite kommt die Kamera durch Drehen und Heranzoomen nicht (m), sonst führe sie bei Lio an der Wand in die Wand. */
const ASIDE = 3.3;
/** Tiefer sinkt sie nicht (m über Raumnull): über Geländer und Kisten hinweg. */
const LOWEST = 1.25;

/** Drehung in Grad und Abstand als Faktor, `0, 0, 1` ist die Standardansicht. */
export type Turn = { yaw: number; pitch: number; zoom: number };
export const REST: Turn = { yaw: 0, pitch: 0, zoom: 1 };

/** Dreht und zoomt eine Ansicht um ihren Blickpunkt. Beim Heranzoomen wandert der auf `focus` zu. */
export function turned(goal: CameraGoal, { yaw, pitch, zoom }: Turn, focus: Vector3): CameraGoal {
  if (yaw === 0 && pitch === 0 && zoom === 1) return goal;
  const off = goal.position.clone().sub(goal.target), reach = off.length();
  const a = Math.atan2(off.x, off.z) + yaw * MathUtils.DEG2RAD, b = Math.asin(off.y / reach) + pitch * MathUtils.DEG2RAD;
  const target = goal.target.clone().lerp(focus, zoom < 1 ? (0.8 * (1 - zoom)) / (1 - LIMITS.near) : 0);
  const right = new Vector3(off.z, 0, -off.x).normalize(), aside = target.clone().sub(goal.target).dot(right);
  const ahead = off.clone().setY(0).normalize(), deeper = goal.target.clone().sub(target).dot(ahead);
  // Nach hinten wandert der Blickpunkt nicht mit, sonst führe die Kamera in der Galerie in Kolben und die Statuen.
  target.addScaledVector(ahead, Math.max(0, deeper));
  const most = Math.max(0, ASIDE - reach * zoom * Math.sin(LIMITS.yaw * MathUtils.DEG2RAD));
  target.addScaledVector(right, MathUtils.clamp(aside, -most, most) - aside);
  const position = new Vector3(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)).multiplyScalar(reach * zoom).add(target);
  position.y = Math.max(position.y, LOWEST);
  return { position, target, fov: goal.fov };
}

/** `world`: nur nötig, wenn der Raum einen Anbau hat. Steht Lio darin, gelten dessen Ansicht und Drehgrenze statt `view`. */
export type FollowRoom = { frame: RoomFrame; view: StandardView; world?: Viewed };

export function createFollowCamera() {
  let base: CameraGoal | undefined, idle = Infinity, place: string | undefined, yawLimit: number = LIMITS.yaw;
  const turn: Turn = { ...REST }, wish: Turn = { ...REST }, focus = new Vector3();
  const near = createNearView(), aim = new Vector3();
  const slide = (dt: number, sec: number) => 1 - Math.exp(-dt / sec);
  /** In den Anbau `inside` oder zurück in den Raum. Eine nahe Ansicht gibt es nur im Raum. */
  const crossTo = (inside: string | undefined, world: Viewed | undefined) => {
    place = inside;
    base = undefined;
    if (inside !== undefined) near.snap();
    yawLimit = (inside === undefined ? undefined : world!.annex![inside]!.yaw) ?? LIMITS.yaw;
    for (const t of [wish, turn]) t.yaw = MathUtils.clamp(t.yaw, -yawLimit, yawLimit);
  };
  /** Bild vor der Drehung des Spielers und der Punkt, auf den er beim Heranzoomen zielt: in der nahen Ansicht deren Mitte */
  const seenAt = (dt: number, standard: CameraGoal, now: NearNow | undefined): [CameraGoal, Vector3] => {
    const { goal: { position, target, fov }, share, spot } = near.update(dt, standard, now);
    return [{ position: position.clone(), target: target.clone(), fov }, spot ? aim.lerpVectors(focus, spot, share) : focus];
  };
  return {
    turn: turn as Readonly<Turn>,
    /** Ansicht ohne die Drehung des Spielers */
    get base() { return base; },
    /** Nahe Ansicht des Raums, siehe nearView.ts */
    near: near as Pick<typeof near, "name" | "wanted">,
    /** Der Spieler dreht oder zoomt, Änderung in Grad und als Faktor. */
    steer({ yaw = 0, pitch = 0, zoom = 1 }: Partial<Turn>) {
      wish.yaw = MathUtils.clamp(wish.yaw + yaw, -yawLimit, yawLimit);
      wish.pitch = MathUtils.clamp(wish.pitch + pitch, LIMITS.down, LIMITS.up);
      wish.zoom = MathUtils.clamp(wish.zoom * zoom, LIMITS.near, LIMITS.far);
      idle = 0;
    },
    /** Der Spieler tut etwas, die gedrehte Ansicht bleibt. */
    touch() { idle = 0; },
    /** Sofort zurück, ohne Übergang, auf die nahe Ansicht `to` oder ohne sie auf die Standardansicht */
    snap(to?: NearGoal) { near.snap(to); base = undefined; Object.assign(turn, REST); Object.assign(wish, REST); },
    /** `body`: Fußpunkt von Lios Körper in der Welt, nicht der des Kerns, der 18 cm voraus ist. `now`: Welche nahe Ansicht gelten soll, ohne Angabe bleibt es, wie es ist. */
    update(dt: number, { frame, view, world }: FollowRoom, body: Vector3, now?: NearNow): CameraGoal {
      const at = frame.toPlan(body), inside = annexAt(world?.annex, at), goal = standardGoal(frame, inside === undefined ? view : viewAt(world!, at), at);
      // Zwischen Raum und Anbau liegt eine Wand: Hier gleitet nichts, die Ansicht wechselt mit einem Schnitt.
      if (inside !== place) crossTo(inside, world);
      if (!base) base = goal;
      else {
        const k = slide(dt, FOLLOW_SEC / 2);
        for (const p of ["position", "target"] as const) { base[p].lerp(goal[p], k); if (base[p].distanceTo(goal[p]) < DONE) base[p].copy(goal[p]); }
        base.fov = goal.fov;
      }
      idle += dt;
      if (idle > REST_SEC) Object.assign(wish, REST);
      const k = slide(dt, idle > REST_SEC ? RETURN_SEC : HAND_SEC);
      for (const p of ["yaw", "pitch", "zoom"] as const) {
        turn[p] = MathUtils.lerp(turn[p], wish[p], k);
        if (Math.abs(turn[p] - wish[p]) < (p === "zoom" ? DONE / 10 : 0.005)) turn[p] = wish[p];
      }
      // Beim Zoomen zählt Lios Lage, geglättet, damit das Bild nicht mit ihm federt.
      focus.lerp(body.clone().setY(body.y + CHEST), focus.lengthSq() ? slide(dt, FOLLOW_SEC / 2) : 1);
      const [seen, centre] = seenAt(dt, base, inside === undefined ? now : undefined);
      return turned(seen, turn, centre);
    },
  };
}
export type FollowCamera = ReturnType<typeof createFollowCamera>;

/**
 * Steht die Kamera in einer Wand oder näher als 25 cm davor? Wände, hinter denen schon die Standardansicht steht, zeichnet
 * niemand von außen, sie zählen nicht (grundriss.md, „Verdeckende Wände“). Weiter als die Wandstärke draußen ist frei.
 */
export function inWall(frame: RoomFrame, view: StandardView, p: Vector3): boolean {
  const gap = (e: RoomFrame["edges"][number], [x, y]: readonly [number, number]) => ((e.d - e.nx * x - e.ny * y) / Math.hypot(e.nx, e.ny)) * METERS_PER_UNIT;
  const home = [view.position[0] / METERS_PER_UNIT, view.position[2] / METERS_PER_UNIT] as const, at = frame.toPlan(p);
  const nearest = frame.edges.reduce((a, b) => (gap(b, at) < gap(a, at) ? b : a)), g = gap(nearest, at);
  return g < 0.25 && g > -0.4 && gap(nearest, home) > 0;
}
