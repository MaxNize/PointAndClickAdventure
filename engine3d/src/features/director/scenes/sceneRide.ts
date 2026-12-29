// Kamera, Belichtung und Balken der Szenen am Pult (FA-E-41): ein Platz über alle Szenen, die ohne Pause aufeinander folgen. Gerechnet wird
// in Metern des Raums wie in der Prüfung, erst das fertige Bild kommt in die Welt. Die Zeit ist die Uhr des Spielkerns.
import type { Vector3 } from "three";
import type { RoomPlan } from "../../../world/stageTypes.ts";
import { fromDoor } from "../../../world/rideCut.ts";
import { METERS_PER_UNIT } from "../../../world/roomFrame.ts";
import { curveAt } from "../../../world/sceneSchema.ts";
import { liftOf, type CameraGoal } from "../../../world/viewCamera.ts";
import { safeShot, type Claim, type Desk, type Frame, type Shot } from "../desk.ts";
import type { V3 } from "../track.ts";
import { backWay } from "./back.ts";
import { liveShots } from "./checkCalm.ts";
import { valueAt } from "./curve.ts";
import { shotStarts } from "./flow.ts";
import { createGlide, near, poseOf, viewOf, type Glide, type View } from "./glide.ts";
import { alike } from "./stills.ts";
import { compileShot, lengthOf } from "./track.ts";
import type { Part } from "./turns.ts";

type Look = "exposure" | "letterbox";
export type Place = Pick<RoomPlan, "frame" | "world">;
type Seat = { claim: Claim; glide: Glide; place: Place; part: Part; /** Uhr des Kerns, bei der die Kamera begann (ms) */ zero: number; /** letzte gezeigte Einstellung der Szene */ shown: number; /** Die Szene schloss an die vorige an, deren Bild stand noch. */ joined?: boolean; /** Die vorige wurde übersprungen: Was jetzt beginnt, schneidet. */ hard?: boolean; /** Wert, bis die Szene eine eigene Kurve dafür hat */ before: Record<Look, () => number>;
  /** Bild darunter, einmal je Bild gerechnet: Bei n Rückfahrten übereinander wären es sonst 3^n. */ base?: Frame | undefined;
  /** Was am Pult hängt */ picture(): Shot; /** Das Bild hat geworfen. */ broken?: boolean };
/** Was es braucht, um ein Bild der Szene zu rechnen */
type Staged = Pick<Seat, "place" | "part" | "before">;

/** Punkt in Metern des Raums, in der Welt */
export const toWorld = ({ frame }: Place, [x, y, z]: V3) => frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
const toRoom = ({ frame, world }: Place, v: Vector3): V3 => { const [x, y] = frame.toPlan(v); return [x * METERS_PER_UNIT, v.y - world.frame.position[1], y * METERS_PER_UNIT]; };
/** Bild der Welt als Ansicht in Metern des Raums */
export function viewIn(place: Place, { position, target, fov, blur = 0, focus }: Shot): View {
  const view = viewOf(toRoom(place, position), toRoom(place, target), fov, blur);
  return focus ? { ...view, sharp: Math.max(0.3, position.distanceTo(focus)) } : view;
}
/** Dieselbe Ansicht, ohne Sprung im Schwenkwinkel, wenn sie über die volle Drehung läuft */
function steady(at: (t: number) => View): (t: number) => View {
  let yaw: number | undefined;
  return (t) => { const v = at(t), kept = near(v, yaw ?? v.yaw); yaw = kept.yaw; return kept; };
}

/** Werte des Bildes, bevor eine Szene es übernimmt */
const PLAIN: Staged["before"] = { exposure: () => 1, letterbox: () => 0 };

export type SceneRide = {
  /** Eine Szene kommt ins Bild. `joins`: Sie schließt an die vorige an, deren Bild steht noch. Sonst wächst sie über das, was gerade zu sehen ist.
   *  `skipped`: Die vorige wurde übersprungen, dann schneidet die anschließende, statt hinzugleiten. */
  begin(part: Part, place: Place, joins: boolean, skipped?: boolean): void;
  /** Bild, mit dem die Szene bei „Bewegung verringern“ beginnt, bevor `begin` sie zeigt. Darauf endet der Raumwechsel davor. */
  first(part: Part, place: Place): Shot;
  /** Belichtung, mit der die Szene beginnt, bevor `begin` sie zeigt */
  opens(part: Part): number;
  /** Einstellungen, deren Beginn erreicht ist */
  update(): void;
  /** Endstand der Szene, auch wenn sie nicht so weit kam. Zurück kommt seine Belichtung. */
  rest(): number;
  /** Zurück zur Folgekamera, `cut` ohne Fahrt */
  release(cut: boolean): void;
  /** Das Pult hat den Platz schon geräumt. */
  reset(): void;
  readonly held: boolean;
  /** Belichtung der laufenden Szene */ readonly exposure: number;
  /** Das Bild der Szene ließ sich nicht rechnen, es steht. Der Grund ist schon gemeldet. */
  readonly broken: boolean;
};

