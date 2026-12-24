// Laufwerk in der Szene: aus Knotennamen werden Beine, der Raumteil schickt es los, und die Prüfung findet falsche Verweise.
import assert from "node:assert/strict";
import test from "node:test";
import { Group, Object3D, Vector3 } from "three";
import type { LoadedAsset } from "./assets.ts";
import { createRoomFrame } from "./roomFrame.ts";
import type { ComposedRoom } from "./room3d.ts";
import type { Room3D } from "./schema.ts";
import { LEGS } from "./walk/testWalker.ts";
import { checkWalkers } from "./walkerChecks.ts";
import { walksOf, walker, type WalkerDef } from "./walkerSchema.ts";
import { createWalkers } from "./walkers.ts";

const NAMES = ["l1", "l2", "l3", "r1", "r2", "r3"];
const DEF: WalkerDef = walker.parse({
  asset: "kiste", body: "pivot:rumpf", legs: Object.fromEntries(NAMES.map((n, i) => [n, LEGS[i]!.phase])),
  path: [[0, 400], [4000, 400]], speed: 2, stride: 1.6, give: 0.04, kneel: { depth: 0.4, sec: 2 },
  swings: [{ node: "pivot:lampe", hz: 1, damping: 0.1, max: 30, arm: [0, -0.3, 0], hangs: true }],
});

/** Kiste mit sechs Beinen aus lauter leeren Knoten */
function build(): LoadedAsset {
  const root = new Group(), nodes = new Map<string, Object3D>();
  const add = (name: string, under: Object3D, x: number, y: number, z: number) => { const o = new Object3D(); o.position.set(x, y, z); under.add(o); nodes.set(name, o); return o; };
  const body = add("pivot:rumpf", root, 0, 1.2, 0);
  add("pivot:lampe", body, 0, 0.1, 1.8);
  NAMES.forEach((n, i) => {
    const l = LEGS[i]!, hip = add(`pivot:${n}-huefte`, body, l.hip[0], l.hip[1], l.hip[2]), thigh = add(`pivot:${n}-schenkel`, hip, l.arm[0], 0, 0), shin = add(`pivot:${n}-schiene`, thigh, l.thigh, 0, 0), rod = add(`pivot:${n}-stab`, shin, 0, -0.6, 0), foot = add(`pivot:${n}-fuss`, rod, 0, 0.6 - l.shin, 0);
    add(`pivot:${n}-kolben-1`, hip, 0.05, -0.2, 0);
    add(`pivot:${n}-stange-1`, thigh, 0.4, -0.05, 0);
    add(`anchor:${n}-sohle`, foot, 0, -l.ankle, 0);
    // Ruhelage: Der Fuß steht auf seinem Platz
    hip.rotation.y = Math.atan2(-(l.z - l.hip[2]), l.x - l.hip[0]);
  });
  return { root, node: (name) => nodes.get(name), clips: [] };
}
const FRAME: Room3D["frame"] = { position: [0, 0, 0], rotationY: 0, height: 4, floor: [{ h: 0.5 }] };
const room = (def: WalkerDef): Room3D => ({ id: "hof", frame: FRAME, assets: [{ id: "kiste" }], parts: {}, signals: {}, walkers: { wagen: def } }) as unknown as Room3D;

test("FA-E-31: Ein Raumteil schickt es los, es läuft auf dem Boden zum Ende seines Wegs und kniet", () => {
  const asset = build(), walkers = createWalkers(room(DEF), createRoomFrame(FRAME), () => asset);
  walkers.sync(new Map([["wagen", { on: false, kneel: false }]]), { snap: true });
  walkers.update(1); walkers.apply();
  assert.deepEqual(asset.root.position.toArray(), [0, 0.5, 2], "wartet am Anfang");
  walkers.sync(new Map([["wagen", { on: true, kneel: true }]]), {});
  for (let i = 0; i < 60 * 20; i++) { walkers.update(1 / 60); walkers.apply(); }
  assert.ok(asset.root.position.distanceTo(new Vector3(20, 0.5, 2)) < 1e-6, asset.root.position.toArray().join());
  assert.ok(Math.abs(asset.node("pivot:rumpf")!.position.y - 0.8) < 1e-3, "kniet 40 cm tiefer");
  assert.ok(Math.abs(asset.root.rotation.y - Math.PI / 2) < 1e-9, "blickt in Fahrtrichtung");
});

test("FA-E-31: Die Sohle jeder GLB steht genau dort, wo das Laufwerk sie rechnet, und Kolben zielen auf ihre Stange", () => {
  const asset = build(), walkers = createWalkers(room(DEF), createRoomFrame(FRAME), () => asset), w = walkers.all.get("wagen")!, at = new Vector3(), to = new Vector3();
  walkers.sync(new Map([["wagen", { on: true, kneel: false }]]), {});
  for (let i = 0; i < 300; i++) {
    walkers.update(1 / 60); walkers.apply(); asset.root.updateMatrixWorld(true);
    NAMES.forEach((n, k) => assert.ok(asset.node(`anchor:${n}-sohle`)!.getWorldPosition(at).distanceTo(w.legs[k]!.sole) < 1e-4, `${n} daneben um ${at.distanceTo(w.legs[k]!.sole)}`));
    const rod = asset.node("pivot:l1-stange-1")!, tube = asset.node("pivot:l1-kolben-1")!;
    to.copy(tube.worldToLocal(rod.getWorldPosition(at))).normalize();
    assert.ok(to.x > 0.99999, "Der Zylinder zeigt an der Stange vorbei");
  }
});

