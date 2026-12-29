import assert from "node:assert/strict";
import { test } from "node:test";
import { BoxGeometry, Group, Mesh, type Material } from "three/webgpu";
import { createLibrary } from "../materials/library.ts";
import type { MaterialName } from "../materials/names.ts";
import { SNOW_BED } from "../materials/snowBed.ts";
import { createFigureSnow } from "./figureSnow.ts";

const WEARS = { haar: "figur-haar", bluse: "figur-stoff", muetze: "figur-leder", mantel: "figur-hell" }, NEVER = { gesicht: "figur-gesicht", hand: "figur-haut", schleppe: "figur-schleier", stein: "figur-glanz", augen: "leuchten-figur", brille: "glas", "augen-fremd": "figur" };
function figure() {
  const root = new Group(), library = createLibrary(), all = Object.entries({ ...WEARS, ...NEVER }).map(([name, material]) => { const mesh = new Mesh(new BoxGeometry(), library.get(material as MaterialName)); mesh.name = name; root.add(mesh); return mesh; });
  return { snow: createFigureSnow(root, library), materials: () => Object.fromEntries(all.map((m) => [m.name, (m.material as Material).name])), all };
}

test("FA-E-32: Ohne Schnee behält jedes Netz der Figur sein Material, mit Schnee wechseln nur Haar, Stoff und Leder", () => {
  const { snow, materials, all } = figure(), before = all.map((m) => m.material), plain = materials();
  assert.deepEqual(plain, { ...WEARS, ...NEVER });
  snow.set(0);
  assert.deepEqual(all.map((m) => m.material), before);
  assert.ok(!all.some((m) => m.geometry.hasAttribute(SNOW_BED)));
  snow.set(0.5);
  assert.deepEqual(materials(), { ...plain, ...Object.fromEntries(Object.entries(WEARS).map(([mesh, name]) => [mesh, `${name}-schnee`])) });
  assert.deepEqual(all.map((m) => m.userData.snow as number | undefined), all.map((m) => (m.name in WEARS ? 0.5 : undefined)));
  assert.deepEqual(all.map((m) => m.geometry.hasAttribute(SNOW_BED)), all.map((m) => m.name in WEARS && m.name !== "haar")); // Haar liest schon acht Werte je Ecke
  snow.set(7); assert.equal(snow.amount, 1);
  snow.clear();
  assert.ok(all.every((m, i) => m.material === before[i] && m.userData.snow === undefined)); assert.equal(snow.amount, 0);
});
