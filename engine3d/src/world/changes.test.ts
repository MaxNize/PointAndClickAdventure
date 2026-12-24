// Welche Netze sich verwandeln und von wo aus gemessen wird, an einem kleinen Raum.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicNodeMaterial, Object3D } from "three/webgpu";
import { readChange } from "../materials/changeState.ts";
import { createLibrary } from "../materials/library.ts";
import type { MaterialName } from "../materials/names.ts";
import type { RoomMaterial } from "../materials/roomMaterial.ts";
import { fadePiles } from "../features/director/fade.ts";
import { createChanges, type ChangePart } from "./changes.ts";
import type { ChangeLook } from "./effects.ts";

const GOLD: ChangeLook = { color: "#ffd27a", dark: "#7a3a14", rough: 0.2, metal: 1, grain: { scale: 5, strength: 0.2 }, keep: 0.4, edge: { color: "#ff9a3c", strength: 6, width: 0.01 }, ragged: 0.05 };
/** Fünf Würfel übereinander (Kante 10 cm, Mitte bei 0, 1, 2, 2,5 und 3 m), oben eine Kerze. Der Raum steht verschoben und gedreht. */
function room(def: Partial<ChangePart>, more: { calm?: () => boolean } = {}) {
  const library = createLibrary(), base = new Group(), root = new Group(), candle = new Object3D(), arm = new Group();
  base.position.set(5, 0, 2); base.rotation.y = 1;
  candle.position.y = 3.05; arm.position.y = 2;
  const put = (material: string, y: number, parent: Object3D = root) => { const mesh = new Mesh(new BoxGeometry(0.1, 0.1, 0.1), new MeshBasicNodeMaterial({ name: `mat:${material}` })); mesh.position.y = y; parent.add(mesh); return mesh; };
  const meshes = { top: put("stein", 3), arm: put("stein", 0, arm), lamp: put("leuchten-gold", 2.5), low: put("stein", 1), foot: put("messing", 0) };
  root.add(arm); base.add(root, candle);
  library.apply(root);
  const dressed: Mesh[] = [];
  const changes = createChanges({ kopf: { asset: "figur", to: "gold", from: ["emit:kerze"], ...def } }, new Map([["gold", GOLD], ["messing", GOLD]]), {
    base, asset: () => root, node: (name) => (name === "emit:kerze" ? candle : undefined), material: (name: MaterialName) => library.changing(name), changed: (m) => dressed.push(m), ...more,
  });
  return { ...meshes, changes, library, dressed, root };
}
const near = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-6, `${a} statt ${b}`);

test("FA-E-31: Verwandlung: Nur Netze in Reichweite bekommen die zweite Fassung, alle anderen behalten dasselbe Material", () => {
  const { top, arm, lamp, low, foot, library, dressed } = room({ reach: 0.98 });
  for (const mesh of [top, arm]) assert.equal(mesh.material, library.changing("stein"));
  assert.equal(low.material, library.get("stein"));
  assert.equal(foot.material, library.get("messing"));
  assert.equal(lamp.material, library.get("leuchten-gold"));
  assert.deepEqual(dressed, [top, arm]);
  const { run } = readChange(top);
  assert.equal(readChange(arm).run, run);
  assert.ok(run.limited);
  near(run.end, 0.98);
});

test("FA-E-31: Verwandlung: Ohne Reichweite endet sie hinter der letzten Ecke, gemessen in Metern im Raum", () => {
  const { top, foot } = room({}), { run, toRoom } = readChange(top);
  assert.ok(!run.limited);
  near(run.start, Math.hypot(0.05, 0.05));
  near(run.end, Math.hypot(3.1, 0.05, 0.05) + 0.06);
  near(run.origins[0]!.y, 3.05);
  near(toRoom.elements[13], 3);
  near(readChange(foot).toRoom.elements[13], 0);
});

test("FA-E-31: Verwandlung: Was schon aus diesem Stoff ist, bleibt und verschiebt den Anfang nicht", () => {
  const { top, foot, library } = room({ from: "oben", to: "messing" });
  assert.equal(foot.material, library.get("messing"));
  near(readChange(top).run.end, 2.1 + 0.06);
});

