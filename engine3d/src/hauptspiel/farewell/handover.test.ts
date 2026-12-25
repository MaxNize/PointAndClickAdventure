// Übergabe der Box im Abschied (FA-E-41), an der echten Haut der gebauten Figuren gemessen: Wessen Finger liegen wann woran?
import assert from "node:assert/strict";
import test from "node:test";
import { Vector3, type Object3D, type SkinnedMesh } from "three/webgpu";
import type { ActorView } from "../../world/actorTypes.ts";
import { readBuilt } from "../../world/testMeshes.ts";
import { createCarrier } from "../../features/director/scenes/gives/carrier.ts";
import { createPass, HANDOVER } from "../../features/director/scenes/gives/pass.ts";

const FRAME = 1 / 60, FINGERS = ["index", "middle", "ring", "pinky"], p = new Vector3();
/** Kasten der Box: unten breiter, der Deckel steht etwas über (assets-src/box-der-mutter/{body,lid}.ts) */
function apart({ x, y, z }: Vector3): number {
  const lid = y > 0.0888, k = lid ? 1 : 1 + 0.03 * (1 - Math.max(0, y) / 0.0888), a = Math.abs(x) - (lid ? 0.1105 : 0.1063 * k), b = Math.max(-y, y - 0.141), c = Math.abs(z) - (lid ? 0.0785 : 0.0763 * k);
  return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c));
}
async function person(id: string, x: number, yaw: number) {
  const root = await readBuilt(id), carrier = createCarrier(root), rest: (() => void)[] = [], skins: SkinnedMesh[] = [];
  root.position.set(x, 0, 2.2); root.rotation.y = yaw;
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) skins.push(o as SkinnedMesh); else if (o !== root) { const at = o.position.clone(), turn = o.quaternion.clone(); rest.push(() => { o.position.copy(at); o.quaternion.copy(turn); }); } });
  /** Punkte der Haut am letzten Glied je Finger */
  const tips = (["l", "r"] as const).flatMap((side) => FINGERS.map((f) => ({ name: `${id} ${f}_${side}`, points: skins.flatMap((mesh) => {
    const { skinIndex, skinWeight } = mesh.geometry.attributes, bone = mesh.skeleton.bones.findIndex((b) => b.name === `${f}_${side}_2`);
    return Array.from({ length: skinIndex!.count }, (_, i) => i).filter((i) => skinIndex!.getX(i) === bone && skinWeight!.getX(i) > 0.9).map((i) => ({ mesh, i }));
  }) })));
  return { root, carrier, view: { root, lookAt() {} } as unknown as ActorView, rest: () => { for (const back of rest) back(); root.updateMatrixWorld(true); }, tips };
}
/** Kleinster Abstand der Kuppe von der Box in mm, innen negativ */
const gap = (box: Object3D, points: { mesh: SkinnedMesh; i: number }[]) => Math.min(...points.map(({ mesh, i }) => apart(box.worldToLocal(mesh.localToWorld(mesh.getVertexPosition(i, p))))) ) * 1000;

test("FA-E-41: Vitas Finger tragen die Box von unten, bevor Cura loslässt, und liegen danach genauso an ihr", async () => {
  const [cura, vita, box] = [await person("cura-lana-adoptivmutter", 2.25, Math.PI / 2), await person("vita", 3.05, -Math.PI / 2), await readBuilt("box-der-mutter")], pass = createPass(box, { from: "beide", to: "beide" }, cura, vita);
  let missed = 0;
  const START = -4, run = (from: number, to: number) => { for (let i = Math.round(from / FRAME); i < Math.round(to / FRAME); i++) { for (const who of [cura, vita]) who.rest(); pass.update(FRAME, { shown: true, offers: true, given: i >= 0, stowed: false }, i * FRAME === START); for (const who of [cura, vita]) { who.carrier.settle(); who.root.updateMatrixWorld(true); } box.updateMatrixWorld(true); missed = Math.max(missed, pass.missed); } };
  const touch = (who: typeof cura, when: string) => { for (const { name, points } of who.tips) { assert.ok(points.length > 20, name); const mm = gap(box, points); assert.ok(mm > -3 && mm < 2, `${when}, ${name}: ${mm.toFixed(1)} mm von der Box`); } };
  const [together, alone] = HANDOVER.both;
  run(START, 0);
  touch(cura, "Cura streckt sie hin");
  for (const { name, points } of vita.tips) assert.ok(gap(box, points) > 100, `${name} ist noch nicht da`);
  run(0, together);
  for (const who of [cura, vita]) touch(who, "beide halten sie");
  run(together, alone);
  for (const who of [cura, vita]) touch(who, "kurz bevor Cura loslässt");
  run(alone, HANDOVER.give);
  touch(vita, "Vita trägt sie");
  for (const { name, points } of cura.tips) assert.ok(gap(box, points) > 50, `${name} hat losgelassen`);
  assert.ok(missed < 0.001, `eine Hand greift ${(missed * 1000).toFixed(1)} mm daneben`);
});
test("FA-E-41: Streckt Cura die Box hin, hängt Vita den Kolben mit der Hand in die Schlaufe, er schwebt nie allein durch die Luft", async () => {
  const [cura, vita, box] = [await person("cura-lana-adoptivmutter", 2.25, Math.PI / 2), await person("vita", 3.05, -Math.PI / 2), await readBuilt("box-der-mutter")], pass = createPass(box, { from: "beide", to: "beide" }, cura, vita);
  const flask = vita.root.getObjectByName("prop_r")!, hand = vita.root.getObjectByName("hand_r")!, hips = vita.root.getObjectByName("hips")!, loop = hips.children.find((o) => (o.userData.name ?? o.name) === "anchor:guertel")!;
  const at = (o: Object3D) => o.getWorldPosition(new Vector3());
  vita.rest();
  const inHand = flask.position.clone();
  let last = at(flask), held = 0, hangs = 0;
  // 2 s zwischen „Die ist nur für dich.“ und der Übergabe, danach die ganze Übergabe
  for (let i = -60; i < 330; i++) {
    for (const who of [cura, vita]) who.rest();
    pass.update(FRAME, { shown: true, offers: i >= 0, given: i >= 120, stowed: false }, i === -60);
    for (const who of [cura, vita]) { who.carrier.settle(); who.root.updateMatrixWorld(true); }
    const now = at(flask), off = [now.distanceTo(hand.localToWorld(inHand.clone())), now.distanceTo(at(loop))];
    assert.ok(Math.min(...off) < 0.004, `${(i * FRAME).toFixed(2)} s: ${off.map((v) => (v * 1000).toFixed(0)).join(" und ")} mm neben Hand und Schlaufe`);
    assert.ok(now.distanceTo(last) < 0.02, `${(i * FRAME).toFixed(2)} s: ${(now.distanceTo(last) * 1000).toFixed(0)} mm in einem Bild`);
    last = now;
    if (off[1]! < 0.004) hangs++; else held++;
  }
  assert.ok(held > 60 && hangs > 200, `${held} Bilder in der Hand, ${hangs} am Gürtel`);
});
