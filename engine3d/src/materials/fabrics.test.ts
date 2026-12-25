import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { BufferAttribute, MeshBasicMaterial, SkinnedMesh, SphereGeometry, type Mesh } from "three/webgpu";
import { evenOut, FABRIC_NAMES, fabricFor, fabricLookSchema, PLAIN_FABRIC, setFabricLook } from "./fabrics.ts";
import { createLibrary } from "./library.ts";
import { MATERIAL_PREFIX } from "./names.ts";

const look = fabricLookSchema.parse(JSON.parse(fs.readFileSync(new URL("../../world3d/figurenlook/stoffe.json", import.meta.url), "utf8")));
const light = (hex: string) => [1, 3, 5].reduce((s, i, k) => s + (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2 * [0.2126, 0.7152, 0.0722][k]!, 0);

test("FA-E-35: jede Zuordnung nennt eine Stofffamilie, die es gibt", () => {
  for (const [use, name] of Object.entries(look.uses)) assert.ok(look.fabrics[name], `${use} → ${name}`);
});

test("FA-E-35: der Name des Netzes geht vor dem Material, Unbekanntes ist Tuch", () => {
  setFabricLook(look);
  assert.equal(fabricFor(undefined, "strumpf", "figur-stoff"), fabricFor("strumpf"));
  assert.notEqual(fabricFor(undefined, "strumpf", "figur-stoff"), fabricFor(undefined, "figur-stoff"));
  assert.equal(fabricFor(undefined, "gibt-es-nicht"), fabricFor(undefined, "figur"));
});

test("FA-E-35: alle Stoffe außer Metall bleiben dunkel, Haar ist nicht heller als die Mütze", () => {
  for (const [name, f] of Object.entries(look.fabrics)) if (!f.metal) assert.ok(light(f.color) < 0.035, `${name}: ${light(f.color).toFixed(3)}`);
  assert.ok(light(look.fabrics.haar!.color) <= light(look.fabrics.tuch!.color));
});

test("FA-E-35: eine Stofffamilie, die es nicht gibt, bricht ab und nennt die bekannten", () => {
  setFabricLook(look);
  assert.throws(() => fabricFor("samt-rosa"), /fabric\.unknown.*samt-rosa.*tuch/);
});

test("FA-E-35: alte und neue Figuren teilen sich ein Material, es kennt beide Antworten auf das Licht", () => {
  const library = createLibrary(), dressed = (name: string, fabric?: object) => { const m: Mesh = new SkinnedMesh(new SphereGeometry(1, 4, 3), new MeshBasicMaterial({ name: MATERIAL_PREFIX + name })); if (fabric) m.userData.fabric = fabric; library.apply(m); return m; };
  for (const name of FABRIC_NAMES) {
    const plain = dressed(name), fresh = dressed(name, PLAIN_FABRIC), m = plain.material as unknown as { weave?: unknown; nightAo?: unknown };
    assert.equal(plain.material, fresh.material, name);
    if (!name.startsWith("leuchten-")) assert.ok(m.nightAo && m.weave, name);
    assert.deepEqual(Object.keys(plain.geometry.attributes).sort(), Object.keys(fresh.geometry.attributes).sort(), name);
  }
});

test("FA-E-35: fehlende Attribute kommen mit neutralem Wert dazu, vorhandene bleiben", () => {
  const old = new SphereGeometry(1, 4, 3), own = new BufferAttribute(new Float32Array(old.getAttribute("position").count * 2).fill(0.3), 2), fresh = new SphereGeometry(1, 4, 3).setAttribute("uv1", own), wall = new SphereGeometry(1, 4, 3);
  evenOut(old, "figur-haar"); evenOut(fresh, "figur-haar"); evenOut(wall, "messing");
  assert.deepEqual([old.getAttribute("uv1").getX(3), old.getAttribute("uv1").getY(3), old.getAttribute("tangent").getX(3), old.getAttribute("tangent").getW(3)], [0, 0.5, 1, 1]);
  assert.equal(fresh.getAttribute("uv1"), own);
  assert.ok(!wall.hasAttribute("uv1") && !wall.hasAttribute("tangent"));
});
