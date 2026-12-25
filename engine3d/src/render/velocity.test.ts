import assert from "node:assert/strict";
import test from "node:test";
import type { Matrix4 } from "three/webgpu";
import { velocity } from "three/tsl";
import { keepMotion } from "./velocity.ts";

test("FA-E-33: Nach dem Spiegelbild des Bodens gelten für die Bewegungsunschärfe wieder die Matrizen des Hauptpasses", () => {
  const { previousCameraViewMatrix: view, previousProjectionMatrix: lens } = velocity as unknown as Record<string, { value: Matrix4 }>;
  view!.value.makeTranslation(1, 2, 3); lens!.value.makeScale(4, 5, 6);
  assert.throws(() => keepMotion(() => { view!.value.identity(); lens!.value.identity(); throw new Error("mitten im Bild"); }));
  assert.deepEqual([view!.value.elements[12], lens!.value.elements[0]], [1, 4]);
});
