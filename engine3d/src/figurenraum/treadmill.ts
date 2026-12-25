// Laufband unter einer Figur, die auf der Stelle geht: Der Boden zieht mit der Schrittlänge der Bewegung unter ihr weg.
// Bleibt ein aufgesetzter Fuß auf seinem Strich stehen, stimmt der Gang. Wandert er, rutschen im Spiel die Füße.
import { Mesh, MeshBasicNodeMaterial, PlaneGeometry } from "three/webgpu";
import { abs, color, float, fract, fwidth, max, positionLocal, smoothstep, uniform } from "three/tsl";

/** Abstand der Striche in Metern */
const GAP = 0.2, WIDTH = 0.86, LENGTH = 2.6, LIFT = 0.006;

export type Treadmill = { mesh: Mesh; /** `way`: zurückgelegter Weg in Metern */ show(way: number | undefined): void };

export function createTreadmill(): Treadmill {
  const way = uniform(0), material = new MeshBasicNodeMaterial({ transparent: true, depthWrite: false }), { x, z } = positionLocal;
  const line = (v: typeof x, width: number) => { const away = abs(fract(v.add(0.5)).sub(0.5)), w = fwidth(v).mul(0.75).add(width); return float(1).sub(smoothstep(w.mul(0.5), w, away)); };
  const across = line(z.add(way).div(GAP), 0.05), edge = smoothstep(WIDTH / 2 - 0.02, WIDTH / 2 - 0.01, abs(x));
  material.colorNode = color(0xe0ad4a).mul(0.8);
  material.opacityNode = max(across, edge).mul(0.6).mul(float(1).sub(smoothstep(LENGTH * 0.28, LENGTH * 0.5, abs(z))));
  const mesh = new Mesh(new PlaneGeometry(WIDTH, LENGTH).rotateX(-Math.PI / 2), material);
  mesh.position.y = LIFT;
  mesh.name = "laufband";
  mesh.visible = false;
  return { mesh, show(next) { mesh.visible = next !== undefined; if (next !== undefined) way.value = next % GAP; } };
}
