// Schickt die Figur durch den Raum wie der Kern: festes Tempo entlang des Wegs, dahinter der weiche Körper aus follow.ts.
import { Vector3 } from "three";
import { createFollow, yawTo } from "../world/follow.ts";

export type Walker = {
  readonly position: Vector3;
  readonly yaw: number;
  readonly speed: number;
  readonly turnLeft: number;
  readonly walking: boolean;
  /** Stellt sie ohne Weg hin */
  put(at: Vector3, yaw: number): void;
  /** Weg ab ihrem Platz. `speed` in m/s */
  go(path: readonly Vector3[], speed: number): void;
  /** `rest`: Blickrichtung im Stehen */
  update(dt: number, rest: number): void;
};

export function createWalker(): Walker {
  const follow = createFollow(), core = new Vector3(), before = new Vector3();
  let path: Vector3[] = [], pace = 1;
  const advance = (dt: number) => {
    let left = pace * dt;
    while (path[0] && left > 0) {
      const gap = core.distanceTo(path[0]);
      if (gap > left) { core.addScaledVector(path[0].clone().sub(core).normalize(), left); return; }
      left -= gap;
      core.copy(path.shift()!);
    }
  };
  return {
    get position() { return follow.position; },
    get yaw() { return follow.yaw; },
    get speed() { return follow.speed; },
    get turnLeft() { return follow.turnLeft; },
    get walking() { return path.length > 0 || follow.speed > 0.05; },
    put(at, yaw) { path = []; core.copy(at); follow.goTo(at, yaw, { snap: true }); },
    go(points, speed) { path = points.map((p) => p.clone()); pace = speed; },
    update(dt, rest) {
      if (!(dt > 0)) return;
      before.copy(core);
      advance(dt);
      const [dx, dz] = [core.x - before.x, core.z - before.z];
      follow.goTo(core, Math.hypot(dx, dz) > 1e-6 ? yawTo(dx, dz) : rest);
      follow.update(dt);
    },
  };
}
