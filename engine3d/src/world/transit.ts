// Durchgang durch die Tür ohne Schnitt. Der Kern steht schon im neuen Raum, die Darstellung hält
// seine Uhr an und holt den Weg nach. Sprechblasen und Eingaben warten, bis `hold` frei ist. features/director verfeinert die Fahrt.
import { Vector3, type PerspectiveCamera } from "three";
import type { EventBus } from "@engine/core/runtime/events.ts";
import type { Point } from "@engine/core/schema/index.ts";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { Actors } from "./actors.ts";
import type { SceneEvents } from "./context.ts";
import { yawTo } from "./follow.ts";
import { doorBetween } from "./doors.ts";
import { approach, walkTo } from "./doorWait.ts";
import type { Stage, StageRoom } from "./stage.ts";
import { createRoute, type Route } from "./reroute.ts";
import { hurried } from "./rideCalm.ts";
import { homeward } from "./transitPath.ts";
import { applyFov, arrivalGoal, lifted, standardGoal, type CameraGoal, type ViewCamera } from "./viewCamera.ts";

export type Transit = {
  readonly active: boolean;
  /** Der Raum dahinter lädt noch. Vor einer Tür läuft im alten Raum alles weiter, `transit` meldet sich erst mit der Fahrt. */
  readonly waiting: boolean;
  start(from: string, to: string): void;
  /** Klick während der Fahrt: doppeltes Tempo bis zum Ende, auch die Zeit für den ruhigen Blick entfällt */
  hurry(): void;
  /** Vor den Akteuren aufrufen: Lio, Tür, Raumwechsel */
  update(dtSec: number): void;
  /** Sofort ans Ende, etwa weil schon der nächste Wechsel beginnt */
  finish(): void;
  /** Nach der Folgekamera aufrufen */
  applyCamera(): void;
};

export type DoorRide = Transit & {
  /** Der Raum, in dem man noch steht, solange die Schwelle nicht erreicht ist */
  readonly before: string | undefined;
  /** So lange (s) fährt die Kamera noch, `undefined`, solange sie nicht fährt */
  readonly left: number | undefined;
  /** Bricht vor der Schwelle ab: Die Tür ist zu, zu sehen ist nur der alte Raum. Den Wechsel übernimmt ein anderer. */
  drop(): void;
};

export type TransitDeps = { host: RuntimeHost; stage: Stage; actors: Actors; camera: PerspectiveCamera; view: ViewCamera; events: EventBus<SceneEvents>; /** Lässt sich der Raum schon zeigen (warmup.ts)? */ ready(room: string): boolean };


/** Wo man in einem Raum anpackt. Schmale Dinge in Augenhöhe, denen die Kamera ausweicht wie den Figuren. */
const gripsIn = ({ world, node }: StageRoom) =>
  Object.values(world.hotspots).flatMap(({ grip }) => { const o = grip && node(grip); if (!o) return []; o.updateWorldMatrix(true, false); return [o.getWorldPosition(new Vector3())]; });

/** Wo die Kamera beim Klick auf die Tür wirklich steht. Aus einer Einstellung (Dialog) heraus wird stattdessen geschnitten. */
function looseView(camera: PerspectiveCamera, base: CameraGoal): CameraGoal | undefined {
  if (camera.userData.shot !== undefined) return undefined;
  const position = camera.position.clone(), reach = position.distanceTo(base.target);
  return { position, target: camera.getWorldDirection(new Vector3()).multiplyScalar(reach).add(position), fov: base.fov };
}

