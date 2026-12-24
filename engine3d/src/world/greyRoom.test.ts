// Graukästen aus base.json: Lage, Klickkörper, Raumteile und Ablage für Gegenstände, ohne Browser.
import assert from "node:assert/strict";
import test from "node:test";
import { Box3, Group, Raycaster, Vector3, type Mesh, type Object3D } from "three/webgpu";
import type { Room } from "@engine/core/schema/index.ts";
import { buildGrey, buildGreyData, buildSharedGrey, restHeight, standAt } from "./greyRoom.ts";
import { TARGET_LAYER, TARGET_PADDING } from "./greyAsset.ts";
import { createGreyKit } from "./greyKit.ts";
import { noCanvas } from "./noCanvas.ts";
import { baseSchema, type AssetPlacement, type Room3D } from "./schema.ts";

const base = (assets: object[]) => ({ schemaVersion: 1, id: "probe", frame: { position: [0, 0, 0], rotationY: 0, height: 3 }, assets });
const place = (a: object): AssetPlacement => baseSchema.parse(base([{ id: "kiste", ...a }])).assets[0]!;
const room = (assets: object[]) => ({ ...baseSchema.parse(base(assets)) }) as unknown as Room3D;
const def = { hotspots: { "hotspot-kiste": { name: "Kiste" } } } as unknown as Room;
const state = (visible: Record<string, boolean>) => ({ visible: new Map(Object.entries(visible)), world: { flags: new Set<string>(), inventory: new Map() } });

/** Sichtbare Kästen in Raumkoordinaten, ohne Klickkörper und Schrift */
function solid(root: Object3D): Mesh[] {
  const out: Mesh[] = [];
  root.updateMatrixWorld(true);
  root.traverseVisible((o) => { if ((o as Mesh).isMesh && o.userData.target === undefined && o.name !== "beschriftung") out.push(o as Mesh); });
  return out;
}
const close = (v: Vector3, at: [number, number, number]) => assert.ok(v.distanceTo(new Vector3(...at)) < 1e-6, `${v.toArray().join(", ")} statt ${at.join(", ")}`);
const labels = (root: Object3D) => { const out: Object3D[] = []; root.traverse((o) => { if (o.name === "beschriftung") out.push(o); }); return out; };

test("FA-E-40: Graukasten steht und dreht sich mit seinem Asset wie eine GLB", (t) => {
  noCanvas(t);
  const a = place({ at: [400, 200], elevation: 0.5, rotationY: 90, grey: [{ box: [2, 1, 0.5], at: [1, 0.5, 0] }, { box: [0.4, 0.2, 0.2], at: [0, 1.1, 0], turn: -90, color: "#8a6a4a" }] });
  const { root } = buildGrey(createGreyKit(), room([{ id: "kiste" }]), def, a), [first, second] = solid(root);
  // 90 Grad gegen den Uhrzeigersinn: Was im Asset rechts liegt, liegt im Raum hinten.
  close(first!.getWorldPosition(new Vector3()), [2, 1, 0]);
  close(new Box3().setFromObject(first!).getSize(new Vector3()), [0.5, 1, 2]);
  close(new Box3().setFromObject(second!).getSize(new Vector3()), [0.4, 0.2, 0.2]);
  assert.equal((second!.material as unknown as { color: { getHexString(): string } }).color.getHexString(), "8a6a4a");
  // Dieselbe Rechnung wie für ein leeres Modell an diesem Platz
  const glb = new Group(), corner = new Group();
  glb.add(corner); corner.position.set(1, 0.5, 0); standAt(glb, a); glb.updateMatrixWorld(true);
  close(first!.getWorldPosition(new Vector3()), corner.getWorldPosition(new Vector3()).toArray());
});

test("FA-E-40: ein Klickkörper je Hotspot über alle seine Kästen, der Strahl trifft jeden davon", (t) => {
  noCanvas(t);
  const asset = buildGreyData(createGreyKit(), place({ grey: [{ box: [0.4, 1, 0.4], at: [-1, 0.5, 0], hotspot: "hotspot-kiste" }, { box: [1, 0.2, 0.2], at: [1, 0.1, 0], turn: 90, hotspot: "hotspot-kiste" }, { box: [0.2, 0.2, 0.2], at: [0, 0.1, 0] }] }), def.hotspots);
  asset.root.updateMatrixWorld(true);
  const body = asset.node("hotspot:hotspot-kiste") as Mesh, ray = new Raycaster();
  assert.equal(body.userData.target, "hotspot-kiste");
  ray.layers.set(TARGET_LAYER);
  const hit = (x: number, y: number) => { ray.set(new Vector3(x, y, 5), new Vector3(0, 0, -1)); return ray.intersectObject(asset.root, true).length > 0; };
  assert.deepEqual([hit(-1, 0.9), hit(1, 0.1), hit(0, 0.1)], [true, true, false], "nur die Kästen des Hotspots");
  assert.deepEqual([hit(1 + 0.1 + TARGET_PADDING - 0.01, 0.1), hit(1.3, 0.1)], [true, false], "gedreht und ringsum etwas größer");
  close(body.position, new Box3().setFromObject(body).getCenter(new Vector3()).toArray());
  assert.equal(labels(asset.root).length, 1, "eine Schrift je Hotspot");
});

