// Eine Einstellung aus szenen.json als Bewegung (FA-E-41). Reine Rechnung in Metern des Raums, für das Spiel und die Prüfung gleich.
import type { Room3D } from "../../../world/schema.ts";
import type { V3 } from "../track.ts";
import { driftAt, fovOf, near, viewOf, zoom, type View } from "./glide.ts";
import { spline } from "./spline.ts";

/** Punkt einer Einstellung, `t` ab ihrem Beginn (s). Scharf ist `target`. */
export type PathPoint = { t: number; position: V3; target: V3; fov: number; blur?: number | undefined };
/** Punkte, der Name einer Ansicht aus `cameras` oder `standard` für das Bild der Folgekamera */
export type ShotPath = readonly PathPoint[] | string;

const viewAt = ({ position, target, fov, blur }: PathPoint): View => viewOf(position, target, fov, blur);

/** Ab drei Punkten: Kurve durch alle, Tempo und Beschleunigung bleiben stetig. Der Blick dreht immer den kurzen Weg. */
function curve(points: readonly PathPoint[]): (t: number) => View {
  const views: View[] = [];
  for (const p of points) views.push(near(viewAt(p), views.at(-1)?.yaw ?? 0));
  const at = spline(views.map((v, i) => ({ t: points[i]!.t, v: [...v.position, v.yaw, v.pitch, zoom(v.fov), v.blur, Math.log(v.sharp)] })));
  return (t) => {
    const [x, y, z, yaw, pitch, wide, blur, sharp] = at(t) as [number, number, number, number, number, number, number, number];
    return { position: [x, y, z], yaw, pitch, fov: fovOf(wide), blur: Math.max(0, blur), sharp: Math.exp(sharp) };
  };
}

/**
 * Bild der Einstellung `t` Sekunden nach ihrem Beginn. `standard` liefert das Bild der Folgekamera in Metern des Raums, jedes Mal neu,
 * denn sie folgt der Spielfigur. Eine Ansicht, die es nicht gibt, meldet vorher die Prüfung.
 */
export function compileShot({ path }: { path: ShotPath }, { world }: { world: Pick<Room3D, "cameras"> }, standard: (t: number) => View): (t: number) => View {
  if (path === "standard") return standard;
  if (typeof path === "string") {
    const camera = world.cameras[path];
    if (!camera) throw new Error(`scene.camera-missing: Ansicht „${path}“ gibt es im Raum nicht`);
    const view = { ...viewOf(camera.position, camera.target, camera.fov), ...(camera.focus !== undefined && { sharp: camera.focus }) };
    return () => view;
  }
  if (path.length > 2) return curve(path);
  const from = viewAt(path[0]!), last = path.at(-1)!, to = near(viewAt(last), from.yaw);
  return last.t > 0 ? (t) => driftAt({ from, to, sec: last.t }, t) : () => from;
}

const same = (a: V3, b: V3) => a.every((v, i) => v === b[i]);
/** Beginnt die Einstellung genau an der Ansicht `einfahrt`? Dort endet die Türfahrt, sie setzt also deren Bild fort. */
export function fromDoor({ path }: { path: ShotPath }, { cameras: { einfahrt: end } }: Pick<Room3D, "cameras">): boolean {
  if (typeof path === "string") return path === "einfahrt";
  const { position, target, fov } = path[0]!;
  return end !== undefined && same(position, end.position) && same(target, end.target) && fov === end.fov;
}

/** Dauer der Bewegung selbst (s). Danach steht die Kamera. */
export const lengthOf = ({ path }: { path: ShotPath }): number => (typeof path === "string" ? 0 : path.at(-1)!.t);
