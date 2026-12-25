// Die gewählte Figur: Bewegung abspielen, anhalten, anspringen, drehen und durch den Raum schicken.
// Gibt es sie in zwei Fassungen, bewegen sich beide immer gemeinsam, auch die gerade unsichtbare. Beide haben dasselbe Skelett und
// dieselben Clips, also steht nach dem Umschalten alles, auch Haar und Stoff, genau dort, wo es vorher war. Nur an einer angehaltenen Stelle rechnet die unsichtbare erst, wenn sie
// gebraucht wird: Dort hängt die Haltung allein von der Stelle ab, und an der Zeitleiste zählt jede Millisekunde.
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

/** `fine` nur, wenn es eine feine Fassung gibt und sie geladen ist */
export type Versions = { normal: Body; fine?: Body | undefined };

export type Hero = {
  /** Die Fassung, die im Bild steht */
  readonly body: Body;
  /** Alle Fassungen der gewählten Figur */
  readonly bodies: readonly Body[];
  readonly clock: Clock;
  readonly treadmill: Treadmill;
  readonly turn: number;
  readonly position: Vector3;
  /** Läuft gerade eine Bewegung? */
  readonly moving: boolean;
  wear(versions: Versions, view: View): void;
  /** Neue Wünsche aus der Adresse */
  set(next: View, before: View): void;
  replay(view: View): void;
  put(at: Vector3): void;
  go(path: readonly Vector3[]): void;
  update(dt: number, view: View): void;
};

export function createHero(first: Versions, front: number, view: View): Hero {
  const clock = createClock(), walker = createWalker(), treadmill = createTreadmill();
  const pick = (v: View) => (v.detail === "fein" && versions.fine) || versions.normal;
  let versions = first, body = pick(view), spun = 0, stepping = false, late = false;
  const bodies = () => (versions.fine ? [versions.normal, versions.fine] : [versions.normal]);
  const yaw = (v: View) => front + (v.turn + spun) * RAD;
  const show = () => { for (const { root } of bodies()) { root.position.copy(walker.position); root.rotation.y = walker.yaw; root.updateMatrixWorld(true); } };
  const infoOf = (v: View) => { const name = chooseClip(body.clips.map((c) => c.name), v.clip); return body.clips.find((c) => c.name === name)!; };
  /** Stellt die Bewegung nach den Wünschen hin: läuft von vorn oder steht an ihrer Stelle */
  const start = (v: View, soft: boolean) => {
    const { name, seconds } = infoOf(v), still = v.hold !== undefined;
    stepping = late = false;
    clock.setLoop(v.loop);
    clock.start(seconds, v.hold ?? 0);
    clock.setPaused(still);
    for (const b of bodies()) if (soft && !still) b.play(name, v.loop); else b.pose(name, clock.time, v.loop);
  };
  const hold = (v: View) => { clock.seek(v.hold!); body.pose(infoOf(v).name, clock.time, v.loop); late = true; };
  /** Stellt die unsichtbare Fassung an die Stelle, an der die sichtbare angehalten ist */
  const catchUp = (v: View) => { if (late) for (const b of bodies()) if (b !== body) b.pose(infoOf(v).name, clock.time, v.loop); late = false; };
  const swap = (next: View, before: View) => { if (next.hold === undefined || pick(next) !== body) catchUp(before); body = pick(next); };
  return {
    clock, treadmill,
    get body() { return body; }, get bodies() { return bodies(); }, get turn() { return view.turn + spun; }, get position() { return walker.position; }, get moving() { return stepping ? walker.walking : !clock.paused; },
    wear(next, v) { versions = next; body = pick(v); show(); start(v, false); },
    set(next, before) {
      swap(next, before);
      view = next;
      if (before.spin && !next.spin) spun = 0;
      if (next.walk !== before.walk && !next.walk) { walker.put(walker.position, yaw(next)); start(next, true); return; }
      if (next.clip !== before.clip || next.loop !== before.loop) { start(next, true); return; }
      if (next.hold === before.hold) return;
      if (next.hold !== undefined) hold(next); else clock.setPaused(false);
    },
    replay(v) { catchUp(v); start({ ...v, hold: undefined }, true); },
    put(at) { walker.put(at, yaw(view)); show(); },
    go(path) { if (!stepping) { catchUp(view); stepping = true; for (const b of bodies()) b.beginWalk(); } walker.go(path, body.entry.speed); },
    update(dt, v) {
      if (v.spin) spun += SPIN * dt;
      if (stepping) {
        const time = dt * v.tempo;
        walker.update(time, yaw(v));
        show();
        for (const b of bodies()) b.walk(time, walker);
        treadmill.show(undefined);
        return;
      }
      walker.put(walker.position, yaw(v));
      show();
      const gone = clock.advance(dt, v.tempo), { stride, seconds } = infoOf(v);
      if (gone > 0) for (const b of bodies()) b.update(gone);
      treadmill.show(stride > 0 ? (clock.time / seconds) * stride : undefined);
      treadmill.mesh.position.set(walker.position.x, walker.position.y + 0.006, walker.position.z);
      treadmill.mesh.rotation.y = walker.yaw;
    },
  };
}
