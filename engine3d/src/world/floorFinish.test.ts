// Polierter Boden in den Raumdaten: `floor` in world3d.
import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { Group, Mesh } from "three/webgpu";
import { polishShell } from "../materials/floorPolish.ts";
import { checkFloor } from "./floorChecks.ts";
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
