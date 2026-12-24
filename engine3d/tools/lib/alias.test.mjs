import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { packageDir, ROOT } from "./alias.mjs";

test("FA-E-31: Pakete werden auch in einem node_modules weiter oben gefunden, fehlende gemeldet", () => {
  // Pakete ohne `package.json` in ihren „exports“ findet nur die Suche nach dem Ordner.
  for (const name of ["three", "manifold-3d", "@pmndrs/upscaler"]) assert.equal(JSON.parse(fs.readFileSync(path.join(packageDir(name), "package.json"), "utf8")).name, name);
  assert.ok(ROOT.startsWith(path.resolve(packageDir("three"), "../..")));
  assert.throws(() => packageDir("gibt-es-nicht"), /nicht installiert/);
});