test("FA-E-31: Verwandlung: von oben und von unten", () => {
  const down = readChange(room({ from: "oben" }).top).run, up = readChange(room({ from: "unten" }).top).run;
  // Weg = Ort mal Achse plus w: 0 an der ersten Stelle
  assert.deepEqual([down.axis.y, up.axis.y], [-1, 1]);
  near(down.axis.w, 3.05); near(up.axis.w, 0.05);
  near(down.end, 3.1 + 0.06);
});

test("FA-E-31: Verwandlung: Der Stand kommt aus den Antrieben, `force` geht vor, unbekannte Namen sind ein Fehler", () => {
  const { changes, top } = room({}), { run } = readChange(top);
  changes.update(new Map([["kopf", 0.4]]));
  assert.equal(run.at, 0.4);
  changes.force("kopf", 0.8); changes.update(new Map([["kopf", 0.5]]));
  assert.equal(run.at, 0.8);
  changes.force("kopf", undefined); changes.update(new Map());
  assert.equal(run.at, 0);
  assert.throws(() => changes.force("kpof", 1), /kopf/);
});

test("FA-E-31: Verwandlung: Bei „Bewegung verringern“ wechselt der Stoff ohne Lauf, hin wie zurück", () => {
  let calm = true;
  const { changes, top } = room({}, { calm: () => calm }), { run } = readChange(top), at = (v: number) => { changes.update(new Map([["kopf", v]])); return run.at; };
  assert.deepEqual([at(0), at(0.1), at(0.5), at(0.5), at(1), at(1)], [0, 1, 1, 1, 1, 1]);
  assert.deepEqual([at(0.9), at(0.9), at(0)], [0, 0, 0]);
  calm = false;
  assert.equal(at(0.3), 0.3);
});

test("FA-E-31: Verwandlung: Fehlen Ausgangspunkt oder Stoff, bleibt alles, wie es ist", () => {
  assert.deepEqual(room({ from: ["emit:fehlt"] }).dressed, []);
  assert.deepEqual(room({ to: "glod" }).dressed, []);
});

test("FA-E-31: Verwandlung: Ein Teil, das auch ausblendet, verwandelt sich zerschnitten weiter", () => {
  const { root, top, changes } = room({});
  // Zwei Haufen in einem Netz: fade.ts zerschneidet es und klont dabei
  const { position } = top.geometry.attributes;
  for (let i = 0; i < 4; i++) position.setX(i, position.getX(i) + 1);
  top.userData.fade = true;
  const pieces = fadePiles(root).flatMap((p) => p.meshes);
  assert.ok(pieces.length > 1 && !pieces.includes(top), `${pieces.length} Stücke`);
  changes.update(new Map([["kopf", 0.6]]));
  for (const p of pieces) assert.equal(readChange(p).run.at, 0.6);
});

test("FA-E-31: Verwandlung: Instanzen zählen mit ihrem Platz", () => {
  const { library } = room({}), root = new Group(), many = new InstancedMesh(new BoxGeometry(0.1, 0.1, 0.1), library.get("stein"), 2);
  many.setMatrixAt(0, new Matrix4()); many.setMatrixAt(1, new Matrix4().makeTranslation(0, 4, 0));
  root.add(many);
  createChanges({ a: { asset: "a", to: "gold", from: "unten" } }, new Map([["gold", GOLD]]), { base: root, asset: () => root, node: () => undefined, material: (n) => library.changing(n), changed() {} });
  near(readChange(many).run.end, 4.1 + 0.06);
});

test("FA-E-31: Verwandlung: Farbiges Licht färbt den neuen Stoff kaum, auch auf der Kopie zum Ausblenden", () => {
  const { library } = room({}), made = library.changing("stein") as unknown as RoomMaterial, copy = made.clone();
  for (const key of ["mirrorTone", "lampAnswer"] as const) { assert.ok(made[key], key); assert.equal(copy[key], made[key], key); }
});
