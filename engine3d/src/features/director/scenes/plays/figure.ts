// Führt den Körper einer Figur (`figure`, FA-E-41), auch neben dem Boden zum Laufen. Wo sie wirklich steht, weiß allein der Spielkern:
// Nach der Szene geht sie dorthin zurück. Alle Einträge einer Figur laufen hier zusammen, damit immer genau einer gilt.
import { MathUtils, Vector3 } from "three";
import { actorActivity, PLAYER } from "@engine/core/runtime/runtime.ts";
import type { ActorActivity } from "@engine/core/runtime/activity.ts";
import type { GameState } from "@engine/core/runtime/state.ts";
import type { ActorPose, ActorView } from "../../../../world/actorTypes.ts";
import { APART, yawTo } from "../../../../world/follow.ts";
import { METERS_PER_UNIT, type RoomFrame } from "../../../../world/roomFrame.ts";
import type { PlayOf } from "../../../../world/sceneSchema.ts";
import { curveNow, type Playing, type Since } from "./playing.ts";
import { activeOf, stepAt, type Step } from "./walk.ts";

/** Weiter weg (m) steht sie sofort dort. Im ersten Bild zählt nur, was einem gehenden Körper ohnehin auf seinen Weg fehlt, später auch ein Ruck (`APART`). */
const FIRST = 0.25;
/** So hoch (m) über dem Boden sieht man jemandem ins Gesicht */
const FACE = 1.4;
export const actorKey = (who: string) => (who === "player" ? PLAYER : `figur-${who}`);
/** So weit (m) hängt ihr Körper gerade hinter dem Kern zurück. Nach einer Wende aus dem Stand ist es fast ein halber Meter, mehr als `most` ist kein Gehen. */
const lagOf = ({ root, home }: ActorView, most = 0.75) => { const at = home?.().position; return at ? Math.min(most, Math.hypot(at.x - root.position.x, at.z - root.position.z)) : 0; };
const farFrom = ({ root: { position: p } }: ActorView, { position: q }: ActorPose) => Math.hypot(q.x - p.x, q.z - p.z);
export type FigureStage = { actor(key: string): ActorView | undefined; frame: RoomFrame; state: GameState };

export function createFigurePlay(who: string, plays: readonly PlayOf<"figure">[], { actor, frame, state }: FigureStage): Playing {
  const key = actorKey(who), goal = new Vector3();
  let sent: { kernel: ActorActivity; shown: ActorActivity } | undefined;
  /** Rückstand auf den Kern zu Beginn, soweit sie ihn noch nicht aufgeholt hat (m) */
  let slack = 0;
  /** Sah sie zu `faces`? Dann geht ihr Kopf nach der Szene wieder geradeaus. */
  let looks = false;
  /** Blick ohne Weg, solange die Szene läuft */
  let stood: number | undefined;
  const toWorld = (x: number, z: number, y = 0) => frame.toWorld([x / METERS_PER_UNIT, z / METERS_PER_UNIT], y);
  const setActivity = (body: ActorView, shown: ActorActivity, waits: boolean) => {
    // Der Kern meldet seine Bewegungen selbst an den Körper, etwa das Sprechen. Danach gilt wieder, was hier steht. Beim Raumwechsel setzt
    // ihn auch die Bühne zurück, ohne dass der Kern etwas meldet.
    const kernel = actorActivity(state, key);
    if (!waits && sent?.kernel === kernel && sent.shown === shown) return;
    sent = { kernel, shown };
    body.setActivity(shown);
  };
  /** Wie im Kern. Gilt mitten in der Szene ein anderer ihrer Plätze (FA-E-49), behält sie ihren Blick: Dorthin geht sie erst danach. */
  const standing = (body: ActorView) => {
    if (stood === undefined || key === PLAYER || state.figures.has(key)) stood = body.home?.().yaw ?? 0;
    return stood;
  };
  /** Wohin sie schaut: beim Gehen nach vorn, sonst zu `faces`, sonst wie auf ihrem Weg, ohne Weg wie im Kern */
  const poseOf = (body: ActorView, { at: [x, z, y], along, moving }: Step, faces: string | undefined): ActorPose => {
    const position = toWorld(x, z, y), other = faces === undefined || moving ? undefined : actor(actorKey(faces))?.root.position;
    if (other) return { position, moving, yaw: yawTo(other.x - position.x, other.z - position.z) };
    if (!along) return { position, moving, yaw: standing(body) };
    // Wer rückwärts wischt, hat den Weg im Rücken.
    const backwards = moving && body.backwards === true, way = backwards ? -1 : 1, ahead = toWorld(x + way * along[0], z + way * along[1]);
    return { position, moving, backwards, yaw: yawTo(ahead.x - position.x, ahead.z - position.z) };
  };
  /** Beim Gehen schaut sie nach vorn, die Drehung wartet. */
  const turned = ({ turn, mark }: PlayOf<"figure">, { moving }: Step, since: Since) => (turn && !moving ? (curveNow(turn, mark, since) ?? 0) * MathUtils.DEG2RAD : 0);
  const look = (body: ActorView, faces: string | undefined) => {
    const other = faces === undefined ? undefined : actor(actorKey(faces));
    if (other) body.lookAt(goal.copy(other.root.position).setY(other.root.position.y + FACE));
    looks ||= other !== undefined;
  };
  const release = (body: ActorView | undefined) => { if (looks) body?.lookAt(undefined); looks = false; };
  /** Ein Clip geht vor, dann das Gehen, sonst gilt der Kern, etwa beim Sprechen. */
  const activityOf = ({ clips = [] }: PlayOf<"figure">, { moving }: Step, t: number): ActorActivity => {
    const clip = clips.find(([, from, to]) => t >= from && t < to)?.[0], kernel = actorActivity(state, key);
    return clip ?? (moving ? "walk" : kernel === "walk" ? "idle" : kernel);
  };
  /** Vor dem ersten Bild, der Blick zählt erst ab dem ersten im fertigen Raum */
  const begin = (body: ActorView, waits: boolean) => {
    if (!sent) slack = lagOf(body);
    if (!sent || waits) stood = undefined;
  };
  return {
    update({ since, waits = false }) {
      const body = actor(key);
      if (!body) return;
      begin(body, waits);
      const apart = waits ? 0 : (sent ? APART : FIRST) + slack;
      // Der Anfangsort gilt vom ersten Bild an, auch wenn die Marke noch fehlt. Blick und Clips warten auf sie.
      // Während sie auf den Raum wartet, geht noch niemand.
      const play = waits ? plays[0]! : activeOf(plays, since), t = since(play.mark), step = stepAt(play, t ?? -1), faces = t === undefined ? undefined : play.faces, pose = poseOf(body, step, faces);
      pose.yaw += turned(play, step, since);
      body.place(pose, { snap: farFrom(body, pose) > apart, leads: true });
      slack = Math.min(slack, farFrom(body, pose));
      look(body, faces);
      setActivity(body, activityOf(play, step, t ?? -1), waits);
    },
    end({ cut, next }) {
      sent = undefined;
      const body = actor(key), home = body?.home?.();
      release(body);
      if (!body || !home || next?.plays?.some((p) => p.do === "figure" && p.who === who)) return;
      body.place(home, { snap: cut || farFrom(body, home) > APART });
      body.setActivity(actorActivity(state, key));
    },
  };
}
