// Brett auf dem Unterarm (FA-E-41): erkannt an der Form, an nachgebauten Skeletten, ohne Bild.
import assert from "node:assert/strict";
import test from "node:test";
import { Bone, BoxGeometry, BufferAttribute, MeshBasicMaterial, Object3D, Quaternion, Skeleton, SkinnedMesh, Vector3 } from "three/webgpu";
import { createBasket } from "./hold.ts";
import { createPlate } from "./plate.ts";

/** Ein Arm mit einem Kasten, der ganz an `prop_l` hängt. `up`: So weit liegt dessen Mitte über dem Gelenk. */
function armWith(size: readonly [number, number, number], up = 0) {
  const root = new Object3D(), bone = (name: string, parent: Object3D, at: readonly [number, number, number]) => { const b = new Bone(); b.name = name; b.position.set(...at); parent.add(b); return b; };
  const upper = bone("upperarm_l", root, [-0.1, 1.35, 0]), lower = bone("forearm_l", upper, [0, -0.2, 0]), hand = bone("hand_l", lower, [0, -0.22, 0]), prop = bone("prop_l", hand, [0, -0.06, 0]);
  root.updateMatrixWorld(true);
  const box = new BoxGeometry(...size).translate(-0.1, 0.87 + up, 0.002), many = box.attributes.position!.count, bones = [upper, lower, hand, prop];
  box.setAttribute("skinIndex", new BufferAttribute(new Uint16Array(many * 4).map((_, i) => (i % 4 ? 0 : 3)), 4));
  box.setAttribute("skinWeight", new BufferAttribute(new Float32Array(many * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
  const mesh = new SkinnedMesh(box, new MeshBasicMaterial());
  root.add(mesh);
  mesh.bind(new Skeleton(bones));
  return { root, upper, lower, hand, prop };
}
const BOARD = [0.14, 0.21, 0.01] as const, at = (o: Object3D) => o.getWorldPosition(new Vector3());

test("FA-E-41: Flaches gilt als Brett, ein Korb und eine leere Hand nicht", () => {
  const plateOf = (a: ReturnType<typeof armWith>) => createPlate(a.root, a.prop);
  assert.ok(plateOf(armWith(BOARD)));
  assert.equal(plateOf(armWith([0.16, 0.19, 0.12], -0.095)), undefined, "Korb");
  const bare = armWith(BOARD);
  bare.root.remove(bare.root.children.find((o) => (o as SkinnedMesh).isSkinnedMesh)!);
  assert.equal(plateOf(bare), undefined, "leere Hand");
});

test("FA-E-41: Trägt die Hand etwas, liegt das Brett auf dem Unterarm, die beschriebene Seite nach unten, auch wenn die Figur sich dreht", () => {
  for (const yaw of [0, 1.2, -2.5]) {
    const { root, upper, lower, hand, prop } = armWith(BOARD), basket = createBasket(root);
    root.rotation.y = yaw; upper.rotation.x = 0.2; lower.rotation.x = -1.7;
    root.updateMatrixWorld(true);
    basket.hang(1);
    root.updateMatrixWorld(true);
    const turn = prop.getWorldQuaternion(new Quaternion()), up = new Vector3(0, 0, -1).applyQuaternion(turn), long = new Vector3(0, 1, 0).applyQuaternion(turn), along = at(hand).sub(at(lower)).normalize();
    assert.ok(up.y > 0.9, `Rückseite nach oben: ${up.y.toFixed(3)}`);
    assert.ok(long.dot(along) > 0.9999, "längs am Unterarm, die Klemme zur Hand");
    const from = at(prop).sub(at(lower)), above = from.dot(up), back = from.dot(along) - BOARD[1] / 2;
    assert.ok(above > 0.036 && above < 0.048, `${above.toFixed(3)} m über dem Knochen`);
    assert.ok(back > 0.05 && back < 0.09, `beginnt ${back.toFixed(3)} m vor dem Ellbogen`);
  }
});

test("FA-E-41: Das Brett kommt ohne Sprung vom Unterarm in die Hand zurück und bleibt dort unberührt", () => {
  const { root, upper, lower, prop } = armWith(BOARD), basket = createBasket(root), inHand = prop.position.clone();
  let last: Vector3 | undefined;
  for (let i = 60; i >= 0; i--) {
    const share = i / 60;
    prop.position.copy(inHand); prop.quaternion.identity();
    upper.rotation.x = 0.2 * share; lower.rotation.x = -1.7 * share;
    root.updateMatrixWorld(true);
    basket.hang(share);
    root.updateMatrixWorld(true);
    const now = at(prop);
    assert.ok(!last || now.distanceTo(last) < 0.02, `bei ${share.toFixed(2)}: ${(now.distanceTo(last ?? now) * 1000).toFixed(0)} mm`);
    last = now;
  }
  assert.ok(prop.position.equals(inHand) && prop.quaternion.equals(new Quaternion()));
});
