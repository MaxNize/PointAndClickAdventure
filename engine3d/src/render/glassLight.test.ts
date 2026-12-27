import assert from "node:assert/strict";
import test from "node:test";
import { Group, Matrix4, Object3D, SpotLight, Vector3, Vector4 } from "three/webgpu";
import { coverGlass, glassMap, glassOf, GlassTint, intoGlass, wearGlass } from "./glassLight.ts";

/** Scheibe 3 × 1 m, unten links bei (3, 2,4, 0), die Lampe 1,2 m dahinter und höher als die Scheibe */
function scene() {
  const lamp = new SpotLight(), corner = new Object3D(), map = glassMap(new Uint8Array(16), 2, 2), room = new Group();
  lamp.position.set(4.5, 4.4, -1.2); corner.position.set(3, 2.4, 0); room.add(lamp, corner);
  room.position.set(20, 1, -7); room.rotation.y = 0.7; room.updateMatrixWorld(true);
  return { lamp, corner, map, room };
}
const seen = (m: Matrix4, p: Vector3) => { const q = new Vector4(p.x, p.y, p.z, 1).applyMatrix4(m); return { x: q.x / q.w, y: q.y / q.w, w: q.w }; };

test("FA-E-33: Buntes Glas: Jeder Punkt im Raum bekommt die Farbe dort, wo die Linie zur Lampe die Scheibe trifft, auch in einem gedrehten Raum", () => {
  const { lamp, corner, map, room } = scene();
  wearGlass(lamp, { map, corner, size: [3, 1] });
  const world = intoGlass(new Matrix4(), lamp), local = intoGlass(new Matrix4(), lamp, room.matrixWorld);
  // Quer durch die Scheibe bei (3,75, 2,9): ein Viertel von links, halb hoch, dann 2,5-mal so weit wie von der Lampe bis dorthin
  const pane = new Vector3(3.75, 2.9, 0), far = lamp.position.clone().lerp(pane, 2.5);
  for (const [m, p] of [[local, far.clone()], [world, room.localToWorld(far.clone())]] as const) {
    const { x, y, w } = seen(m, p);
    assert.ok(Math.abs(x - 0.25) < 1e-5 && Math.abs(y - 0.5) < 1e-5 && Math.abs(w - 2.5) < 1e-5, `${x} ${y} ${w}`);
  }
  assert.ok(seen(local, lamp.position.clone().lerp(pane, 0.5)).w < 1, "Zwischen Lampe und Scheibe ist das Licht noch ungefärbt");
  const door = seen(local, lamp.position.clone().lerp(new Vector3(4.5, 1, 0), 1.5));
  assert.ok(door.w > 1 && door.y < 0, "Durch die Tür darunter liegt der Punkt neben dem Bild, dort setzt sich der weiße Rand fort");
});

test("FA-E-33: Buntes Glas: Eine Lampe ohne Glas bekommt einen weißen Punkt, gewechselt werden nur Werte", () => {
  const { lamp, corner, map } = scene(), plain = new SpotLight(), tint = new GlassTint(), clear = tint.map.value;
  wearGlass(lamp, { map, corner, size: [3, 1] });
  tint.take(lamp);
  assert.equal(tint.map.value, map);
  tint.take(plain);
  assert.equal(tint.map.value, clear);
  assert.deepEqual([...(clear.image as { data: Uint8Array }).data], [255, 255, 255, 255]);
  assert.ok(tint.into.value.elements.every((v) => v === 0), "w ist 0, also gilt überall Weiß");
  // Gleiche Art von Textur, sonst bräuchte der Wechsel ein neues Programm.
  for (const key of ["format", "type", "colorSpace", "minFilter", "magFilter", "generateMipmaps", "flipY"] as const) assert.equal(clear[key], map[key], key);
});

test("FA-E-33: Buntes Glas: Verdeckt wirkt es weder auf Flächen noch im Dunst, danach wieder. Neues Glas ist nie verdeckt", () => {
  const { lamp, corner, map } = scene(), glass = { map, corner, size: [3, 1] } as const, tint = new GlassTint(), clear = tint.map.value;
  const now = () => { tint.take(lamp); return [glassOf(lamp), tint.map.value, tint.into.value.elements.some((v) => v !== 0)]; };
  wearGlass(lamp, glass);
  coverGlass(lamp, true);
  assert.deepEqual(now(), [undefined, clear, false]);
  coverGlass(lamp, false);
  assert.deepEqual(now(), [glass, map, true]);
  coverGlass(lamp, true);
  wearGlass(lamp, glass);
  assert.deepEqual(now(), [glass, map, true], "Der Raum kommt wieder");
});
