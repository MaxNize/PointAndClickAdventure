import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { builtAssets, listBuilt, listLights } from "./builtAssets.mjs";

test("FA-E-31: nennt nur GLB-Dateien, ohne Ordner eine leere Liste", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "assets-"));
  try {
    for (const f of ["pult.glb", "fass.glb", "pult.report.json"]) fs.writeFileSync(path.join(dir, f), "");
    assert.deepEqual(listBuilt(dir), ["fass", "pult"]);
    const plugin = builtAssets(dir);
    assert.equal(plugin.load(plugin.resolveId("virtual:built-assets")), 'export default ["fass","pult"];\nexport const lights = {};');
    fs.mkdirSync(path.join(dir, "licht"));
    fs.writeFileSync(path.join(dir, "licht/saal.json"), JSON.stringify({ hashes: { pult: "e3b0c44298fc1c14", fass: "alt", weg: "e3b0c44298fc1c14" } }));
    assert.deepEqual(listLights(dir), { saal: ["fass", "weg"] }, "nur was neu gebaut oder gelöscht ist, gilt als veraltet");
  } finally { fs.rmSync(dir, { recursive: true }); }
  assert.deepEqual(listBuilt(dir), []);
});
