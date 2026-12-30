// Wie viel vom Bild Raumteile einnehmen, gerechnet mit dem Hüllkasten je Netz. Das genügt für die Frage, ob ein Teil groß im Bild steht (hardSwitch.ts).
import { type Camera, type Mesh, type Object3D, Vector3 } from "three";

/** In so vielen Feldern wird gezählt. Wo sich Teile überdecken, zählt ein Feld einmal. */
const COLS = 64, ROWS = 36;
/** Die acht Ecken, je Bit eine Achse, und die zwölf Kanten dazwischen */
const CORNERS = [0, 1, 2, 3, 4, 5, 6, 7], EDGES = CORNERS.flatMap((a) => [1, 2, 4].flatMap((bit) => (a & bit ? [] : [[a, a | bit] as const])));

/** Rechteck um ein Netz im Bild, je Achse von -1 bis 1. Was hinter der Kamera liegt, ist an der vorderen Schnittebene abgeschnitten, liegt alles dort, fehlt es. */
function frameOf(mesh: Mesh, camera: Camera & { near: number }): { low: Vector3; high: Vector3 } | undefined {
  const { geometry, matrixWorld } = mesh, front = -camera.near;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!, corners = CORNERS.map((i) => new Vector3(i & 1 ? max.x : min.x, i & 2 ? max.y : min.y, i & 4 ? max.z : min.z).applyMatrix4(matrixWorld).applyMatrix4(camera.matrixWorldInverse));
  const cut = (from: Vector3, to: Vector3) => (from.z > front ? from.clone().lerp(to, (from.z - front) / (from.z - to.z)) : from.clone());
  const seen = EDGES.flatMap(([i, k]) => { const a = corners[i]!, b = corners[k]!; return a.z > front && b.z > front ? [] : [cut(a, b), cut(b, a)]; }).map((v) => v.applyMatrix4(camera.projectionMatrix));
  return seen.length ? { low: seen.reduce((a, v) => a.min(v), seen[0]!.clone()), high: seen.reduce((a, v) => a.max(v), seen[0]!.clone()) } : undefined;
}

/**
 * Anteil des Bildes, den `parts` zusammen füllen, 0 bis 1. Ob die Teile selbst gerade sichtbar sind, zählt nicht, denn eben gingen oder kamen sie.
 * Was darin oder darüber sonst ausgeblendet ist, zählt nicht mit, Klickkörper auch nicht.
 */
export function pictureShare(parts: readonly Object3D[], camera: Camera & { near: number }): number {
  const switched = new Set(parts), filled = new Set<number>(), gone = (o: Object3D | null): boolean => o !== null && ((!o.visible && !switched.has(o)) || gone(o.parent));
  const fill = ({ low, high }: { low: Vector3; high: Vector3 }) => {
    for (let row = 0; row < ROWS; row++) for (let col = 0; col < COLS; col++) {
      const x = ((col + 0.5) / COLS) * 2 - 1, y = ((row + 0.5) / ROWS) * 2 - 1;
      if (x > low.x && x < high.x && y > low.y && y < high.y) filled.add(row * COLS + col);
    }
  };
  camera.updateMatrixWorld();
  for (const part of parts) {
    part.updateWorldMatrix(true, true);
    part.traverse((o) => { const frame = (o as Mesh).isMesh && o.userData.target === undefined && !gone(o) ? frameOf(o as Mesh, camera) : undefined; if (frame) fill(frame); });
  }
  return filled.size / (COLS * ROWS);
}
