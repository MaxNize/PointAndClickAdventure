// Spur der bewegten Stücke (FA-E-62). Das Leder unter einem weggezogenen Stück ist frei geworden, aber die Kantenglättung merkt es nicht:
// Sie erkennt frei Gewordenes am Abstand (uncovered.ts, ab 5 cm), ein Stück liegt keine 4 cm darüber. Ohne Meldung bleiben Umrisse und
// kleine Glanzpunkte auf dem Leder stehen. Hier steht je Stück, wo es gerade noch war.
import { Vector4 } from "three/webgpu";
import { float, length, max, smoothstep, uniformArray, type vec2, type vec4 } from "three/tsl";
import type { F } from "../../../materials/surface.ts";
import type { Pose } from "./motion.ts";

/** So schnell (Halbwertszeit in s) kommt der gemerkte Ort nach. Rund 0,25 s nach dem Halt ist die Spur leer. */
const LATE = 0.05;
/** Bis hierhin (m) reicht ein Stück samt Schatten um seine Mitte, darüber läuft die Spur weich aus */
const WIDE = [0.05, 0.036] as const;
/** Ab so viel Unterschied (m) gilt die Spur ganz. Drehung und Höhe zählen als Weg am Rand mit. */
const FULL = 0.003, ARM = 0.03;

export function createTrail(ids: readonly string[]) {
  const late = new Map<string, Pose>(), lines = uniformArray(ids.map(() => new Vector4())), force = uniformArray(ids.map(() => new Vector4()));
  return {
    /** 0 bis 1 an einem Ort auf dem Leder */
    mask(p: ReturnType<typeof vec2>): F {
      let all: F = float(0);
      ids.forEach((_, i) => {
        const line = lines.element(i) as unknown as ReturnType<typeof vec4>, ab = line.zw.sub(line.xy), pa = p.sub(line.xy), k = pa.dot(ab).div(ab.dot(ab).max(1e-9)).clamp(0, 1);
        all = max(all, smoothstep(...WIDE, length(pa.sub(ab.mul(k)))).mul((force.element(i) as unknown as ReturnType<typeof vec4>).x)) as F;
      });
      return all;
    },
    update(dt: number, poses: ReadonlyMap<string, Pose>) {
      const k = 1 - 0.5 ** (dt / LATE);
      ids.forEach((id, i) => {
        const now = poses.get(id)!, was = late.get(id) ?? { ...now }, off = Math.hypot(now.x - was.x, now.z - was.z) + ARM * Math.abs(now.angle - was.angle) + Math.abs(now.y - was.y);
        (lines.array![i] as Vector4).set(was.x, was.z, now.x, now.z);
        (force.array![i] as Vector4).setX(Math.min(1, off / FULL));
        for (const key of ["x", "y", "z", "angle"] as const) was[key] += (now[key] - was[key]) * k;
        late.set(id, was);
      });
    },
  };
}
