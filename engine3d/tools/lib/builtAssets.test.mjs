import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { build } from "vite";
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

test("FA-DEV-29: eine feine GLB ohne Quelle steht nicht in der Liste, sonst nähme das Spiel sie statt der normalen", () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "liste-")), dir = path.join(root, "assets-out"), put = (name) => { fs.mkdirSync(path.dirname(path.join(root, name)), { recursive: true }); fs.writeFileSync(path.join(root, name), ""); };
  try {
    for (const id of ["lio", "lio-fein", "vita", "vita-fein"]) put(`assets-out/${id}.glb`);
    put("assets-src/vita-fein/index.ts");
    // Ein leerer Ordner ist keine Quelle
    fs.mkdirSync(path.join(root, "assets-src/lio-fein"));
    assert.deepEqual(listBuilt(dir), ["lio", "vita", "vita-fein"]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});

test("FA-DEV-28: Ein Bau nimmt geprüfte Lieferungen aus assets-out nicht mit", async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "bau-")), assets = path.join(root, "assets-out"), dist = path.join(root, "dist");
  try {
    fs.mkdirSync(path.join(assets, "pruefung/figurenraum"), { recursive: true });
    for (const f of ["pult.glb", "pruefung/figurenraum/a.glb"]) fs.writeFileSync(path.join(assets, f), "");
    fs.writeFileSync(path.join(root, "index.html"), "<p>Seite</p>");
    await build({ root, configFile: false, logLevel: "silent", publicDir: assets, plugins: [builtAssets(assets)] });
    assert.deepEqual([fs.existsSync(path.join(dist, "pult.glb")), fs.existsSync(path.join(dist, "pruefung")), fs.existsSync(path.join(assets, "pruefung/figurenraum/a.glb"))], [true, false, true]);
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
