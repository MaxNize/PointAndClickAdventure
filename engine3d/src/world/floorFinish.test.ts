// Polierter Boden in den Raumdaten: `floor` in world3d.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Group, Mesh } from "three/webgpu";
import { polishShell } from "../materials/floorPolish.ts";
import { checkFloor, checkWet } from "./floorChecks.ts";
import { formatIssue } from "./issues.ts";
import { composeRooms } from "./room3d.ts";
import { worlds } from "./testWorld.ts";

const base = () => JSON.parse(fs.readFileSync(fileURLToPath(new URL("../../world3d/maschinenraum/base.json", import.meta.url)), "utf8"));
const compose = (floor: unknown, more: Record<string, object> = {}) => {
  const { rooms, issues } = composeRooms({ "world3d/maschinenraum/base.json": base(), "world3d/maschinenraum/effekte.json": { schemaVersion: 1, floor }, ...more });
  return { floor: rooms.get("maschinenraum")?.room.floor, issues: issues.map((i) => `${i.code} ${i.path ?? ""}`) };
};

test("FA-E-33: `floor` steht in effekte.json, denn am gebackenen Licht ändert die Politur nichts", () => {
  assert.deepEqual(compose({ polish: 0.8, wiped: 1, reflect: "alles" }), { floor: { polish: 0.8, wiped: 1, reflect: "alles" }, issues: [] });
  assert.deepEqual(compose(undefined), { floor: undefined, issues: [] });
});

test("FA-E-33: Falsche Werte und ein zweiter Eintrag sind Fehler", () => {
  for (const reflect of ["möbel", "figuren"]) assert.deepEqual(compose({ polish: 0.8, reflect }).issues, ["room3d.invalid floor.reflect"]);
  assert.deepEqual(compose({ polish: 1.2 }).issues, ["room3d.invalid floor.polish"]);
  assert.deepEqual(compose({ polish: 0, reflect: "alles" }).issues, ["room3d.invalid floor"]);
  assert.deepEqual(compose({ polish: 0.5 }, { "world3d/maschinenraum/boden.json": { schemaVersion: 1, floor: { polish: 1 } } }).issues, ["room3d.duplicate-key floor"]);
});

test("FA-E-33: In der Demo spiegelt nur die Rotunde, alle anderen Böden bleiben, wie sie sind", () => {
  assert.deepEqual([...worlds.values()].filter((w) => w.floor).map((w) => w.id), ["foyer"]);
});

test("FA-E-33: Die Politur steht an jedem Netz der Hülle, ohne `floor` als 0, an anderen Assets gar nicht", () => {
  const polishOf = (room: Parameters<typeof polishShell>[0], asset: string) => { const mesh = new Mesh(); polishShell(room, asset, new Group().add(mesh)); return mesh.userData; };
  assert.deepEqual(polishOf({ id: "foyer", floor: { polish: 0.8 } }, "foyer-huelle"), { polish: 0.8, wiped: 0 });
  assert.deepEqual(polishOf({ id: "buehne" }, "buehne-huelle"), { polish: 0, wiped: 0 });
  assert.deepEqual(polishOf({ id: "foyer", floor: { polish: 0.8 } }, "foyer-vitrine"), {});
});

test("FA-E-33: Politur ohne Hülle oder ohne Fliesen darin ist ein Fehler, sonst geschähe still nichts", () => {
  const { rooms } = composeRooms({ "world3d/maschinenraum/base.json": base(), "world3d/maschinenraum/effekte.json": { schemaVersion: 1, floor: { polish: 0.8 } } }), room = rooms.get("maschinenraum")!, shell = "maschinenraum-huelle";
  const found = (composed: typeof room, materials: [string, string[]][]) => checkFloor(composed, new Map(materials)).map(formatIssue);
  assert.deepEqual(found(room, [[shell, ["holz", "fliese"]]]), []);
  assert.deepEqual(found(room, []), [], "noch nicht gebaut, das meldet room3d.asset-missing");
  assert.deepEqual(found({ ...room, room: { ...room.room, floor: undefined } }, [[shell, ["holz"]]]), []);
  assert.deepEqual(found(room, [[shell, ["holz", "putz"]]]), ["world3d/maschinenraum/effekte.json › floor: wirkt nur auf „fliese“, das Material kommt in „maschinenraum-huelle“ nicht vor. Es gibt: holz, putz (room3d.floor-tiles)"]);
  assert.deepEqual(found({ ...room, room: { ...room.room, assets: room.room.assets.filter((a) => a.id !== shell) } }, []), ["world3d/maschinenraum/effekte.json › floor: wirkt nur auf die Hülle des Raums, aber „maschinenraum-huelle“ steht nicht unter „assets“ (room3d.floor-tiles)"]);
});

