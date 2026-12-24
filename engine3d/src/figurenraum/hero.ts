// Die gewählte Figur: Bewegung abspielen, anhalten, anspringen, drehen und durch den Raum schicken.
import type { Vector3 } from "three/webgpu";
import type { View } from "./address.ts";
import type { Body } from "./body.ts";
import { createClock, type Clock } from "./clock.ts";
import { chooseClip } from "./roster.ts";
import { createTreadmill, type Treadmill } from "./treadmill.ts";
import { createWalker } from "./walker.ts";

const RAD = Math.PI / 180;
/** Grad je Sekunde auf dem Drehteller */
const SPIN = 24;

export type Hero = {
  readonly body: Body;
  readonly clock: Clock;
  readonly treadmill: Treadmill;
  readonly turn: number;
  readonly position: Vector3;
  /** Läuft gerade eine Bewegung? */
  readonly moving: boolean;
  wear(body: Body, view: View): void;
  /** Neue Wünsche aus der Adresse */
  set(next: View, before: View): void;
  replay(view: View): void;
  put(at: Vector3): void;
  go(path: readonly Vector3[]): void;
  update(dt: number, view: View): void;
};

export function createHero(first: Body, front: number, view: View): Hero {
  const clock = createClock(), walker = createWalker(), treadmill = createTreadmill();
  let body = first, spun = 0, stepping = false;
  const yaw = (v: View) => front + (v.turn + spun) * RAD;
  const show = () => { body.root.position.copy(walker.position); body.root.rotation.y = walker.yaw; body.root.updateMatrixWorld(true); };
  const infoOf = (v: View) => { const name = chooseClip(body.clips.map((c) => c.name), v.clip); return body.clips.find((c) => c.name === name)!; };
  /** Stellt die Bewegung nach den Wünschen hin: läuft von vorn oder steht an ihrer Stelle */
  const start = (v: View, soft: boolean) => {
    const { name, seconds } = infoOf(v), still = v.hold !== undefined;
    stepping = false;
    clock.setLoop(v.loop);
    clock.start(seconds, v.hold ?? 0);
    clock.setPaused(still);
    if (soft && !still) body.play(name, v.loop); else body.pose(name, clock.time, v.loop);
  };
  const hold = (v: View) => { clock.seek(v.hold!); body.pose(infoOf(v).name, clock.time, v.loop); };
  return {
    clock, treadmill,
    get body() { return body; }, get turn() { return view.turn + spun; }, get position() { return walker.position; }, get moving() { return stepping ? walker.walking : !clock.paused; },
    wear(next, v) { body = next; show(); start(v, false); },
    set(next, before) {
      view = next;
      if (before.spin && !next.spin) spun = 0;
      if (next.walk !== before.walk && !next.walk) { walker.put(walker.position, yaw(next)); start(next, true); return; }
      if (next.clip !== before.clip || next.loop !== before.loop) { start(next, true); return; }
      if (next.hold === before.hold) return;
      if (next.hold !== undefined) hold(next); else clock.setPaused(false);
    },
    replay(v) { start({ ...v, hold: undefined }, true); },
    put(at) { walker.put(at, yaw(view)); show(); },
    go(path) { if (!stepping) { stepping = true; body.beginWalk(); } walker.go(path, body.entry.speed); },
    update(dt, v) {
      if (v.spin) spun += SPIN * dt;
      if (stepping) {
        const time = dt * v.tempo;
        walker.update(time, yaw(v));
        show();
        body.walk(time, walker);
        treadmill.show(undefined);
        return;
      }
      walker.put(walker.position, yaw(v));
      show();
      const gone = clock.advance(dt, v.tempo), { stride, seconds } = infoOf(v);
      if (gone > 0) body.update(gone);
      treadmill.show(stride > 0 ? (clock.time / seconds) * stride : undefined);
      treadmill.mesh.position.set(walker.position.x, walker.position.y + 0.006, walker.position.z);
      treadmill.mesh.rotation.y = walker.yaw;
    },
  };
}
