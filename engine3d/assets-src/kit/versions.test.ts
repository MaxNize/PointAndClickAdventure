import assert from "node:assert/strict";
import test from "node:test";
import type { Object3D } from "three";
import { indexNodes, loadGlb } from "../../src/world/assets.ts";
import { paintedUnder, showVersions } from "../../src/world/paintedVersions.ts";
import type { Palettes } from "../../src/world/palettes.ts";
import { buildAsset } from "./export.ts";
import type { AssetDef, Kit } from "./types.ts";

const HOURS = ["tag", "abend"], palettes = new Map([["nigredo", {}], ["albedo", {}], ["winter", { base: "albedo" }]]) as unknown as Palettes["palettes"];
const defOf = (build: (kit: Kit) => Object3D): AssetDef => ({ id: "aussicht", budget: { triangles: 1000, size: [1, 1, 1] }, build: (kit: Kit) => { kit.ambient(false); return build(kit); } }) as unknown as AssetDef;
const box = (kit: Kit) => kit.mesh(kit.bevelBox(1, 1, 1), "stein");
const views = (kit: Kit) => kit.group(...HOURS.map((h) => kit.part(h, kit.palette("nigredo", box(kit)), kit.palette("albedo", box(kit)))));
const plain = (kit: Kit) => kit.group(...HOURS.map((h) => kit.part(h, box(kit))));

test("FA-E-55: Der Bericht nennt je Teil seine Fassungen, ein Asset ohne Fassungen hat das Feld nicht, und doppelt im selben Teil bricht der Bau ab", async () => {
  assert.deepEqual((await buildAsset(defOf(views))).report.palettes, { "part:abend": ["albedo", "nigredo"], "part:tag": ["albedo", "nigredo"] });
  assert.equal("palettes" in (await buildAsset(defOf(plain))).report, false);
  await assert.rejects(buildAsset(defOf((kit) => kit.part("tag", kit.palette("albedo", box(kit)), kit.palette("albedo", box(kit))))), /Knotennamen doppelt: part:tag palette:albedo/);
});

test("FA-E-55: In der geladenen GLB ist je Teil immer genau eine Fassung zu sehen: die der Farbwelt, sonst die ihrer `base`, sonst die erste", async () => {
  const { glb } = await buildAsset(defOf(views)), { root } = await loadGlb("/aussicht.glb", { get: async () => glb.slice().buffer });
  const node = indexNodes(root), painted = paintedUnder(root), seen = () => HOURS.map((h) => node(`part:${h}`)!.children.filter((o) => o.visible).map((o) => o.userData.name as string).join());
  const both = (name: string) => [name, name];
  assert.equal(painted.length, 2);
  assert.deepEqual(seen(), both("palette:nigredo"), "schon beim Laden, ohne Raum und Farbwelt");
  for (const [now, name] of [["albedo", "albedo"], ["winter", "albedo"], ["nigredo", "nigredo"], ["unbekannt", "nigredo"], [undefined, "nigredo"]] as const) { showVersions(painted, now, palettes); assert.deepEqual(seen(), both(`palette:${name}`), now); }
});
