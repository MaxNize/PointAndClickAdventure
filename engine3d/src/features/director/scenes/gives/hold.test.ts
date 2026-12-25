// Griff an einem Gegenstand (FA-E-41): Hände, Finger und Korb an einem nachgebauten Skelett, ohne Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { Object3D, Vector3 } from "three/webgpu";
import type { ActorView } from "../../../../world/actorTypes.ts";
import { createCarrier } from "./carrier.ts";
import { createArms, createBasket, createBelt, type Grip } from "./hold.ts";
import { createPass } from "./pass.ts";

const SIDES = [["l", -1], ["r", 1]] as const;
const bone = (name: string, parent: Object3D, [x, y, z]: readonly [number, number, number]) => { const b = new Object3D(); b.name = name; b.position.set(x, y, z); parent.add(b); return b; };
function body(): Object3D {
  const root = new Object3D(), spine = bone("spine", root, [0, 0.95, 0]);
  for (const [side, x] of SIDES) {
    const hand = bone(`hand_${side}`, bone(`forearm_${side}`, bone(`upperarm_${side}`, spine, [x * 0.08, 0.33, 0]), [x * 0.027, -0.168, 0]), [x * 0.018, -0.193, 0.03]);
    bone(`prop_${side}`, hand, [0, -0.057, 0]);
    for (const [name, z, long] of [["index", 0.014, 0.018], ["ring", -0.005, 0.019]] as const) bone(`${name}_${side}_2`, bone(`${name}_${side}_1`, bone(`${name}_${side}_0`, hand, [0, -0.046, z]), [0, -long, 0]), [0, -0.013, 0]);
  }
  return root;
}
const at = (root: Object3D, name: string) => root.getObjectByName(name)!.getWorldPosition(new Vector3());

test("FA-E-41: Beide Hände erreichen die Box, die Finger schließen sich zu ihr hin", () => {
  for (const [side, x] of SIDES) {
    const tips = [0, 1].map((closed) => {
      const root = body(), arm = createArms(root).arms.find((a) => a.x === x)!, grip: Grip = { at: new Vector3(x * 0.1, 1, 0.24), out: new Vector3(x, 0, 0), fingers: new Vector3(0, -0.6, 0.8), closed };
      root.updateMatrixWorld(true);
      assert.equal(arm.reach(grip, 1), 0, `${side}: in Reichweite`);
      assert.ok(Math.abs(at(root, `hand_${side}`).x - x * 0.114) < 0.002, `${side}: die Hand liegt außen an der Wand`);
      return at(root, `ring_${side}_2`).x * x;
    });
    assert.ok(tips[1]! < tips[0]! - 0.005, `${side}: ${tips.map((t) => t.toFixed(3)).join(" zu ")}`);
  }
});
test("FA-E-41: Curas Korb hängt senkrecht, gleich wie sie den Arm hält", () => {
  const root = body(), arm = createArms(root).arms[0]!;
  root.rotation.y = 1.2;
  root.updateMatrixWorld(true);
  arm.reach({ at: new Vector3(0.24, 1.05, 0.1), out: new Vector3(-0.36, 0, 0.93), fingers: new Vector3(0.93, 0, 0.36), closed: 1 }, 1);
  createBasket(root).hang(1);
  const up = new Vector3(0, 1, 0).transformDirection(root.getObjectByName("prop_l")!.matrixWorld);
  assert.ok(up.y > 0.9999, `${up.toArray()}`);
});
test("FA-E-41: Solange Cura noch auf Vita zugeht, bleibt die Box in ihren Händen", () => {
  const box = new Object3D(), actor = (x: number, yaw: number) => { const root = new Object3D(); root.position.x = x; root.rotation.y = yaw; return { view: { root, lookAt() {} } as unknown as ActorView, carrier: createCarrier(root) }; }, mother = actor(1.7, Math.PI / 2);
  const pass = createPass(box, { from: "beide", to: "beide" }, mother, actor(3.05, -Math.PI / 2));
  for (let x = 1.7, i = 0; x < 2.25; x += 0.01, i++) { mother.view.root.position.x = x; pass.update(1 / 30, { shown: true, offers: true, given: false, stowed: false }, i === 0); assert.ok(box.position.x - x < 0.48, `${(box.position.x - x).toFixed(2)} m vor ihr`); }
});

test("FA-E-41: Der Kolben hängt in der Schlaufe am Gürtel, egal wo die Hand gerade ist, und kommt weich zurück", () => {
  const root = body(), hips = bone("hips", root, [0, 0.98, 0]), loop = bone("anchor:guertel", hips, [0.14, -0.01, 0.05]), belt = createBelt(root), prop = root.getObjectByName("prop_r")!;
  loop.rotation.z = 0.5;
  const off = () => at(root, "prop_r").distanceTo(at(root, "anchor:guertel")), hand = root.getObjectByName("upperarm_r")!;
  root.updateMatrixWorld(true);
  const held = off();
  for (const lift of [0.2, 1.3]) {
    hand.rotation.x = -lift; root.updateMatrixWorld(true);
    belt.before(1); belt.after(1); root.updateMatrixWorld(true);
    assert.ok(off() < 1e-6, `Arm ${lift}: ${off()} m daneben`);
    assert.ok(new Vector3(0, 1, 0).transformDirection(prop.matrixWorld).distanceTo(new Vector3(0, 1, 0).transformDirection(loop.matrixWorld)) < 1e-6);
  }
  hand.rotation.x = 0; prop.position.set(0, -0.057, 0); prop.quaternion.identity(); root.updateMatrixWorld(true);
  belt.before(0.5); belt.after(0.5); root.updateMatrixWorld(true);
  assert.ok(Math.abs(off() - held / 2) < 1e-6);
});
