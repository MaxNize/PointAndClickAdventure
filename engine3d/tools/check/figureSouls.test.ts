// Leuchtende Netze einer Figur mit `souls`: Farben der Palette können nicht wechseln.
import assert from "node:assert/strict";
import { test } from "node:test";
import { BufferGeometry, MeshBasicMaterial, SkinnedMesh } from "three/webgpu";
import { acquaintanceSchema } from "../../src/world/nightLook.ts";
import { checkSouls } from "./figureSouls.ts";

const net = (name: string, material: string, userData: object = {}) => Object.assign(new SkinnedMesh(new BufferGeometry(), new MeshBasicMaterial({ name: `mat:${material}` })), { name, userData });
const meshes = [net("kopf", "figur"), net("augen", "leuchten-figur"), net("brille", "glas", { dark: "leuchten-kupfer" }), net("trank", "leuchten-gruen"), net("saum", "leuchten-gold", { dark: "leuchten-figur" })];

test("FA-E-76: Ein leuchtendes Netz in einer Farbe der Palette meldet figure.soul-fixed, außer es steht unter `keep`", () => {
  const named = (change: object) => checkSouls({ meshes }, { acquaintance: acquaintanceSchema.parse({ soul: "#9ab4ff", ...change }) }).errors.map((e) => /^figure\.soul-fixed: Netz „(.+?)“/.exec(e)?.[1]);
  const souls = [{ if: { flag: "a.stufe-1" }, soul: "#c9c0b8" }];
  assert.deepEqual(named({ souls }), ["brille", "trank"]);
  assert.deepEqual(named({ souls, keep: ["trank"] }), ["brille"]);
  assert.deepEqual(named({}), [], "ohne `souls` gilt die Regel nicht");
  assert.deepEqual(checkSouls({ meshes }, {}).errors, []);
});
