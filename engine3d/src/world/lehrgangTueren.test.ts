// Türen des Lehrgangs: Sie passen in den engen Gang, geschlossen wie offen.
import assert from "node:assert/strict";
import { test } from "node:test";
import { Box3, MathUtils, type Mesh, type Object3D, Vector3 } from "three";
import { createKit } from "../../assets-src/kit/index.ts";
import { PLATE } from "../../assets-src/lehrgang-huelle/measures.ts";
import library from "../../assets-src/tuer-bibliothek/index.ts";
import professor from "../../assets-src/tuer-professorenzimmer/index.ts";
import { GAMES } from "../../tools/lib/games.mjs";
import { loadGame } from "./loadGame.ts";

const { doors } = loadGame(GAMES.kapitel1!).worlds.get("lehrgang")!;

/** Was im Gang steht: Die Bekleidung auf der anderen Seite der Wand zählt nicht mit */
function inGang(root: Object3D): Box3 {
  const out = new Box3(), at = new Vector3();
  root.traverse((o) => {
    const points = (o as Mesh).geometry?.attributes.position;
    for (let i = 0; i < (points?.count ?? 0); i++) if (o.localToWorld(at.fromBufferAttribute(points!, i)).z > -0.1) out.expandByPoint(at);
  });
  return out;
}
for (const [id, def, x, left] of [["tuer-professorenzimmer", professor, 4.9, 4.255], ["tuer-bibliothek", library, 7.6, 6.82]] as const) {
  test(`FA-E-40: ${id} passt zwischen Nachbarn, Rähm und Laufweg, das offene Blatt stößt nirgends an`, async () => {
    const root = await def.build(createKit(id).kit), leaf = root.getObjectByName("pivot:tuerblatt")!, solid: Object3D[] = root.children.filter((o) => !o.name.startsWith("hotspot:"));
    root.updateMatrixWorld(true);
    const box = solid.reduce((all, o) => all.union(inGang(o)), new Box3());
    assert.ok(box.min.x + x > left, `reicht links bis x ${(box.min.x + x).toFixed(3)}, Nachbar bis ${left}`);
    assert.ok(box.max.y < PLATE.y - PLATE.h / 2, `reicht bis y ${box.max.y.toFixed(3)}`);
    assert.ok(box.max.z < 0.16, `steht ${box.max.z.toFixed(3)} vor`);
    const angle = Object.values(doors).find((d) => d.asset === id)!.leaf!;
    leaf.rotation.y = MathUtils.degToRad(angle);
    root.updateMatrixWorld(true);
    const open = new Box3().setFromObject(leaf, true);
    assert.ok(open.min.x > -0.6 && open.min.z > -0.12 && open.max.z < 1.12, `offen: x ${open.min.x.toFixed(2)}, z ${open.min.z.toFixed(2)} bis ${open.max.z.toFixed(2)}`);
  });
}
