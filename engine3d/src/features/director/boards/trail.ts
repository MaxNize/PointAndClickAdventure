// Spur der bewegten Stücke (FA-E-62). Das Leder unter einem weggezogenen Stück ist frei geworden, aber die Kantenglättung merkt es nicht:
// Sie erkennt frei Gewordenes am Abstand (uncovered.ts, ab 5 cm), ein Stück liegt keine 4 cm darüber. Ohne Meldung bleiben Umrisse und
// kleine Glanzpunkte auf dem Leder stehen. Hier steht je Stück, wo es gerade noch war.
import { Vector4 } from "three/webgpu";
import { abs, float, length, max, min, mix, smoothstep, uniformArray, vec2, type vec4 } from "three/tsl";
import type { F } from "../../../materials/surface.ts";
import type { BoardLook } from "../../../world/boardSchema.ts";
import type { Pose } from "./motion.ts";
import { above, type Two } from "./shade.ts";

/** So schnell (Halbwertszeit in s) kommt der gemerkte Ort nach. Rund 0,25 s nach dem Halt ist die Spur leer. */
const LATE = 0.05;
/** Bis hierhin (m) reicht ein Stück samt Schatten um seine Mitte, darüber läuft die Spur weich aus */
const WIDE = [0.05, 0.036] as const;
/** Dasselbe an breiten Streifen, ab ihrem Rand, an drei Stellen ihres Wegs */
const RIM = [0.016, 0.004] as const, STOPS = [0, 0.5, 1];
/** Ab so viel Unterschied (m) gilt die Spur ganz. Drehung und Höhe zählen als Weg am Rand mit. */
const FULL = 0.003, ARM = 0.03;

type Four = ReturnType<typeof vec4>;

export function createTrail(pieces: BoardLook["pieces"]) {
  const ids = Object.keys(pieces), late = new Map<string, Pose>(), lines = uniformArray(ids.map(() => new Vector4())), force = uniformArray(ids.map(() => new Vector4()));
  const round = (p: Two, line: Four) => { const ab = line.zw.sub(line.xy), pa = p.sub(line.xy), k = pa.dot(ab).div(ab.dot(ab).max(1e-9)).clamp(0, 1); return smoothstep(...WIDE, length(pa.sub(ab.mul(k)))) as F; };
  /** `how.zw`: Kosinus und Sinus der Drehung */
  const flat = (p: Two, line: Four, how: Four, half: [number, number]) => {
    const offs = STOPS.map((k) => { const d = p.sub(mix(line.xy, line.zw, k)), q = abs(vec2(d.x.mul(how.z).add(d.y.mul(how.w)), d.y.mul(how.z).sub(d.x.mul(how.w)))).sub(vec2(...half)); return max(q.x, q.y) as F; });
    return smoothstep(...RIM, offs.reduce((a, b) => min(a, b) as F)) as F;
  };
  return {
    /** 0 bis 1 an einem Ort auf dem Leder. `level`: Höhe des Orts, wenn er selbst auf einem Stück liegt. */
    mask(p: Two, level?: F): F {
      let all: F = float(0);
      ids.forEach((id, i) => {
        const line = lines.element(i) as unknown as Four, how = force.element(i) as unknown as Four, { wide, long } = pieces[id]!;
        const near = wide === undefined ? round(p, line) : flat(p, line, how, [wide / 2, long / 2]);
        all = max(all, near.mul(level ? how.x.mul(above(how.y as F, level)) : how.x)) as F;
      });
      return all;
    },
    update(dt: number, poses: ReadonlyMap<string, Pose>) {
      const k = 1 - 0.5 ** (dt / LATE);
      ids.forEach((id, i) => {
        const now = poses.get(id)!, was = late.get(id) ?? { ...now }, off = Math.hypot(now.x - was.x, now.z - was.z) + ARM * Math.abs(now.angle - was.angle) + Math.abs(now.y - was.y);
        (lines.array![i] as Vector4).set(was.x, was.z, now.x, now.z);
        (force.array![i] as Vector4).set(Math.min(1, off / FULL), Math.max(was.y, now.y), Math.cos(now.angle), Math.sin(now.angle));
        for (const key of ["x", "y", "z", "angle"] as const) was[key] += (now[key] - was[key]) * k;
        late.set(id, was);
      });
    },
  };
}
