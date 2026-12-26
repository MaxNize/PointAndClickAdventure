// Durch das große Gemälde und zurück: Geht Lio über die Schwelle, fährt die Kamera mit, überholt ihn und dreht sich zu ihm um.
// Sie hängt an Lios Ort und Ziel, nicht an der Zwischensequenz: Auch wer drinnen auf Kolben klickt, läuft hinaus. Den Weg
// rechnet paintingPath.ts, hier stehen Anfang, Ende, Überspringen und „Bewegung verringern“.
import { MathUtils, Vector3 } from "three";
import type { Point } from "@engine/core/schema/index.ts";
import { calmMotion } from "../../app/motion.ts";
import type { WorldContext } from "../../world/context.ts";
import { METERS_PER_UNIT } from "../../world/roomFrame.ts";
import { annexAt, floorHeight } from "../../world/roomShape.ts";
import { goalAt, type CameraGoal } from "../../world/viewCamera.ts";
import { smooth, type Claim, type Desk } from "./desk.ts";
import { planPass, type Pass, type Way } from "./paintingPath.ts";
import type { SceneCamera } from "./scene.ts";

/** Zwischensequenzen, in denen Lio hindurchgeht (tools/content3d/eigene). Ihr `wait` am Ende dauert, bis die Kamera steht. */
export const SEQUENCE: Record<Way, string> = { in: "ins-bild", out: "aus-dem-bild" };
/** Ohne Sequenz beginnt die Fahrt, wenn Lio dorthin unterwegs und hier vorbei ist (Grundriss, y). */
const START: Record<Way, number> = { in: 260, out: -360 };
/** Der Körper kommt so viel später an als der Kern (s, src/world/follow.ts). */
const LAG = 0.11;
/** In den letzten Sekunden geht die Fahrt in die Folgekamera über, falls Lio woanders steht als gedacht. */
const SETTLE = 2;

type Ride = { claim: Claim; way: Way; t: number; pass: Pass; /** Unterschied zur Folgekamera am Ende */ off: { position: Vector3; target: Vector3 } };
export type PaintingContext = Pick<WorldContext, "host" | "stage">;

