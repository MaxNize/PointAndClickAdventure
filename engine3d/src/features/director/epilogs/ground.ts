// Wie weit die Fläche eines Schattenbilds mit `light` über das Bildfeld hinausreicht (FA-E-79): Sie deckt das ganze Kamerabild. Sonst sähe
// man, wo der eigene Putz oder das Dunkel neben dem Kegel aufhört.
import { MathUtils, Vector3 } from "three/webgpu";
import type { EpilogLook } from "../../../world/epilogSchema.ts";

/** Breitestes Bild (21:9) und Rand darüber hinaus */
const WIDEST = 43 / 18, SPARE = 1.12;
type View = { position: readonly number[]; target: readonly number[]; fov: number };

const turned = (v: Vector3, { rotationY = 0 }: EpilogLook) => v.applyAxisAngle(new Vector3(0, 1, 0), -MathUtils.degToRad(rotationY));

/** Wo die vier Ecken des Bilds auf der Ebene der Fläche liegen, von ihrer Mitte aus. Eine Ecke, die an ihr vorbeigeht, fehlt. */
export function cornersOn(look: EpilogLook, { position, target, fov }: View, aspect: number): [x: number, y: number][] {
  const eye = turned(new Vector3(...position).sub(new Vector3(...look.position)), look), ahead = turned(new Vector3(...target).sub(new Vector3(...position)), look).normalize();
  const side = ahead.clone().cross(new Vector3(0, 1, 0)).normalize(), up = side.clone().cross(ahead), tall = Math.tan(MathUtils.degToRad(fov / 2));
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([sx, sy]) => {
    const ray = ahead.clone().addScaledVector(side, sx! * tall * aspect).addScaledVector(up, sy! * tall), t = -eye.z / ray.z;
    return t > 0 && Number.isFinite(t) ? [[eye.x + ray.x * t, eye.y + ray.y * t] as [number, number]] : [];
  });
}

/** Breite und Höhe des Netzes, immer um die Mitte der Fläche */
export function spread(look: EpilogLook, view: View): [wide: number, high: number] {
  if (!look.light) return look.size;
  const corners = cornersOn(look, view, WIDEST), most = (k: 0 | 1) => Math.max(look.size[k] / 2, ...corners.map((c) => Math.abs(c[k]))) * 2 * SPARE;
  return [most(0), most(1)];
}
