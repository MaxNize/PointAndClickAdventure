import assert from "node:assert/strict";
import test from "node:test";
import { BoxGeometry, Group, Mesh, Vector3, type Material } from "three";
import { readBuilt } from "../../world/testMeshes.ts";
import { coasted, fitScale, hideRoomParts, measureItem, TILT, TURN_SEC, turnAngle, turned } from "./turntable.ts";

test("FA-E-38: Drehteller: dreht nur vorwärts, nach einer Umdrehung steht der Gegenstand wieder gleich", () => {
  for (let t = 0; t < TURN_SEC; t += 0.05) assert.ok(turnAngle(t + 0.05) > turnAngle(t));
  assert.ok(Math.abs(turnAngle(TURN_SEC) - turnAngle(0) - 2 * Math.PI) < 1e-9);
});

test("FA-E-38: Drehteller: Scheiben zeigen die Kante kürzer als die Fläche", () => {
  let edge = 0;
  for (let i = 0; i < 1000; i++) if (Math.abs(Math.cos(turnAngle((i / 1000) * TURN_SEC))) < Math.SQRT1_2) edge++;
  assert.ok(edge < 350, `${edge / 10} % der Zeit schmal`);
});

test("FA-E-38: Drehteller: ausgeblendete Teile zählen nicht, alles passt in jeder Drehung ins Fach", () => {
  const root = new Group(), item = new Mesh(new BoxGeometry(0.3, 0.2, 0.1)), stand = new Mesh(new BoxGeometry(2, 2, 2));
  item.position.set(0, 0.5, 0.2);
  stand.visible = false;
  root.add(item, stand);
  const fit = measureItem(root), scale = fitScale(fit), corner = new Vector3();
  assert.deepEqual(fit.center.toArray().map((n) => +n.toFixed(3)), [0, 0.5, 0.2]);
  assert.throws(() => { item.visible = false; measureItem(root); }, /items\.empty/);
  for (let a = 0; a < 7; a += 0.1) for (let i = 0; i < 8; i++) {
    corner.set(i & 1 ? 0.15 : -0.15, i & 2 ? 0.1 : -0.1, i & 4 ? 0.05 : -0.05).applyAxisAngle(new Vector3(0, 1, 0), a).applyAxisAngle(new Vector3(1, 0, 0), TILT).multiplyScalar(scale);
    assert.ok(Math.abs(corner.x) <= 0.5 && Math.abs(corner.y) <= 0.5, `${corner.toArray()}`);
  }
});

test("FA-E-38: Ansehen: kippt höchstens bis Boden und Deckel, Schwung läuft aus", () => {
  let s = turned({ yaw: 0, pitch: 0, speed: 4 }, 1, 9);
  assert.equal(s.pitch, Math.PI / 2);
  assert.equal(turned(s, 0, -9).pitch, -Math.PI / 2);
  for (let i = 0; i < 300; i++) s = coasted(s, 1 / 60);
  assert.equal(s.speed, 0);
});

for (const id of ["klaerwasser", "bindeleim"]) test(`FA-E-38: Drehteller: ${id} zeigt in der Tasche die Flasche ohne ihren Klickkörper`, async () => {
  const root = await readBuilt(id), seen = () => { const names: string[] = []; root.traverseVisible((o) => { if ((o as Mesh).isMesh) names.push(((o as Mesh).material as Material).name); }); return names; };
  assert.ok(seen().includes("hotspot"), "im Raum ist er da");
  const wide = measureItem(root).radius;
  hideRoomParts(root);
  assert.ok(seen().includes("mat:glas") && !seen().includes("hotspot"), seen().join());
  assert.ok(measureItem(root).radius < wide, "das Fach misst die Flasche, nicht den Kasten");
});