const TAG = { flag: "tag" }, FLOOR = { polish: 0.85, reflect: "alles" }, MOP = { actor: "putzer", node: "anchor:mopp", width: 0.36 };
const ROOM: [number, number][] = [[200, 200], [600, 200], [600, 500], [200, 500]];

test("FA-E-42: `floor.wet` mit allen Feldern, `matt` hat eine Vorgabe, und ohne `wet` steht nichts davon im Raum", () => {
  const wet = { when: TAG, matt: 0.3, dry: { when: { not: TAG }, area: ROOM }, mop: MOP, prints: 40 };
  assert.deepEqual(compose({ ...FLOOR, wet }), { floor: { ...FLOOR, wet }, issues: [] });
  assert.deepEqual(compose({ ...FLOOR, wet: { when: TAG } }), { floor: { ...FLOOR, wet: { when: TAG, matt: 0.45 } }, issues: [] });
  assert.deepEqual(compose(FLOOR), { floor: FLOOR, issues: [] });
});

test("FA-E-42: Falsche Werte in `floor.wet` sind Fehler an ihrer Stelle", () => {
  const wrong = (wet: object, floor: object = FLOOR) => compose({ ...floor, wet: { when: TAG, ...wet } }).issues;
  assert.deepEqual(wrong({}, { polish: 0.85 }), ["room3d.invalid floor"], "ohne `reflect` sähe man nichts davon");
  assert.deepEqual(wrong({ when: undefined }), ["room3d.invalid floor.wet.when"]);
  assert.deepEqual(wrong({ matt: 1.1 }), ["room3d.invalid floor.wet.matt"]);
  for (const prints of [4, 121]) assert.deepEqual(wrong({ prints }), ["room3d.invalid floor.wet.prints"]);
  for (const width of [0.05, 1.1]) assert.deepEqual(wrong({ mop: { ...MOP, width } }), ["room3d.invalid floor.wet.mop.width"]);
  assert.deepEqual(wrong({ mop: { ...MOP, node: "mopp" } }), ["room3d.invalid floor.wet.mop.node"]);
  assert.deepEqual(wrong({ dry: { when: TAG, area: ROOM.slice(2) } }), ["room3d.invalid floor.wet.dry.area"]);
});

/** Funde an `floor.wet` im Maschinenraum, dort arbeitet nur „putzer“ */
function checked(wet: object, built?: string[]) {
  const { rooms } = composeRooms({ "world3d/maschinenraum/base.json": base(), "world3d/maschinenraum/effekte.json": { schemaVersion: 1, floor: { ...FLOOR, wet: { when: TAG, ...wet } } } });
  const characters = [{ character: "putzer", x: 0, y: 0 }] as unknown as NonNullable<Parameters<typeof checkWet>[1]["characters"]>;
  return checkWet(rooms.get("maschinenraum")!, { characters }, new Map(built && [["putzer", built]])).map((i) => `${i.file} ${i.path}: ${i.message} (${i.code})`);
}
const FILE = "world3d/maschinenraum/effekte.json";

test("FA-E-42: room3d.wet-area, wenn das trockene Stück aus dem Raum ragt oder nicht konvex ist", () => {
  const area = (ring: number[][]) => checked({ dry: { when: TAG, area: ring } });
  assert.deepEqual(area(ROOM), []);
  assert.deepEqual(area([[200, 200], [600, 200], [600, 9000]]), [`${FILE} floor.wet.dry.area: ragt bei [600, 9000] aus dem Raum, erwartet wird eine Fläche innerhalb von „frame.outline“ (room3d.wet-area)`]);
  for (const ring of [[[200, 200], [600, 200], [400, 300], [600, 500], [200, 500]], [[200, 200], [300, 300], [400, 400]]]) assert.match(area(ring).join(), /dry\.area: ist nicht konvex.*\(room3d\.wet-area\)$/);
});

test("FA-E-42: Den Mopp trägt eine Figur des Raums, und sein Knoten steht in ihrem Modell", () => {
  assert.deepEqual(checked({ mop: MOP }), [], "Figur noch nicht gebaut");
  assert.deepEqual(checked({ mop: MOP }, ["anchor:mopp"]), []);
  assert.deepEqual(checked({ mop: { ...MOP, actor: "putzerin" } }), [`${FILE} floor.wet.mop.actor: steht nicht unter „characters“ in room.json. Meintest du „putzer“? (room3d.actor-unknown)`]);
  assert.deepEqual(checked({ mop: MOP }, ["anchor:mop", "hips"]), [`${FILE} floor.wet.mop.node: Knoten „anchor:mopp“ fehlt in putzer.glb. Meintest du „anchor:mop“? (room3d.node-missing)`]);
});