/** `clock`: Uhr des Kerns (ms). `home`: Bild der Folgekamera. `calm`: „Bewegung verringern“, dann ist jeder Übergang ein Schnitt und jede Einstellung steht. `aspect`: Seitenverhältnis des Bildes. */
export function createSceneRide(desk: Desk, clock: () => number, home: () => CameraGoal, calm: () => boolean, aspect: () => number): SceneRide {
  let seat: Seat | undefined;
  const ridden = ({ zero }: Seat) => (clock() - zero) / 1000;
  const look = ({ part: { scene, anchors }, before }: Pick<Staged, "part" | "before">, name: Look, t: number): number => {
    const curve = scene.look?.[name];
    if (!curve) return before[name]();
    const { mark, keys } = curveAt(curve), from = anchors.timeOf(mark);
    return from === undefined || t < from ? before[name]() : valueAt(keys, t - from);
  };
  const shotOf = (s: Staged, view: View, t: number): Shot => {
    const { position, target, fov, blur } = poseOf(view), goal = toWorld(s.place, target);
    return { position: toWorld(s.place, position), target: goal, focus: goal, fov, blur, exposure: look(s, "exposure", t), letterbox: look(s, "letterbox", t) };
  };
  const under = (s: Seat, ahead = 0) => (ahead === 0 ? (s.base ??= s.claim.under()) : s.claim.under(ahead));
  /** Ein Fehler darin träfe die Bildschleife, nicht den Abspieler. */
  const safe = (of: () => Seat, shot: () => Shot) => safeShot(() => { const s = of(); s.base = undefined; const made = shot(); s.base = undefined; return made; }, home, (error) => {
    of().broken = true;
    console.error("Bild einer Szene abgebrochen, das Spiel läuft weiter:", error);
  });
  const compile = ({ part, place }: Staged, i: number) => {
    const shot = part.scene.shots[i]!, at = compileShot(shot, place, steady(() => viewIn(place, home())));
    // Wie am Ende der Türfahrt hebt sich im schmalen Fenster der Blick, sonst spränge er beim Übergang.
    return fromDoor(shot, place.world) ? (t: number) => { const v = at(t); return { ...v, pitch: v.pitch + liftOf(aspect(), v.fov) }; } : at;
  };

  /**
   * Bild einer Einstellung bei „Bewegung verringern“: ihr letzter Punkt. Zeigt er fast dasselbe wie `now`, was gerade zu sehen ist, bleibt das stehen.
   * Nur `standard` folgt weiter der Spielfigur. Alles steht schon beim Beginn fest: Später ist womöglich die nächste Szene dran.
   */
  const stillOf = (s: Staged, i: number, now: View): (() => View) => {
    const shot = s.part.scene.shots[i]!, at = compile(s, i), end = lengthOf(shot);
    return shot.path !== "standard" && alike(now, at(end)) ? () => now : () => at(end);
  };
  /** Einstellungen, deren Beginn `t` Sekunden nach dem der Szene erreicht ist */
  const due = ({ scene, anchors }: Part, t: number, wait: (i: number) => number) =>
    liveShots(shotStarts(scene, anchors.timeOf).map((start, i) => (start !== undefined && start + wait(i) <= t ? start : undefined)));

  /**
   * So lange (s) wartet mit „Bewegung verringern“ der Schnitt. Ein Gespräch, das an eine Szene anschließt, darf lange vor dem Ziel losgleiten:
   * Ein Schnitt zeigte es sofort, etwa die Hände, bevor sie etwas reichen. Bis zur Hälfte von `sec` überwiegt auch im Gleiten das alte Bild, so
   * lange bleibt es stehen. Sequenzen warten nicht: Dort zählen Belichtung und Wege ab denselben Zeiten.
   */
  const waits = ({ part: { scene }, joined, hard }: Seat, i: number) => (calm() && joined && !hard && i === 0 && scene.on === "dialog" ? (scene.shots[i]!.sec ?? 0) / 2 : 0);

  /** Letzter Wert einer Kurve, auch wenn die Szene nicht so weit kam */
  const endOf = ({ part: { scene }, before }: Staged, name: Look) => { const curve = scene.look?.[name]; return curve ? curveAt(curve).keys.at(-1)![1] : before[name](); };
  function join(s: Seat, part: Part, skipped: boolean): void {
    // Hatte die vorige Szene eine Kurve, bleibt deren Wert stehen, übersprungen der letzte.
    const kept = (name: Look) => { const own = s.part.scene.look?.[name], value = skipped ? endOf(s, name) : look(s, name, s.part.time()); return own ? () => value : s.before[name]; };
    s.before = { exposure: kept("exposure"), letterbox: kept("letterbox") };
    s.part = part;
    s.shown = -1;
    s.joined = true;
    s.hard = skipped;
  }
  function release(cut: boolean): void {
    if (!seat) return;
    const s = seat, { back } = s.part.scene, left = ridden(s), from = (t: number) => s.glide.viewAt(left + t);
    let sec = 0, picture = s.picture;
    try {
      if (!cut && !calm()) {
        const way = typeof back === "number" ? { sec: back, from } : backWay(from, viewIn(s.place, s.claim.goal()));
        ({ sec } = way);
        picture = safe(() => s, () => shotOf(s, way.from(ridden(s) - left), s.part.time()));
      }
    } finally {
      // Auch wenn die Rechnung wirft, wird der Platz frei. Klickt sich jemand mitten im Gleiten heraus, läuft das alte Bild unter der
      // Rückfahrt aus, statt stehen zu bleiben.
      s.claim.release(sec, picture);
      seat = undefined;
    }
  }
  return {
    release,
    get held() { return seat !== undefined; },
    get exposure() { return seat ? look(seat, "exposure", seat.part.time()) : 1; },
    get broken() { return seat?.broken ?? false; },
    begin(part, place, joins, skipped = false) {
      if (seat && joins) return join(seat, part, skipped);
      release(false); // Ende, Pause und neuer Beginn lagen in einem langen Bild
      // Was zuletzt zu sehen war, etwa die Rückfahrt von der vorigen Szene, bewegt sich weiter, während die Szene darüber wächst.
      const claim = desk.claim("szene", 20, { covers: () => s.glide.covered(ridden(s)) && s.shown >= 0 && s.part.scene.shots[s.shown]!.path !== "standard" }), zero = part.begin, now = () => (clock() - zero) / 1000;
      const s: Seat = {
        claim, place, part, zero, shown: -1, glide: createGlide(steady((t) => viewIn(place, under(s, t - now())))),
        before: { exposure: () => under(s).exposure, letterbox: () => under(s).letterbox },
        picture: safe(() => s, () => shotOf(s, s.glide.viewAt(ridden(s)), s.part.time())),
      };
      seat = s;
      claim.cut(s.picture);
    },
    opens: (part) => look({ part, before: PLAIN }, "exposure", part.time()),
    first(part, place) {
      const s: Staged = { part, place, before: PLAIN }, t = part.time(), now = viewIn(place, home()), shown = due(part, t, () => 0).at(-1);
      return shotOf(s, shown ? stillOf(s, shown.i, now)() : now, t);
    },
    update() {
      if (!seat) return;
      const s = seat, { scene, begin } = s.part, offset = (begin - s.zero) / 1000;
      for (const { i, start } of due(s.part, s.part.time(), (n) => waits(s, n))) {
        if (i <= s.shown) continue;
        const shot = scene.shots[i]!, still = calm(), cut = still || s.hard || shot.how === "schnitt";
        s.glide.go(offset + start, still ? stillOf(s, i, s.glide.viewAt(ridden(s))) : compile(s, i), cut ? 0 : shot.sec);
        s.shown = i;
      }
      s.hard = false;
    },
    rest() {
      if (!seat) return 1;
      const s = seat, { scene } = s.part, last = scene.shots.length - 1, at = compile(s, last), view = calm() ? stillOf(s, last, s.glide.viewAt(ridden(s))) : () => at(lengthOf(scene.shots[last]!));
      s.claim.cut(safe(() => s, () => ({ ...shotOf(s, view(), 0), exposure: endOf(s, "exposure"), letterbox: endOf(s, "letterbox") })));
      return endOf(s, "exposure");
    },
    reset() { seat = undefined; },
  };
}
