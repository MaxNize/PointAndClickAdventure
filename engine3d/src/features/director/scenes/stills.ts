// „Bewegung verringern“: Jede Einstellung einer Szene steht, jeder Übergang ist ein Schnitt (FA-E-41). Hier steht, wann der Schnitt entfällt.
import { MathUtils, Vector3 } from "three";
import { poseOf, zoom, type View } from "./glide.ts";

/** Liegen zwei Bilder näher beieinander (m, Grad, Vergrößerung), wirkt der Schnitt dazwischen wie ein Ruck. */
export const ALIKE = { meters: 0.5, degrees: 6, zoom: 1.15 } as const;

const look = (view: View) => { const { position, target } = poseOf(view); return new Vector3(...target).sub(new Vector3(...position)); };
/** Zeigen beide Ansichten fast dasselbe? */
export function alike(a: View, b: View): boolean {
  const apart = new Vector3(...a.position).distanceTo(new Vector3(...b.position)), turned = look(a).angleTo(look(b)) * MathUtils.RAD2DEG;
  return apart < ALIKE.meters && turned < ALIKE.degrees && Math.abs(zoom(a.fov) - zoom(b.fov)) < Math.log(ALIKE.zoom);
}
