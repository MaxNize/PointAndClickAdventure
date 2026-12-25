// Vitas Kolben in der Hand: seine Form als Abstand und die zwei Griffe, die ihre Bewegungen brauchen. Hängt er, halten ihn Daumen,
// Zeige- und Mittelfinger am Hals. Zeigt sie ihn, liegt der Bauch in der Handfläche.
// Für die nächste Figur: Ein anderer Gegenstand braucht nur seinen Umriss (`PROFILE`) und je Griff eine Lage in der Hand mit den Fingern,
// die ihn berühren sollen. Die Winkel sucht grip.ts.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Thing, Wish } from "../kit/figur/grip.ts";

/** Umriss: Höhe über der Mitte des Bauchs und Radius, in mm */
const PROFILE = [[-36, 0], [-34, 13], [-25, 26], [-15, 33], [0, 36.3], [15, 33], [25, 27], [32, 17], [37, 11.5], [44, 9.6], [88, 9.6], [90, 12.5], [96, 12.5], [106, 8.5], [107, 0]] as const;
export const FLASK = (pose: Matrix4): Thing => {
  const back = pose.clone().invert(), q = new Vector3();
  return (p) => {
    q.copy(p).applyMatrix4(back).multiplyScalar(1000); const out = Math.hypot(q.x, q.z);
    let far = 1e9, inside = false;
    for (let i = 1; i < PROFILE.length; i++) {
      const [y0, r0] = PROFILE[i - 1]!, [y1, r1] = PROFILE[i]!, dy = y1 - y0, dr = r1 - r0, t = Math.min(1, Math.max(0, ((q.y - y0) * dy + (out - r0) * dr) / (dy * dy + dr * dr)));
      far = Math.min(far, Math.hypot(q.y - y0 - dy * t, out - r0 - dr * t));
      if (q.y >= y0 && q.y < y1 && out < r0 + (dr * (q.y - y0)) / dy) inside = true;
    }
    return ((inside ? -1 : 1) * far) / 1000;
  };
};
/** Der Hals ist etwas länger als in der Vorlage, damit drei Finger und der Daumen daran Platz haben */
export const LONGER = 0.01, NECK_FROM = 0.046, NECK_TO = 0.076;
type Held = { /** Lage des Kolbens im Raum der Hand */ pose: Matrix4; wish: Wish };
const lie = (x: number, y: number, z: number, up: Vector3) => new Matrix4().compose(new Vector3(x, y, z).multiplyScalar(0.001), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), up.normalize()), new Vector3(1, 1, 1));
export const NECK: Held = { pose: lie(-24.5, -137, 5, new Vector3(0, 1, 0)), wish: { touch: { thumb: 1, index: 1, middle: 1, ring: 0.25 }, aim: { thumb: new Vector3(-0.036, -0.055, 0.016) }, start: { index: [16, 22, 12, 6, 0], middle: [8, 10, 6, 0, 0], ring: [18, 26, 14, -6, 0], pinky: [27, 36, 20, -4, 0], thumb: [0, 8, 10, 34, 0] } } };
export const BALL: Held = { pose: lie(-49, -45, -1, new Vector3(-1, 0.09, 0)), wish: { touch: { thumb: 1, index: 1, middle: 1, ring: 1, pinky: 1 }, start: { thumb: [-14, 8, 8, 24, 0] } } };
