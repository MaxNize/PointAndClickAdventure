import assert from "node:assert/strict";
import test from "node:test";
import { AdditiveBlending, CustomBlending, MeshBasicNodeMaterial, SrcAlphaFactor } from "three/webgpu";
import { occlusion } from "../../materials/switches.ts";
import { layWedge } from "./doorLight.ts";

test("FA-E-33: Der Lichtkeil an der Zimmertür lässt die Dielen auch ohne Verdeckung (Stufe Niedrig) durchscheinen", () => {
  const material = new MeshBasicNodeMaterial(), lay = layWedge(material);
  try {
    occlusion.on = true;
    lay(1.5);
    assert.deepEqual([material.blending, material.color.r], [AdditiveBlending, 1.5], "Mit Verdeckung bleibt das Bild, wie es war");
    occlusion.on = false;
    lay(1.5);
    assert.deepEqual([material.blending, material.blendDst], [CustomBlending, SrcAlphaFactor]);
    assert.ok(material.color.r < 1.5, "Ein Teil des Lichts kommt aus dem Boden selbst");
  } finally { occlusion.on = true; }
});
