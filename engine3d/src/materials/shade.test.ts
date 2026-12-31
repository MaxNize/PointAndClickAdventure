import assert from "node:assert/strict";
import { test } from "node:test";
import { NoBlending, type NodeFrame, ViewportTextureNode } from "three/webgpu";
import { behind } from "./behind.ts";
import { createLibrary } from "./library.ts";
import { MATERIAL_NAMES } from "./names.ts";
import type { RoomMaterial } from "./roomMaterial.ts";
import { isShaded, isSooty } from "./shade.ts";
import { heat, refraction, setSheen, shadow } from "./switches.ts";

test("FA-E-96: Die Kopie des Bildes entsteht auch ohne Brechung, solange eine Figur im Schatten ist, sonst nicht", (t) => {
  const copies = t.mock.method(ViewportTextureNode.prototype, "updateBefore", () => undefined), made = () => { copies.mock.resetCalls(); behind.updateBefore({} as NodeFrame); return copies.mock.callCount(); };
  const bends = refraction.value;
  refraction.value = 0; heat.shown = false;
  assert.equal(made(), 0);
  shadow.shown = true; assert.equal(made(), 1);
  shadow.shown = false; refraction.value = bends;
});

test("FA-E-96: Die Tusche tragen alle Materialien außer Leuchtendem, Glas und Bildern, Ruß weht nur aus Stoff, Haar und Leder", () => {
  assert.deepEqual(["figur-gesicht", "figur-haut", "figur-stoff", "figur", "messing", "leuchten-figur", "glas", "schnitt", "fremd"].map(isShaded), [true, true, true, true, true, false, false, false, false]);
  assert.deepEqual(MATERIAL_NAMES.filter(isSooty).sort(), ["figur", "figur-haar", "figur-hell", "figur-leder", "figur-stoff"]);
});

test("FA-E-96: Je Material eine eigene Fassung, das gewöhnliche bleibt, wie es war", () => {
  const library = createLibrary(), plain = library.get("figur-stoff") as RoomMaterial, before = [plain.name, plain.transparent, plain.outputNode], m = library.shaded("figur-stoff");
  assert.equal(library.shaded("figur-stoff"), m); assert.notEqual(m, plain);
  assert.deepEqual([plain.name, plain.transparent, plain.outputNode], before);
  assert.deepEqual([m.name, m.transparent, m.depthWrite], ["figur-stoff-schatten", true, true]);
  assert.equal(m.blending, NoBlending, "gemischt bliebe die Normale der Fläche dahinter stehen");
  library.dispose();
});

test("FA-E-96: Was das Licht am gewöhnlichen Material schon kennt, kennt die Fassung auch", () => {
  const library = createLibrary(), baked = {};
  Object.assign(library.get("figur-haar"), { bakedNode: baked, allBaked: true });
  const m = library.shaded("figur-haar") as RoomMaterial & { allBaked?: boolean };
  assert.deepEqual([m.bakedNode === baked, m.allBaked], [true, true]);
  library.dispose();
});

test("FA-E-96: Der Schalter „Samt“ stellt auch die Fassung im Schatten um, sie bleibt dieselbe und bleibt Tusche", (t) => {
  t.after(() => setSheen(true));
  const library = createLibrary(), m = library.shaded("samt") as RoomMaterial & { sheenNode: unknown }, { version, outputNode } = m;
  assert.ok(m.sheenNode);
  setSheen(false);
  assert.ok(library.shaded("samt") === m); assert.ok(!m.sheenNode, "kein eigener Schimmer mehr"); assert.ok(m.version > version, "neues Programm");
  assert.deepEqual([m.name, m.transparent, m.blending, m.outputNode !== null && m.outputNode !== outputNode], ["samt-schatten", true, NoBlending, true]);
  library.dispose();
});
