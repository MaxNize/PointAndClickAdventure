// Bewegungsvektoren schon im Eckenprogramm. three rechnet sie im Bildpunkt, mit fünf Matrixrechnungen aus Werten, die je Netz
// gleich sind. Die Lage vor der Teilung durch w ist über ein Dreieck linear, je Ecke gerechnet kommt also dasselbe heraus.
import type { Matrix4, Node, UniformNode } from "three/webgpu";
import { modelViewMatrix, positionLocal, positionPrevious, varying, velocity } from "three/tsl";

type V4 = Node<"vec4">;
type M4 = UniformNode<"mat4", unknown> & { mul(o: unknown): M4 & V4 };
// Felder aus nodes/accessors/VelocityNode.js, die Typen kennen sie nur zum Teil.
type Inner = { setup(builder?: unknown): Node; currentProjectionMatrix: M4; previousProjectionMatrix: M4; previousCameraViewMatrix: M4; previousModelWorldMatrix: M4 };

/**
 * Bewegung im Eckenprogramm. Vor dem ersten Bild aufrufen. Der Knoten `velocity` bleibt derselbe: Die Kantenglättung setzt
 * seine Projektion ohne Versatz, und er schreibt die Matrizen des vorigen Bildes fort. Ein eigener Knoten daneben läge falsch.
 */
export function moveVelocityToVertices(): void {
  const node = velocity as unknown as Inner;
  node.setup = () => {
    const now = varying(node.currentProjectionMatrix.mul(modelViewMatrix).mul(positionLocal) as V4);
    const before = varying(node.previousProjectionMatrix.mul(node.previousCameraViewMatrix.mul(node.previousModelWorldMatrix)).mul(positionPrevious) as V4);
    return now.xy.div(now.w).sub(before.xy.div(before.w));
  };
}

/**
 * Für ein zweites Auge im selben Bild (floorMirror.ts): Danach stehen in `velocity` wieder die Matrizen des Hauptpasses. Die
 * Bewegungsunschärfe liest sie und hielte sonst ruhende Wände für schnell.
 */
export function keepMotion(run: () => void): void {
  const { currentProjectionMatrix: a, previousProjectionMatrix: b, previousCameraViewMatrix: c } = velocity as unknown as Inner, all = [a, b, c].map(({ value }) => value as Matrix4), before = all.map((m) => m.clone());
  try { run(); } finally { all.forEach((m, i) => m.copy(before[i]!)); }
}
