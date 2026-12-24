// Fläche des spiegelnden Bodens: wo er gilt und welcher Teil des Spiegelbilds gebraucht wird.
import assert from "node:assert/strict";
import test from "node:test";
import { PerspectiveCamera, Vector2, Vector3, Vector4 } from "three/webgpu";
import { createRoomFrame } from "../world/roomFrame.ts";
import { DEFAULT_OUTLINE } from "../world/roomShape.ts";
import { worlds } from "../world/testWorld.ts";
import { createFloorArea, distanceTo, partOf } from "./floorArea.ts";
import { aimFloorEye } from "./floorEye.ts";

const ringOf = (id: string) => { const { frame } = worlds.get(id)!, { toWorld } = createRoomFrame(frame); return (frame.outline ?? DEFAULT_OUTLINE).map((p) => toWorld(p, 0)); };

test("FA-E-33: Der Boden der Nachbarn liegt neben der Fläche, der eigene bis zur Türschwelle darauf", () => {
  const ring = ringOf("foyer"), { image, place } = createFloorArea(ring), data = image.image.data as Uint8Array, size = image.image.width;
  /** Abstand, wie ihn der Shader aus dem nächsten Bildpunkt liest */
  const read = ({ x, z }: Vector3) => { const cell = (v: number) => Math.min(size - 1, Math.max(0, Math.floor(v * size))); return (data[cell((z - place.y) / place.w) * size + cell((x - place.x) / place.z)]! / 255 - 0.5) * 2; };
  const middle = new Vector3(6, 0, 6);
  for (const p of ring) assert.ok(read(p.clone().lerp(middle, 0.02)) < 0.1, "am eigenen Rand");
  assert.equal(read(middle), -1);
  for (const id of ["buehne", "galerie", "maschinenraum", "werkstatt"]) {
    const near = ringOf(id), nearest = near.flatMap((a, i) => { const b = near[(i + 1) % near.length]!; return Array.from({ length: 50 }, (_, n) => a.clone().lerp(b, n / 50)); }).sort((a, b) => distanceTo(ring, a.x, a.z) - distanceTo(ring, b.x, b.z))[0]!;
    assert.ok(read(nearest) > 0.25, `${id}: ${read(nearest)}`);
  }
});

const SIZE = [730, 410] as const;
const eyeOf = (at: Vector3, look: Vector3) => {
  const camera = new PerspectiveCamera(34, 16 / 9, 0.1, 60), eye = new PerspectiveCamera();
  camera.position.copy(at); camera.lookAt(look); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  eye.matrixAutoUpdate = eye.matrixWorldAutoUpdate = false;
  aimFloorEye(eye, camera, 0, 0.5, new Vector2());
  return { camera, eye };
};

test("FA-E-33: Gezeichnet wird das Rechteck um den Boden mit Rand: Jeder Punkt des Bodens im Bild liegt mindestens 60 Bildpunkte darin oder am Bildrand", () => {
  const { corners } = createFloorArea(ringOf("foyer"));
  for (const [at, look] of [[new Vector3(3.4, 0.28, 9.4), new Vector3(4.3, 0.95, 4.6)], [new Vector3(6, 1.6, 14), new Vector3(6, 1, 6)], [new Vector3(2, 3, 2), new Vector3(8, 0, 8)]] as const) {
    const { camera, eye } = eyeOf(at, look), part = partOf(corners, eye, ...SIZE, new Vector4()), p = new Vector3();
    let seen = 0;
    for (let x = 0.5; x < 12; x += 0.25) for (let z = 0.5; z < 12; z += 0.25) {
      if (Math.hypot(x - 6, z - 6) > 5.9 || p.set(x, 0, z).applyMatrix4(camera.matrixWorldInverse).z > -0.1) continue;
      p.set(x, 0, z).project(camera);
      if (Math.max(Math.abs(p.x), Math.abs(p.y)) > 1) continue;
      seen++;
      // Das Spiegelbild steht seitenverkehrt.
      const across = ((1 - p.x) / 2) * SIZE[0], down = ((1 - p.y) / 2) * SIZE[1];
      assert.ok(across - part.x >= Math.min(60, across) - 1 && down - part.y >= Math.min(60, down) - 1, `${x}, ${z}`);
      assert.ok(part.x + part.z - across >= Math.min(60, SIZE[0] - across) - 1 && part.y + part.w - down >= Math.min(60, SIZE[1] - down) - 1, `${x}, ${z}`);
    }
    assert.ok(seen > 20);
  }
});

test("FA-E-33: Bei flacher Kamera bleibt über dem Horizont ein Teil des Spiegelbilds leer, ohne Boden im Bild alles", () => {
  const { corners } = createFloorArea(ringOf("foyer"));
  const flat = partOf(corners, eyeOf(new Vector3(6, 0.3, 13), new Vector3(6, 0.3, 6)).eye, ...SIZE, new Vector4());
  assert.ok(flat.y > 100 && flat.y + flat.w === SIZE[1], `${flat.toArray()}`);
  assert.deepEqual(partOf(corners, eyeOf(new Vector3(6, 2, 13), new Vector3(6, 2.5, 20)).eye, ...SIZE, new Vector4()).toArray(), [0, 0, 0, 0]);
});