export function createTransit({ host, stage, actors, camera, view, events, ready }: TransitDeps): DoorRide {
  let run: { from: string; to: string; door: string; route: Route; loose: CameraGoal | undefined; t: number; /** Es wurde geklickt, die Fahrt läuft doppelt so schnell. */ fast: boolean; passed: boolean; release(): void } | undefined;
  let wait: { from: string; to: string; speed: number; walk(dtSec: number): void; release(): void } | undefined;
  const player = actors.view(PLAYER)!;

  /** Wer in beiden Räumen steht (Kolben), ist nur in dem zu sehen, in dem die Kamera ist. Sonst stünde sie durch die Tür zweimal im Bild. */
  const hideTwins = (here: string, there: string) => {
    for (const { character } of stage.room(here).def.characters ?? []) {
      const twin = actors.view(`figur-${character}`, there);
      if (twin && actors.view(`figur-${character}`, here)?.root.visible) twin.root.visible = false;
    }
  };

  const cross = () => {
    const { from, to } = run!;
    run!.passed = true;
    stage.setActive(to);
    actors.refresh();
    events.emit("transit", { phase: "threshold", from, to });
  };
  const finish = () => {
    if (!run!.passed) cross();
    const { to, from, door, release } = run!;
    run = undefined;
    stage.setDoor(door, 0);
    stage.show([to]);
    actors.refresh();
    actors.reset(to, { player: "walked" });
    events.emit("transit", { phase: "end", from, to });
    release();
  };

  /** Es geht schon weiter, und der Raum dahinter lädt noch: Die Fahrt endet, und die Figur steht, wo sie hinführte. Der Kern nennt bereits den Platz im übernächsten Raum. */
  const land = () => {
    run!.route.check(run!.t, Infinity); // Ihr Ziel steht erst fest, wenn der Weg gefunden ist.
    const { plan } = run!.route, { position, direction } = plan.walker(plan.duration);
    finish();
    player.place({ position, yaw: yawTo(direction.x, direction.z) }, { snap: true });
  };

  /** Der neue Raum ist bereit, die Fahrt beginnt dort, wo die Figur gerade steht. */
  const ride = (from: string, to: string, speed: number, release: () => void) => {
    const { state } = host.runtime, [old, next] = [stage.room(from), stage.room(to)];
    stage.sync(state, { snap: true, room: to });
    actors.reset(to);
    // Erst beide Räume zeigen: Sonst gelten die Figuren im neuen als unsichtbar, die Kamera wiche ihnen nicht aus.
    stage.show([from, to]);
    actors.refresh();
    const at: Point = [state.player.x, state.player.y], viewTo = lifted(arrivalGoal(next.frame, next.view, next.world, at), camera.aspect);
    const door = doorBetween(stage.worlds, from, to);
    if (!door) throw new Error(`transit.door-missing: Zwischen „${from}“ und „${to}“ gibt es keine Tür`);
    const viewFrom = lifted(standardGoal(old.frame, old.view, old.frame.toPlan(player.root.position)), camera.aspect), loose = looseView(camera, viewFrom);
    const route = createRoute({
      door, from, viewTo, viewFrom,
      approach: approach(old, door.asset, player.root.position, actors), floor: { walkable: next.def.walkable, frame: next.frame }, end: next.frame.toWorld([state.player.x, state.player.y]),
      hall: stage.room(door.back).frame, posts: [old, next].flatMap(gripsIn),
    }, [old, next], actors, state.cutscenes);
    run?.release();
    run = { from, to, door: door.asset, route, loose, t: 0, fast: speed > 1, passed: false, release };
    view.snap(lifted(standardGoal(next.frame, next.view, at), camera.aspect));
    player.lookAt(undefined);
    events.emit("transit", { phase: "start", from, to });
  };
  /** Sekunden der Fahrt je Sekunde */
  const pace = ({ fast, route }: NonNullable<typeof run>) => (fast ? hurried(route.plan) : 1);
  const go = () => { const { from, to, speed, release } = wait!; wait = undefined; ride(from, to, speed, release); };

  return {
    get active() { return run !== undefined || wait !== undefined; },
    get waiting() { return wait !== undefined; },
    get before() { return wait?.from ?? (run?.passed === false ? run.from : undefined); },
    get left() { return run && (run.route.plan.duration - run.t) / pace(run); },
    start(from, to) {
      const release = host.hold("transit"), door = doorBetween(stage.worlds, from, to);
      wait?.release();
      wait = undefined;
      if (!door || ready(to)) { ride(from, to, 1, release); return; }
      if (run) land(); // Sonst führten Fahrt und Warten dieselbe Figur.
      wait = { from, to, speed: 1, release, walk: walkTo(player, approach(stage.room(from), door.asset, player.root.position, actors)) };
    },
    hurry() { if (run) run.fast = true; if (wait) wait.speed = 2; },
    update(dt) {
      if (wait) { if (ready(wait.to)) go(); else wait.walk(dt * wait.speed); }
      if (!run) return;
      const { from, to, door, route } = run, t = run.t + dt * pace(run);
      route.check(run.t, t);
      run.t = t;
      const { plan } = route, { position, direction, moving } = plan.walker(t);
      player.place({ position, yaw: yawTo(direction.x, direction.z), moving });
      player.setActivity(moving ? "walk" : "idle");
      stage.setDoor(door, plan.door(t));
      if (!run.passed && t >= plan.thresholdAt) cross();
      hideTwins(run.passed ? to : from, run.passed ? from : to);
      if (t >= plan.duration) finish();
    },
    finish() { if (wait && ready(wait.to)) go(); if (run) finish(); },
    drop() {
      wait?.release();
      wait = undefined;
      if (!run) return;
      const { from, door, release } = run;
      run = undefined;
      stage.setDoor(door, 0);
      stage.show([from]);
      actors.refresh();
      release();
    },
    applyCamera() {
      if (!run) return;
      const { position, target, fov } = homeward(run.loose, run.route.plan.camera(run.t), run.t);
      camera.position.copy(position);
      camera.lookAt(target);
      applyFov(camera, fov);
    },
  };
}
