import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";
import { MeshBasicMaterial, SkinnedMesh, type Mesh } from "three/webgpu";
import { FABRIC_NAMES, fabricFor, fabricLookSchema, PLAIN_FABRIC, setFabricLook } from "./fabrics.ts";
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

test("FA-E-35: nur Netze mit Stofffamilie bekommen das neue Material, alle anderen behalten das bisherige", () => {
  const library = createLibrary(), dressed = (name: string, fabric?: object) => { const m: Mesh = new SkinnedMesh(undefined, new MeshBasicMaterial({ name: MATERIAL_PREFIX + name })); if (fabric) m.userData.fabric = fabric; library.apply(m); return m.material as unknown as { weave?: unknown; nightAo?: unknown }; };
  for (const name of FABRIC_NAMES) {
    const plain = dressed(name), fresh = dressed(name, PLAIN_FABRIC);
    assert.equal(plain, library.get(name as never), name);
    assert.notEqual(fresh, plain, name);
    if (name.startsWith("leuchten-")) continue;
    assert.ok(plain.nightAo && !plain.weave && fresh.weave && !fresh.nightAo, name);
  }
  assert.equal(dressed("messing", PLAIN_FABRIC), dressed("messing"), "Metall und Glas gibt es nur einmal");
});