/** `follow`: Bild der Folgekamera, `now`: das zuletzt gezeigte Bild */
export function createPaintingCamera({ host, stage }: PaintingContext, desk: Desk, follow: () => CameraGoal, now: () => CameraGoal): SceneCamera {
  const { runtime } = host, { state, events } = runtime;
  let ride: Ride | undefined, inside = false, skipped = false;
  const here = (): Point => [state.player.x, state.player.y];
  const isIn = (p: Point) => annexAt(stage.active.world.annex, p) !== undefined;
  const stop = () => { ride?.claim.release(0); ride = undefined; inside = isIn(here()); };
  // Gedrückthalten überspringt die Sequenz (input/sequence.ts), die Kamera schneidet. Läuft Lio frei, bricht nichts ab: Zurück ginge es durch die Wand.
  const off = events.on("cutsceneEnded", ({ cutscene, skipped: jumped }) => {
    // Überspringen im letzten `wait` zählt für den Kern nicht als vorgespult, für die Kamera schon.
    if (Object.values(SEQUENCE).includes(cutscene) && (jumped || (ride && ride.pass.sec - ride.t > 0.5))) skipped = true;
  });

  /** Lios Weg ab jetzt: in der Sequenz alle ihre Schritte, sonst der Weg des Kerns */
  const route = (way: Way): Point[] => {
    const steps = state.cutscenes.includes(SEQUENCE[way]) ? runtime.content.cutscenes.get(SEQUENCE[way])?.steps : undefined;
    return [here(), ...(steps ? steps.flatMap((s): Point[] => (s.type === "walkTo" && s.x !== undefined && s.y !== undefined ? [[s.x, s.y]] : [])) : state.player.path)];
  };

  const start = (way: Way) => {
    const { frame, world } = stage.active, points = route(way), { content } = runtime, pace = content.characters.get(content.game!.player)!.def.speed;
    const local = (v: Vector3) => { const [x, y] = frame.toPlan(v); return new Vector3(x * METERS_PER_UNIT, v.y, y * METERS_PER_UNIT); };
    const inRoom = (g: CameraGoal): CameraGoal => ({ position: local(g.position), target: local(g.target), fov: g.fov });
    const inWorld = (v: Vector3) => frame.toWorld([v.x / METERS_PER_UNIT, v.z / METERS_PER_UNIT], v.y);
    const lio = (t: number) => {
      let left = Math.max(0, t - LAG) * pace, at = points[0]!;
      for (const next of points.slice(1)) {
        const d = Math.hypot(next[0] - at[0], next[1] - at[1]);
        if (d > left) { at = [at[0] + ((next[0] - at[0]) * left) / d, at[1] + ((next[1] - at[1]) * left) / d]; break; }
        at = next;
        left -= d;
      }
      return new Vector3(at[0] * METERS_PER_UNIT, floorHeight(world.frame.floor, at), at[1] * METERS_PER_UNIT);
    };
    /** Ansicht der neuen Seite, auch solange Lio noch auf der alten ist */
    const home = (p: Vector3) => { const y = p.z / METERS_PER_UNIT; return inRoom(goalAt(frame, world, [p.x / METERS_PER_UNIT, way === "in" ? Math.min(-1, y) : Math.max(1, y)])); };
    const planned = planPass({ way, from: inRoom(now()), lio, home });
    const pass: Pass = { ...planned, at: (t) => { const g = planned.at(t); return { position: inWorld(g.position), target: inWorld(g.target), fov: g.fov }; } };
    ride?.claim.release(0);
    const mine: Ride = { claim: desk.claim("gemaelde", 20), way, t: 0, pass, off: { position: new Vector3(), target: new Vector3() } };
    inside = way === "in";
    mine.claim.cut(() => {
      const g = pass.at(mine.t), k = smooth((mine.t - pass.sec + SETTLE) / SETTLE);
      if (k > 0 && isIn(here()) === inside) {
        // Der Blickpunkt der Fahrt liegt 5 m voraus, am Ende gilt die Richtung zu dem der Folgekamera.
        const rest = follow(), last = pass.at(pass.sec), reach = last.target.distanceTo(last.position);
        mine.off.position.copy(rest.position).sub(last.position);
        mine.off.target.copy(rest.target).sub(rest.position).setLength(reach).add(rest.position).sub(last.target);
      }
      return { position: g.position.addScaledVector(mine.off.position, k), target: g.target.addScaledVector(mine.off.target, k), fov: MathUtils.lerp(g.fov, follow().fov, k) };
    });
    ride = mine;
  };

  const heading = (): Way | undefined => {
    for (const way of ["in", "out"] as const) if (state.cutscenes.includes(SEQUENCE[way])) return way;
    const { path, y } = state.player, to = path.at(-1);
    if (!to || isIn(to) === inside) return undefined;
    const way = inside ? "out" : "in";
    return (way === "in" ? y < START.in : y > START.out) ? way : undefined;
  };

  return {
    update(dt) {
      if (!stage.active.world.annex) return;
      if (calmMotion()) {
        // Hier genügt der Schnitt der Folgekamera. Steht Lio am Ziel, gibt es in der Sequenz nichts mehr abzuwarten.
        if (ride) stop();
        inside = isIn(here());
        const way = heading(), end = way && route(way).at(-1);
        if (end && state.cutscenes.includes(SEQUENCE[way]) && Math.hypot(end[0] - state.player.x, end[1] - state.player.y) < 1) runtime.dispatch({ type: "skip" });
        return;
      }
      // Erst jetzt steht Lio am Ende der Sequenz, die Meldung kommt davor.
      if (skipped) { skipped = false; stop(); }
      if (ride && !host.held) {
        ride.t += dt;
        // Ist Lio inzwischen umgekehrt und wieder drüben, geht es gleich zurück statt mit einem Sprung.
        if (ride.t >= ride.pass.sec) { if (isIn(here()) !== inside) start(inside ? "out" : "in"); else { ride.claim.release(0); ride = undefined; } }
      }
      if (ride) return;
      const way = heading();
      if (way && (way === "in") !== inside) start(way);
      else if (!way && isIn(here()) !== inside && !state.player.path.length) inside = isIn(here());
    },
    reset() { ride = undefined; inside = isIn(here()); },
    dispose: off,
  };
}
