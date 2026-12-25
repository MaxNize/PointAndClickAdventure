// Durchgang durch die Tür ohne Schnitt. Der Kern steht schon im neuen Raum, die Darstellung hält
// seine Uhr an und holt den Weg nach. Sprechblasen und Eingaben warten, bis `hold` frei ist. features/director verfeinert die Fahrt.
import { Vector3, type PerspectiveCamera } from "three";
import { findPath } from "@engine/core/pathfinding/findPath.ts";
import type { EventBus } from "@engine/core/runtime/events.ts";
import type { Point } from "@engine/core/schema/index.ts";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import type { RuntimeHost } from "../app/runtimeHost.ts";
import type { Actors } from "./actors.ts";
import type { SceneEvents } from "./context.ts";
import { yawTo } from "./follow.ts";
import { doorBetween } from "./doors.ts";
import type { Stage, StageRoom } from "./stage.ts";
import { floorPath, homeward, planTransit, type TransitPlan } from "./transitPath.ts";
import { applyFov, arrivalGoal, lifted, standardGoal, type CameraGoal, type ViewCamera } from "./viewCamera.ts";

export type Transit = {
  readonly active: boolean;
  /** Lio steht vor der Tür, der Raum dahinter lädt noch. Der Flügel bleibt zu. */
  readonly waiting: boolean;
  start(from: string, to: string): void;
  /** Klick während der Fahrt: doppeltes Tempo bis zum Ende */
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
  /** Bricht vor der Schwelle ab: Die Tür ist zu, zu sehen ist nur der alte Raum. Den Wechsel übernimmt ein anderer. */
  drop(): void;
};

export type TransitDeps = { host: RuntimeHost; stage: Stage; actors: Actors; camera: PerspectiveCamera; view: ViewCamera; events: EventBus<SceneEvents>; /** Lässt sich der Raum schon zeigen (warmup.ts)? */ ready(room: string): boolean };

/** Lios Weg bis vor die Tür. Aus einem Gespräch heraus („Bringen Sie mich zur Bühne!“) kann er überall im Raum stehen. */
function approach({ def, world, frame }: StageRoom, asset: string, position: Vector3): Vector3[] {
  const hotspot = Object.keys(world.doors).find((h) => world.doors[h]!.asset === asset)!, { x, y } = def.hotspots![hotspot]!.walkTo, here = frame.toPlan(position);
  const found = findPath(def.walkable, here, [x, y]);
  // Steht er knapp außerhalb der begehbaren Fläche, geht er gerade zur Tür.
  return [position.clone(), ...floorPath(frame, found.ok ? found.path : [here, [x, y]]).slice(1)];
}

/** Wo die sichtbaren Figuren eines Raums gerade stehen */
const figuresIn = ({ id, def }: StageRoom, actors: Actors) =>
  (def.characters ?? []).map((c) => actors.view(`figur-${c.character}`, id)).filter((v) => v?.root.visible).map((v) => v!.root.position.clone());

/** So lange (s) nach dem Start zählt noch, wer sich hinstellt: Eine Szene im neuen Raum rückt ihre Figuren erst ein Bild später an den Anfang. */
const SETTLED = 0.3;
/** Neuer Weg, falls eine Figur jetzt woanders steht als beim letzten Mal */
function replanned(way: Parameters<typeof planTransit>[0], figures: Vector3[]): TransitPlan | undefined {
  const before = way.figures ?? [];
  if (figures.length === before.length && figures.every((f, i) => f.distanceTo(before[i]!) < 0.05)) return undefined;
  way.figures = figures;
  return planTransit(way);
}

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
  let run: { from: string; to: string; door: string; plan: TransitPlan; /** Weg, falls inzwischen jemand anders steht */ again(now: { plan: TransitPlan; t: number }): TransitPlan; loose: CameraGoal | undefined; t: number; speed: number; passed: boolean; /** Beide Räume sind zu sehen */ open: boolean; release(): void } | undefined;
  const player = actors.view(PLAYER)!;

  /** Wer in beiden Räumen steht (Kolben), ist nur in dem zu sehen, in dem die Kamera ist. Sonst stünde sie durch die Tür zweimal im Bild. */
  const hideTwins = (here: string, there: string) => {
    for (const { character } of stage.room(here).def.characters ?? []) {
      const twin = actors.view(`figur-${character}`, there);
      if (twin && actors.view(`figur-${character}`, here)?.root.visible) twin.root.visible = false;
    }
  };

  const finish = () => {
    const { to, from, door, release } = run!;
    run = undefined;
    stage.setDoor(door, 0);
    stage.show([to]);
    actors.refresh();
    actors.reset(to, { player: "walked" });
    events.emit("transit", { phase: "end", from, to });
    release();
  };

  return {
    get active() { return run !== undefined; },
    get waiting() { return run?.open === false; },
    get before() { return run?.passed === false ? run.from : undefined; },
    start(from, to) {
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
      const figures = () => [old, next].flatMap((r) => figuresIn(r, actors)), way: Parameters<typeof planTransit>[0] = {
        door, from, viewTo, viewFrom,
        approach: approach(old, door.asset, player.root.position), end: next.frame.toWorld([state.player.x, state.player.y]),
        hall: stage.room(door.back).frame, figures: figures(), posts: [old, next].flatMap(gripsIn),
      };
      run?.release();
      run = { from, to, door: door.asset, plan: planTransit(way), again: ({ plan, t }) => (t < SETTLED ? replanned(way, figures()) : undefined) ?? plan, loose, t: 0, speed: 1, passed: false, open: ready(to), release: host.hold("transit") };
      if (!run.open) { stage.show([from]); actors.refresh(); }
      view.snap(lifted(standardGoal(next.frame, next.view, at), camera.aspect));
      player.lookAt(undefined);
      events.emit("transit", { phase: "start", from, to });
    },
    hurry() { if (run) run.speed = 2; },
    update(dt) {
      if (!run) return;
      const { from, to, door } = run, plan = (run.plan = run.again(run));
      if (!run.open && ready(to)) { run.open = true; stage.show([from, to]); actors.refresh(); }
      const next = run.t + dt * run.speed, held = !run.open && plan.door(next) > 0;
      if (!held) run.t = next;
      const { t } = run, { position, direction, ...walk } = plan.walker(t), moving = walk.moving && !held;
      player.place({ position, yaw: yawTo(direction.x, direction.z), moving });
      player.setActivity(moving ? "walk" : "idle");
      stage.setDoor(door, plan.door(t));
      if (!run.passed && t >= plan.thresholdAt) {
        run.passed = true;
        stage.setActive(to);
        actors.refresh();
        events.emit("transit", { phase: "threshold", from, to });
      }
      hideTwins(run.passed ? to : from, run.passed ? from : to);
      if (t >= plan.duration) finish();
    },
    finish() { if (run) finish(); },
    drop() {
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
      const { position, target, fov } = homeward(run.loose, run.plan.camera(run.t), run.t);
      camera.position.copy(position);
      camera.lookAt(target);
      applyFov(camera, fov);
    },
  };
}
