// Raumwechsel ohne Tür (world3d, `passages`): Blende über Schwarz oder Schnitt. Wie bei der Türfahrt steht der Kern schon im
// neuen Raum, und seine Uhr steht, bis die Darstellung nachgekommen ist. Zu sehen ist immer nur einer der beiden Räume, sie
// dürfen in der Welt also übereinander liegen. Ist der neue noch nicht vorgewärmt, bleibt es so lange schwarz, vor einem
// Schnitt steht so lange der alte.
import type { Quaternion, Vector3 } from "three";
import { PLAYER } from "@engine/core/runtime/runtime.ts";
import { calmMotion } from "../app/motion.ts";
import type { SceneEvents, ViewState } from "./context.ts";
import { SKIP_SEC } from "./leap.ts";
import type { Passage } from "./passageSchema.ts";
import type { Transit, TransitDeps } from "./transit.ts";
import { applyFov, arrivalGoal, goalAt, lifted } from "./viewCamera.ts";

export type PassageDeps = TransitDeps & { /** Belichtung, Unschärfe und Balken. In dieser Zeit schreibt sie die Regie nicht. */ look: ViewState };
/** Setzt einen Wechsel fort, von dem noch nichts zu sehen war: `from` ist der Raum im Bild, `way` geht vor `passages`. */
type Instead = { from?: string | undefined; way?: Passage | undefined };
export type PassageRide = Transit & {
  start(from: string, to: string, instead?: Instead): void;
  /** Der Übergang, solange noch der alte Raum zu sehen ist */
  readonly before: Passage | undefined;
  /** Sekunden, die alles überspringt, was zwischen zwei Räumen überblendet. Nur in dem Bild mit dem neuen Raum nicht 0. */
  readonly skipped: number;
};

/** Sprung zwischen Räumen, die nichts verbindet: je 0,25 s nach Schwarz und wieder auf */
const LEAP: Passage = { how: "blende", ms: 500 };

/** Helligkeit von 1 (ganz da) bis 0. Die Belichtung rechnet linear, das Auge nicht: Mit dem Quadrat wirkt die Blende gleichmäßig. */
export const brightness = (x: number) => { const s = Math.min(1, Math.max(0, x)); return (s * s * (3 - 2 * s)) ** 2; };

export function createPassage({ host, stage, actors, camera, view, events, ready, look }: PassageDeps): PassageRide {
  type Run = { from: string; to: string; way: Passage; /** halbe Dauer (s) */ half: number; t: number; speed: number; /** Belichtung am Anfang */ bright: number; still: { eye: Vector3; turn: Quaternion; fov: number; body: Vector3; yaw: number }; passed: boolean; release(): void };
  let run: Run | undefined, skipped = 0;
  const player = actors.view(PLAYER)!;
  const tell = ({ from, to, way }: Run, phase: SceneEvents["transit"]["phase"]) => events.emit("transit", { phase, from, to, passage: way });
  const wayTo = (from: string, to: string): Passage => {
    // Ohne Tür und ohne Angabe ist es ein Sprung, etwa ein geladener Spielstand. Was der Inhalt vergisst, meldet die Prüfung (`room3d.passage-missing`).
    return stage.worlds.get(from)?.passages[to] ?? LEAP;
  };

  const enter = (r: Run) => {
    const { state } = host.runtime;
    r.passed = true;
    skipped = SKIP_SEC;
    stage.setActive(r.to);
    stage.show([r.to]);
    actors.reset(r.to, { player: true });
    player.lookAt(undefined);
    actors.refresh();
    const { frame, world } = stage.room(r.to);
    view.snap(lifted(goalAt(frame, world, [state.player.x, state.player.y]), camera.aspect));
    look.blur = look.letterbox = 0;
    // Stehen beide Kameras gleich, sieht die Bildkette den Schnitt nicht und mischte das alte Bild hinein (render/cut.ts).
    camera.userData.cut = true;
    tell(r, "threshold");
  };
  const leave = (r: Run) => {
    run = undefined;
    look.exposure = 1;
    tell(r, "end");
    r.release();
  };

  return {
    get active() { return run !== undefined; },
    get waiting() { return run !== undefined && !run.passed && !ready(run.to); },
    get skipped() { return skipped; },
    get before() { return run?.passed === false ? run.way : undefined; },
    start(from, to, { from: seen = from, way = wayTo(from, to) } = {}) {
      const before = run, { root } = player;
      stage.sync(host.runtime.state, { snap: true, room: to });
      const release = host.hold("transit");
      before?.release();
      run = {
        // Geht es gleich noch weiter, bevor der erste Raum zu sehen war, blendet der alte in den letzten über.
        from: before && !before.passed ? before.from : seen, to, way, half: (way.ms ?? 0) / 2000, t: 0, speed: 1, bright: look.exposure, passed: false, release,
        still: { eye: camera.position.clone(), turn: camera.quaternion.clone(), fov: camera.fov, body: root.position.clone(), yaw: root.rotation.y },
      };
      tell(run, "start");
    },
    hurry() { if (run) run.speed = 2; },
    update(dt) {
      skipped = 0;
      if (!run) return;
      const r = run, next = r.t + dt * r.speed;
      if (r.passed) r.t = next;
      else {
        // Bis dahin zeigt sie den alten Raum, der Kern nennt schon den Platz im neuen.
        player.place({ position: r.still.body, yaw: r.still.yaw, moving: false });
        player.setActivity("idle");
        r.t = Math.min(next, r.half);
        if (r.t === r.half && ready(r.to)) enter(r);
      }
      look.exposure = r.passed ? (r.half ? brightness((r.t - r.half) / r.half) : 1) : r.bright * (r.half ? brightness(1 - r.t / r.half) : 1);
      if (r.passed && r.t >= 2 * r.half) leave(r);
    },
    finish() {
      if (!run) return;
      if (!run.passed) enter(run);
      leave(run);
    },
    applyCamera() {
      if (!run) return;
      const { still, passed, to } = run;
      if (!passed) {
        camera.position.copy(still.eye);
        camera.quaternion.copy(still.turn);
        camera.fov = still.fov;
        camera.updateProjectionMatrix();
        return;
      }
      const { frame, view: own, world } = stage.room(to), { x, y } = host.runtime.state.player;
      // Hat der Raum eine `einfahrt`, beginnt er dort, und die Regie fährt weiter, wie nach einer Türfahrt. Bei „Bewegung verringern“ fährt nichts.
      const goal = lifted(world.cameras.einfahrt && !calmMotion() ? arrivalGoal(frame, own, world, [x, y]) : goalAt(frame, world, [x, y]), camera.aspect);
      camera.position.copy(goal.position);
      camera.lookAt(goal.target);
      applyFov(camera, goal.fov);
    },
  };
}