test("FA-E-40: `part` schaltet den Kasten, der Klickkörper bleibt", (t) => {
  noCanvas(t);
  const asset = buildGreyData(createGreyKit(), place({ grey: [{ box: [1, 1, 1], at: [0, 0.5, 0], hotspot: "hotspot-kiste", part: "zu" }, { box: [1, 0.1, 1], at: [0, 0.05, 0], part: "auf" }] }));
  const sizes = () => solid(asset.root).map((m) => new Box3().setFromObject(m).getSize(new Vector3()).y);
  asset.grey.sync(state({ zu: true, auf: false }), { snap: true });
  assert.deepEqual(sizes(), [1]);
  asset.grey.sync(state({ zu: false, auf: true }));
  assert.deepEqual(sizes().map((y) => y.toFixed(1)), ["0.1"]);
  const ray = new Raycaster(new Vector3(0, 0.5, 5), new Vector3(0, 0, -1));
  ray.layers.set(TARGET_LAYER);
  assert.equal(ray.intersectObject(asset.root, true)[0]?.object.userData.target, "hotspot-kiste");
});

test("FA-E-40: die Schrift steht auf der Seite, die nach vorn zeigt", (t) => {
  noCanvas(t);
  for (const [rotationY, turn] of [[0, 0], [90, 0], [180, 0], [-90, 0], [90, 90], [20, -110]] as const) {
    const a = place({ rotationY, grey: [{ box: [2, 1, 0.6], at: [0, 0.5, 0], turn }] }), { root } = buildGrey(createGreyKit(), room([{ id: "kiste" }]), def, a);
    root.updateMatrixWorld(true);
    const [text] = labels(root), normal = text!.getWorldDirection(new Vector3());
    assert.ok(normal.z > 0.7, `Asset ${rotationY}, Kasten ${turn}: ${normal.toArray().join(", ")}`);
    assert.ok(text!.getWorldPosition(new Vector3()).z > 0.29, "vor dem Kasten");
  }
});

test("FA-E-40: Asset ohne Modell und ohne Kasten bleibt leer, in den Räumen aus greybox.ts ist ein fremdes Asset ein Fehler", () => {
  const { root } = buildGrey(createGreyKit(), room([{ id: "kiste" }]), def, { id: "kiste" });
  assert.equal(root.children.length, 0);
  assert.throws(() => buildGrey(createGreyKit(), { ...room([{ id: "kiste" }]), id: "werkstatt" }, def, { id: "kiste" }), /asset\.unknown/);
});

test("FA-E-40: ein Asset an derselben Stelle in zwei Räumen steht einmal da, ohne eigenen Platz", (t) => {
  noCanvas(t);
  const here = room([{ id: "kiste", at: [100, 100] }]), there = room([{ id: "kiste", at: [100, 100], grey: [{ box: [1, 1, 1], at: [0, 0.5, 0] }] }]);
  const asset = buildSharedGrey(createGreyKit(), [here, there], "kiste")!;
  assert.equal(solid(asset.root).length, 1);
  close(asset.root.position, [0, 0, 0]);
  assert.equal(buildSharedGrey(createGreyKit(), [here], "kiste"), undefined);
});

test("FA-E-40: ein Gegenstand liegt auf dem höchsten Kasten unter ihm, nicht auf der Lampe darüber", () => {
  const table = { id: "tisch", at: [400, 200], rotationY: 90, elevation: 0.1, grey: [{ box: [2, 0.1, 0.6], at: [0, 0.7, 0] }, { box: [0.2, 0.7, 0.2], at: [0, 0.35, 0] }] };
  const lamp = { id: "lampe", at: [400, 200], grey: [{ box: [0.3, 0.3, 0.3], at: [0, 2.2, 0] }] };
  const lid = { id: "deckel", at: [400, 200], grey: [{ box: [0.3, 0.3, 0.3], at: [0, 1.2, 0], part: "auf" }] };
  const world = room([table, lamp, lid]), high = (x: number, y: number) => Number(restHeight(world, [x, y]).toFixed(6));
  assert.equal(high(400, 200), 0.85);
  assert.equal(high(400, 380), 0.85, "der Tisch steht quer: lang in y …");
  assert.equal(high(580, 200), 0, "… und schmal in x");
  assert.equal(restHeight({ ...world, frame: { ...world.frame, floor: [{ h: 0.4 }] } }, [1000, 800]), 0.4, "sonst auf dem Boden");
});

test("FA-E-40: Schema: Tippfehler und falsche Maße nennen die Stelle", () => {
  const errors = (g: object) => baseSchema.safeParse(base([{ id: "kiste", grey: [g] }])).error?.issues.map((i) => `${i.path.join(".")}: ${i.message}`) ?? [];
  assert.deepEqual(errors({ box: [1, 1, 1], at: [0, 0.5, 0] }), []);
  assert.match(errors({ box: [1, 1, 1], at: [0, 0.5, 0], farbe: "#ffffff" })[0]!, /^assets\.0\.grey\.0: unbekannter Schlüssel „farbe“, erlaubt: box, at, turn, hotspot, part, color$/);
  assert.match(errors({ box: [1, 0, 1], at: [0, 0.5, 0] })[0]!, /^assets\.0\.grey\.0\.box\.1: /);
  assert.match(errors({ box: [1, 1, 1], at: [0, 0.5, 0], color: "rot" })[0]!, /^assets\.0\.grey\.0\.color: /);
});
