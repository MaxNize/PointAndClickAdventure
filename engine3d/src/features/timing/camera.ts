// Ansichten eines Zeitspiels (FA-E-63). Der Weg aus der Totale wäre in wenigen Sekunden nicht ruhig, deshalb: Schnitt, dann langsam heran.
import { calmMotion } from "../../app/motion.ts";
import type { StageRoom } from "../../world/stage.ts";
import type { TimingView } from "../../world/timingSchema.ts";
import type { Claim, Desk, Shot } from "../director/desk.ts";
import { createGlide, poseOf, viewOf, type View } from "../director/scenes/glide.ts";
import { toWorld } from "../director/scenes/sceneRide.ts";

/** Über den Szenen (20): Eine, die noch läuft, hält ihr Bild darunter bereit. */
const RANK = 25;
type Way = Pick<TimingView, "view" | "wide" | "sec">;

/** Fahrt an die nahe Ansicht, `t` in Sekunden seit dem Schnitt */
export function approach(cameras: StageRoom["world"]["cameras"], { view, wide, sec }: Way, still = false): (t: number) => View {
  const { position, target, fov } = cameras[view]!, glide = createGlide(viewOf(position, target, wide));
  glide.go(0, () => viewOf(position, target, fov), still ? 0 : sec);
  return (t) => glide.viewAt(t);
}

export function createTimingCamera(desk: Desk, room: StageRoom) {
  let claim: Claim | undefined, near = false, clock = 0;
  const shot = (view: View, exposure: number): Shot => {
    const p = poseOf(view), goal = toWorld(room, p.target);
    return { position: toWorld(room, p.position), target: goal, focus: goal, fov: p.fov, exposure };
  };
  const take = () => (claim ??= desk.claim("zeitspiel", RANK));
  return {
    get near() { return near; },
    /** Bild für die Sätze vor der ersten Runde. Ohne Angabe bleibt das Bild, wie es ist. */
    talk({ talk }: TimingView) {
      if (claim || talk === undefined) return;
      take().cut(shot(viewOf(talk.position, talk.target, talk.fov), 1));
    },
    approach(spec: TimingView) {
      if (near) return;
      const way = approach(room.world.cameras, spec, calmMotion());
      near = true; clock = 0;
      take().cut(() => shot(way(clock), spec.exposure ?? 1));
    },
    home() { claim?.release(0); claim = undefined; near = false; },
    /** `playedSec`: vergangene Spielzeit, in der Pause steht die Fahrt */
    update(playedSec: number) { clock += playedSec; },
    /** Eine Türfahrt hat das Pult geräumt. */
    reset() { claim = undefined; near = false; },
  };
}
