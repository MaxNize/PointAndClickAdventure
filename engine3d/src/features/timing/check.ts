// Prüft die Fahrt jedes Zeitspiels an seine nahe Ansicht (`view`, `wide`, `sec`, docs/vertrag/zeitspiel.md). Die Verweise prüft world/timingChecks.ts.
import type { Issue } from "../../world/issues.ts";
import type { ComposedRoom } from "../../world/room3d.ts";
import type { Room3D } from "../../world/schema.ts";
import type { TimingView } from "../../world/timingSchema.ts";
import { ZOOM } from "../director/nearView.ts";
import { calmOf, isCalm } from "../director/scenes/calm.ts";
import { poseOf, zoom } from "../director/scenes/glide.ts";
import { approach } from "./camera.ts";

const STEPS = 100, LONGER = 1.05, MOST = 60;
type Way = Pick<TimingView, "view" | "wide" | "sec">;

/** Bleibt die Fahrt unter den Grenzen jeder Szene, auch beim Bildwinkel? Nur er bewegt sich hier. Ohne Dauer ist es ein Schnitt. */
export function calmApproach(cameras: Room3D["cameras"], way: Way): boolean {
  const { sec } = way, at = approach(cameras, way), step = sec / STEPS;
  if (sec === 0) return true;
  const fastest = Math.max(...Array.from({ length: STEPS }, (_, i) => Math.abs(zoom(at((i + 1) * step).fov) - zoom(at(i * step).fov)) / step));
  return fastest <= ZOOM && isCalm(calmOf((t) => poseOf(at(t)), 0, sec));
}
/** Kürzeste ruhige Dauer (s), auf eine Stelle aufgerundet */
function calmSec(cameras: Room3D["cameras"], way: Way): number {
  let sec = Math.max(0.1, way.sec);
  while (sec < MOST && !calmApproach(cameras, { ...way, sec })) sec *= LONGER;
  return Math.ceil(sec * 10) / 10;
}

export function checkApproach({ room, origins }: ComposedRoom): Issue[] {
  return Object.entries(room.timings).flatMap(([id, way]): Issue[] => {
    // Fehlt die Ansicht, meldet das schon `room3d.ref-missing`.
    if (!room.cameras[way.view] || calmApproach(room.cameras, way)) return [];
    const message = `die Fahrt von ${way.wide}° an „${way.view}“ ist in ${way.sec} s nicht ruhig. Mindestens ${calmSec(room.cameras, way)} s, „wide“ näher am „fov“ der Ansicht oder 0 für einen Schnitt`;
    return [{ level: "error", code: "room3d.timing-jerky", file: origins.get(`timings.${id}`) ?? `world3d/${room.id}/szenen.json`, path: `timings.${id}.sec`, message }];
  });
}
