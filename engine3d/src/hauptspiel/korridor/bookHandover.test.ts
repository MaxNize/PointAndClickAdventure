// Guttas Rezeptbuch im Korridor (FA-E-41, FA-E-40), an der echten Haut der gebauten Figuren gemessen: Das Klemmbrett liegt auf seinem
// Unterarm, das Buch liegt in den Händen, nichts steckt im Körper und nichts springt. Orte und Zeiten kommen aus den Daten des Raums.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { AnimationMixer, Box3, Vector3, type Matrix4, type Object3D, type SkinnedMesh } from "three/webgpu";
import type { ActorView } from "../../world/actorTypes.ts";
import { readBuilt, readBuiltAll } from "../../world/testMeshes.ts";
import { createCarrier } from "../../features/director/scenes/gives/carrier.ts";
import { createPass, HANDOVER } from "../../features/director/scenes/gives/pass.ts";

type Point = { mesh: SkinnedMesh; i: number };
type Room = { characters: { character: string; x: number; y: number; walkTo: { x: number; y: number } }[] };
const FRAME = 1 / 60, METERS = 1 / 200, GUTTA = "cognitio-gutta-professor", p = new Vector3();
const read = (file: string): unknown => JSON.parse(readFileSync(new URL(`../../../hauptspiel/content/${file}`, import.meta.url), "utf8"));
const { x, y, walkTo } = (read("rooms/korridor/room.json") as Room).characters.find((c) => c.character === GUTTA)!, apart = Math.hypot(walkTo.x - x, walkTo.y - y) * METERS;

async function person(id: string, at: number, yaw: number) {
  const { scene: root, animations } = await readBuiltAll(id), mixer = new AnimationMixer(root), carrier = createCarrier(root), skins: SkinnedMesh[] = [];
  root.position.x = at; root.rotation.y = yaw;
  root.traverse((o) => { if ((o as SkinnedMesh).isSkinnedMesh) skins.push(o as SkinnedMesh); });
  const idle = mixer.clipAction(animations.find((c) => c.name === "idle")!);
  /** Ecken, die überwiegend an einem Gelenk hängen, dessen Name passt */
  const points = (joint: RegExp): Point[] => skins.flatMap((mesh) => {
    const { skinIndex, skinWeight } = mesh.geometry.attributes, fits = mesh.skeleton.bones.map((b) => joint.test(b.name)), share = (i: number) => [0, 1, 2, 3].reduce((sum, k) => sum + (fits[skinIndex!.getComponent(i, k)] ? skinWeight!.getComponent(i, k) : 0), 0);
    return Array.from({ length: skinIndex!.count }, (_, i) => i).filter((i) => share(i) > 0.5).map((i) => ({ mesh, i }));
  });
  return { root, carrier, points, view: { root, lookAt() {} } as unknown as ActorView, /** Wie im Spiel beginnt jedes Bild mit der reinen Bewegung, ohne die Griffe des letzten. */
    pose(t: number) { mixer.stopAllAction(); idle.reset().play(); mixer.setTime(t % idle.getClip().duration); root.updateMatrixWorld(true); } };
}
const inWorld = ({ mesh, i }: Point) => mesh.localToWorld(mesh.getVertexPosition(i, p));
/** Kleinster Abstand (mm) der Punkte von einem Kasten im Bezug `to`, innen negativ */
function gap(points: readonly Point[], box: Box3, to: Matrix4): number {
  const half = box.getSize(new Vector3()).multiplyScalar(0.5), mid = box.getCenter(new Vector3());
  return 1000 * Math.min(...points.map((point) => {
    const [a, b, c] = inWorld(point).applyMatrix4(to).sub(mid).toArray().map((v, k) => Math.abs(v) - half.getComponent(k)) as [number, number, number];
    return Math.hypot(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(0, Math.max(a, b, c));
  }));
}

/** Meldet, wenn etwas von einem Bild zum nächsten springt */
function stepsOf() {
  const last = new Map<string, Vector3>();
  return (t: number, things: Record<string, Object3D>) => {
    for (const [name, o] of Object.entries(things)) {
      const now = o.getWorldPosition(new Vector3()), step = now.distanceTo(last.get(name) ?? now);
      assert.ok(step < 0.02, `${t.toFixed(2)} s: ${name} springt ${(step * 1000).toFixed(0)} mm`);
      last.set(name, now);
    }
  };
}

test("FA-E-41: Gutta reicht Vita das Rezeptbuch, das Klemmbrett liegt dabei auf seinem Unterarm, nichts steckt im Körper", async () => {
  assert.ok(apart >= 0.7 && apart <= 0.8, `${apart.toFixed(2)} m auseinander`);
  const [gutta, vita, book] = [await person(GUTTA, 0, Math.PI / 2), await person("vita", apart, -Math.PI / 2), await readBuilt("rezeptbuch")], size = new Box3().setFromObject(book);
  const pass = createPass(book, { from: "beide", to: "beide" }, gutta, vita), prop = gutta.root.getObjectByName("prop_l")!, BODY = /^(?!prop|brett|hand|index|middle|ring|pinky|thumb|forearm)/;
  gutta.pose(0);
  const board = new Box3().setFromPoints(gutta.points(/^prop_l$/).map((q) => prop.worldToLocal(inWorld(q)).clone())), around = { board: gutta.points(/^(?!prop|brett)/), gutta: gutta.points(BODY), vita: vita.points(BODY) };
  const calm = stepsOf(), START = -4;
  let missed = 0;
  for (let i = START / FRAME; i < 4.2 / FRAME; i++) {
    const t = i * FRAME, inv = (o: Object3D) => o.matrixWorld.clone().invert();
    for (const who of [gutta, vita]) who.pose(t - START);
    pass.update(FRAME, { shown: true, offers: t >= -2.5, given: i >= 0, stowed: false }, t === START);
    for (const who of [gutta, vita]) { who.carrier.settle(); who.root.updateMatrixWorld(true); }
    book.updateMatrixWorld(true);
    missed = Math.max(missed, pass.missed);
    calm(t, { Brett: prop, Buch: book });
    if (i % 20) continue;
    for (const who of ["gutta", "vita"] as const) assert.ok(gap(around[who], size, inv(book)) > 1, `${t.toFixed(2)} s: Buch steckt in ${who}`);
    if (t < HANDOVER.both[1]) { const mm = gap(around.board, board, inv(prop)); assert.ok(mm > 0 && mm < 12, `${t.toFixed(2)} s: Brett ${mm.toFixed(1)} mm vom Körper`); }
  }
  assert.ok(missed < 0.002, `eine Hand greift ${(missed * 1000).toFixed(1)} mm daneben`);
});
