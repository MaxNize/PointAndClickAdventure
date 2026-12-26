// Spitzen von Kapellen und Herbergen der Pilgerstadt. Sie ragen über die Linie des Zitats und verrieten dort, wie groß der Stein
// ist. Deshalb fehlen sie zuerst und stehen erst da, wenn das Incendium in der Fahrt einmal aus dem Bild war.
import { Frustum, Matrix4, Mesh, Sphere, Vector3, type Material, type PerspectiveCamera } from "three/webgpu";
import { cone, post } from "./academy/kit.ts";
import { ARENA } from "../../../assets-src/aussicht-korridor/arenaPlan.ts";
import { atStone, TOWN, veiled } from "./distance.ts";
import { STONE } from "./plan.ts";
import { join } from "./shapes.ts";
import { dice } from "./soil/fields.ts";

/** Springt die Kamera weiter (m), war es ein Schnitt: Dann fällt niemandem etwas Neues auf. */
const CUT = 8;
export const spires = () => {
  const roll = dice(1105);
  return join(Array.from({ length: 17 }, (_, i) => { const at = atStone(-1.35 + i * 0.165 + 0.12 * roll(), ARENA.radius + 10 + 16 * roll()), all = 8 + 6 * roll() ** 1.6, tall = all * 0.56; return veiled([post(1.15, 1, tall, at, TOWN, 8), cone(1.5, all - tall, [at[0], at[1] + tall, at[2]], TOWN, 8)], at[1]); }).flat());
};

export type Watch = { shown: boolean; look(camera: PerspectiveCamera, ember: number): boolean };
/** Entscheidet je Bild, ob die Spitzen stehen dürfen. Unter dem Zitat (`ember` 0) nie. */
export function watchStone(): Watch {
  const last = new Vector3(), ball = new Sphere(new Vector3(...STONE.at), STONE.radius * 1.3), frustum = new Frustum(), matrix = new Matrix4();
  const watch: Watch = {
    shown: true,
    look(camera, ember) {
      const jump = camera.position.distanceTo(last) > CUT;
      last.copy(camera.position);
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse.copy(camera.matrixWorld).invert()), camera.coordinateSystem);
      if (ember <= 0) watch.shown = false;
      else if (jump || !frustum.intersectsSphere(ball)) watch.shown = true;
      return watch.shown;
    },
  };
  return watch;
}
export const createSpires = <M extends Material>(material: M) => { const mesh = new Mesh(spires(), material), watch = watchStone(); return { mesh, look(camera: PerspectiveCamera, ember: number) { mesh.visible = watch.look(camera, ember); } }; };