test("FA-E-31: Laden stellt ans Ende, ohne Raumteil läuft es beim Betreten los, ohne Modell fährt nur der Kasten", () => {
  const asset = build(), walkers = createWalkers(room(DEF), createRoomFrame(FRAME), () => asset);
  walkers.sync(new Map([["wagen", { on: true, kneel: false }]]), { snap: true }); walkers.apply();
  assert.equal(asset.root.position.x, 20);
  walkers.sync(new Map(), { snap: true }); walkers.apply();
  assert.equal(asset.root.position.x, 0);
  const box: LoadedAsset = { root: new Group(), node: () => undefined, clips: [] }, grey = createWalkers(room(DEF), createRoomFrame(FRAME), () => box);
  grey.sync(new Map(), { snap: true });
  for (let i = 0; i < 300; i++) grey.update(1 / 60);
  grey.apply();
  assert.ok(box.root.position.x > 5 && Math.abs(box.root.position.y - 0.5) < 0.1);
});

test("FA-E-31: Nach dem Überspringen einer Szene steht es am Ziel, was kein Raumteil schickt, läuft weiter", () => {
  const asset = build(), walkers = createWalkers(room(DEF), createRoomFrame(FRAME), () => asset), on = new Map([["wagen", { on: true, kneel: true }]]);
  walkers.sync(on, {}); walkers.update(1);
  walkers.sync(on, { arrive: true }); walkers.apply();
  assert.deepEqual([asset.root.position.x, walkers.all.get("wagen")!.kneeling], [20, 1]);
  walkers.sync(new Map(), { snap: true }); walkers.update(1);
  walkers.sync(new Map(), { arrive: true }); walkers.apply();
  assert.ok(asset.root.position.x > 0 && asset.root.position.x < 2, `steht bei ${asset.root.position.x} m`);
});

test("FA-E-31: Ein Sprung um 8 s stellt es genau dorthin, wo es nach 8 s in Bildern steht", () => {
  const ways = [[8], Array.from({ length: 480 }, () => 1 / 60)].map((frames) => {
    const asset = build(), walkers = createWalkers(room(DEF), createRoomFrame(FRAME), () => asset);
    walkers.sync(new Map([["wagen", { on: true, kneel: true }]]), {});
    for (const sec of frames) walkers.update(sec);
    walkers.apply();
    return asset.root.position;
  });
  assert.ok(ways[0]!.x > 10 && ways[0]!.distanceTo(ways[1]!) < 1e-6, `${ways[0]!.x} statt ${ways[1]!.x} m`);
});

test("FA-E-31: Zwei Antriebe für dasselbe Ding ergänzen sich", () => {
  const drive = (on: boolean, kneel?: boolean) => ({ on, drive: { do: "walk", walker: "wagen", ...(kneel && { kneel }) } });
  assert.deepEqual(walksOf([drive(true), drive(false, true)]).get("wagen"), { on: true, kneel: false });
  assert.deepEqual(walksOf([drive(true), drive(true, true)]).get("wagen"), { on: true, kneel: true });
  assert.equal(walksOf([{ on: true, drive: { do: "show" } }]).size, 0);
});

test("FA-E-31: Die Prüfung nennt fehlende Knoten, falsche Verweise, einen Weg ohne Länge und Knien ohne Tiefe", () => {
  const known = NAMES.flatMap((n) => [...["huefte", "schenkel", "schiene", "fuss"].map((p) => `pivot:${n}-${p}`), `anchor:${n}-sohle`]).concat("pivot:rumpf", "pivot:lampe");
  const check = (r: Room3D, nodes = known) => checkWalkers({ room: r, origins: new Map() } as unknown as ComposedRoom, new Map([["kiste", nodes]])).map((i) => i.code);
  assert.deepEqual(check(room(DEF)), []);
  assert.deepEqual(check(room(DEF), known.filter((n) => n !== "pivot:l2-fuss" && n !== "pivot:lampe")), ["walk.node-missing", "walk.node-missing"]);
  assert.deepEqual(check(room({ ...DEF, asset: "karren" })), ["room3d.ref-missing"]);
  assert.deepEqual(check(room({ ...DEF, path: [[400, 20], [400, 20]] })), ["walk.path-empty"]);
  const upright = { ...DEF, kneel: undefined }, wants = (w: string) => ({ ...room(upright), parts: { da: { drives: [{ do: "walk", walker: w, kneel: true }] } } }) as unknown as Room3D;
  assert.deepEqual(check(wants("wagen")), ["walk.kneel-missing"]);
  assert.deepEqual(check(wants("wagn")), ["room3d.ref-missing"]);
  assert.equal(walker.safeParse({ ...DEF, legs: { a: 0, b: 0.7, c: 0 } }).success, false, "Bein hängt am Start in der Luft");
});
